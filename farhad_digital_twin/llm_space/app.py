"""T801 answer writer: small open LLMs on a free Hugging Face Space (CPU basic).

The website backend (farhad_digital_twin/api.py on Render) finds the relevant passages
(RAG) and sends them here; this Space turns them into a short written answer.

    POST /generate   {"question": "...", "chunks": [{"title": "...", "text": "..."}], "model": "qwen3-1.7b"}
                     -> {"answer": "...", "seconds": 4.2, "model": "qwen3-1.7b"}
    POST /embed      {"texts": ["..."]} -> {"vectors": [[384 floats], ...]}
                     (question embeddings for the site search, so the small Render host does not
                     have to load the ~800 MB multilingual embedding model itself)
    GET  /health     -> which models are loaded
    /                -> small test page (Gradio)

Models (both GGUF, run on CPU with llama.cpp, kept in memory together):
  qwen3-1.7b  Qwen3 1.7B, 4-bit (thinking mode off)          default
  bitnet-2b   Microsoft BitNet b1.58 2B4T, ternary weights (TQ2_0)
If T801_SECRET is set, requests must send the same value in the X-T801-Secret header.
"""

import os
import re
import threading
import time

# Free accounts can only run Gradio Spaces on ZeroGPU hardware, which stops any app that declares
# no @spaces.GPU function. The models run on the CPU (llama.cpp); this placeholder is never called.
if os.getenv("SPACES_ZERO_GPU"):
    import spaces

    @spaces.GPU(duration=1)
    def _zero_gpu_placeholder():
        return None

# Gradio 6 starts a Node server-side-rendering process on port 7860 by default in Spaces, which
# collides with our own uvicorn server. The demo page does not need SSR.
os.environ.setdefault("GRADIO_SSR_MODE", "false")
import gradio as gr
import uvicorn
from fastapi import FastAPI, Header, HTTPException
from huggingface_hub import hf_hub_download
from llama_cpp import Llama
from pydantic import BaseModel

MODELS = {
    "qwen3-1.7b": {
        "label": "Qwen3 1.7B",
        "repo": os.getenv("QWEN_REPO", "unsloth/Qwen3-1.7B-GGUF"),
        "file": os.getenv("QWEN_FILE", "Qwen3-1.7B-Q4_K_M.gguf"),
        "suffix": "\n/no_think",      # Qwen3: answer directly, no hidden reasoning
        "short_prompt": False,
        "max_chunks": 3,
        "chunk_chars": 1300,
        "max_tokens": 260,
        "repeat_penalty": 1.1,
        "stop": None,
    },
    "bitnet-2b": {
        "label": "BitNet b1.58 2B",
        # (The Tractorman TQ2_0 conversion produced gibberish with llama.cpp; this one works.)
        "repo": os.getenv("BITNET_REPO", "Synapticode/bitnet-b1.58-2B-4T-tq2_0-gguf"),
        "file": os.getenv("BITNET_FILE", "bitnet-2b4t-tq2_0.gguf"),
        "suffix": "",
        # A 2B ternary model: short prompt, stronger repetition penalty, hard stops, short answers.
        "short_prompt": True,
        "max_chunks": 1,          # it loses the thread with more context
        "chunk_chars": 800,
        "max_tokens": 110,
        "repeat_penalty": 1.3,
        "stop": ["<|eot_id|>", "\nPassage", "Passage:", "Passages", "\nUser:", "\nSystem:", "\nQuestion", "\n[", "Question 1"],
    },
}
DEFAULT_MODEL = "qwen3-1.7b"
SECRET = os.getenv("T801_SECRET", "")
def _cpu_threads() -> int:
    """CPUs this container may really use: os.cpu_count() reports the whole host (192 on ZeroGPU),
    and running llama.cpp with that many threads on a few allowed cores makes it crawl."""
    n = len(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else (os.cpu_count() or 2)
    try:
        quota, period = open("/sys/fs/cgroup/cpu.max").read().split()[:2]
        if quota != "max":
            n = min(n, max(1, int(int(quota) / int(period))))
    except (OSError, ValueError):
        pass
    return max(1, min(n, 8))


THREADS = int(os.getenv("THREADS") or _cpu_threads())
MAX_CHUNK_CHARS = 1300   # per passage sent to the model
MAX_CHUNKS = 3

SYSTEM_PROMPT = """You are T801, the assistant on Farhad Shadmand's personal website (farhadshad.com).
Answer the visitor's question using ONLY the numbered passages from the website below.
Rules:
- If the passages do not contain the answer, say briefly that you could not find it on the website. Never invent facts.
- Answer in the same language as the question (English, Portuguese, Farsi, ...).
- Questions about Farhad: refer to him in the third person.
- Questions about a topic (e.g. a machine learning idea from his blog): just explain the topic. Do not say what Farhad thinks or does about it unless the passages say so.
- Be concise: at most about 100 words. Use plain text (a short list is fine).
- Do not mention "passages" or their numbers, and do not end with offers like "feel free to ask"."""

SHORT_PROMPT = """You are T801, the assistant on Farhad Shadmand's website. Answer the question in one to three sentences using only the passages. If they do not contain the answer, say: I could not find that on the website."""

_models: dict[str, Llama] = {}
_errors: dict[str, str] = {}
_load_lock = threading.Lock()
_run_lock = threading.Lock()   # 2 CPU cores: one answer at a time


def get_llm(name: str) -> Llama:
    with _load_lock:
        if name not in _models:
            spec = MODELS[name]
            try:
                path = hf_hub_download(spec["repo"], spec["file"])
                _models[name] = Llama(model_path=path, n_ctx=4096, n_threads=THREADS, n_gpu_layers=0, verbose=False)
                _errors.pop(name, None)
            except Exception as err:
                _errors[name] = str(err)
                raise
    return _models[name]


WORD = re.compile(r"\w{3,}", re.U)
COMMON = set("the and are was what when where which who how does did his her him she you your about with from that this tell".split())


def best_window(text: str, question: str, size: int) -> str:
    """The part of a long passage (size chars) that contains the most words of the question."""
    if len(text) <= size:
        return text
    words = {w.lower() for w in WORD.findall(question)} - COMMON
    best_start, best_score = 0, -1
    for start in range(0, len(text) - size + 100, 100):
        window = text[start:start + size].lower()
        score = sum(window.count(w[:6]) for w in words)
        if score > best_score:
            best_start, best_score = start, score
    return text[best_start:best_start + size]


def build_messages(question: str, chunks: list[dict], suffix: str, short: bool = False,
                   max_chunks: int = MAX_CHUNKS, chunk_chars: int = MAX_CHUNK_CHARS) -> list[dict]:
    parts = []
    for i, chunk in enumerate(chunks[:max_chunks], start=1):
        text = best_window(chunk.get("text") or "", question, chunk_chars)
        parts.append(f"[{i}] {chunk.get('title', '')}\n{text}")
    context = "\n\n".join(parts) or "(no passages found)"
    user = f"Passages from the website:\n\n{context}\n\nQuestion: {question.strip()}{suffix}"
    return [{"role": "system", "content": SHORT_PROMPT if short else SYSTEM_PROMPT}, {"role": "user", "content": user}]


def clean(text: str) -> str:
    """Tidy small-model output: drop think tags, echoed instructions and repeated phrases."""
    text = re.sub(r"<think>.*?</think>", "", text, flags=re.S)
    text = re.sub(r"(.{12,}?)(?:\s*\1){1,}", r"\1", text)              # "x x x" -> "x"
    lines = [l for l in text.splitlines()
             if not re.search(r"\bpassages?\b|\bsay:|\bT801\b.*\bassistant\b", l, re.I)]
    if lines and all(re.match(r"\s*\d+\.\s", l) for l in lines if l.strip()) and len([l for l in lines if l.strip()]) == 1:
        lines = [re.sub(r"^\s*\d+\.\s*", "", l) for l in lines]      # a lone "1. answer"
    return "\n".join(lines).strip()


DEFAULT_TEMPERATURE = 0.2
MAX_TEMPERATURE = 1.5
LAST_USAGE: dict = {}   # token counts of the last answer, reported by /generate


def write_answer(question: str, chunks: list[dict], model: str = DEFAULT_MODEL, max_tokens: int = 260,
                 temperature: float = DEFAULT_TEMPERATURE) -> str:
    spec = MODELS[model]
    llm = get_llm(model)
    with _run_lock:
        out = llm.create_chat_completion(
            messages=build_messages(question, chunks, spec["suffix"], spec["short_prompt"],
                                    spec["max_chunks"], spec["chunk_chars"]),
            max_tokens=min(max_tokens, spec["max_tokens"]),
            temperature=temperature,
            top_p=0.8,
            top_k=20,
            repeat_penalty=spec["repeat_penalty"],
            stop=spec["stop"],
        )
    LAST_USAGE.clear(); LAST_USAGE.update(out.get("usage") or {})
    return clean(out["choices"][0]["message"]["content"] or "")


EMBED_MODEL = os.getenv("EMBED_MODEL", "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")
_embedder = None
_embed_lock = threading.Lock()


def get_embedder():
    global _embedder
    with _embed_lock:
        if _embedder is None:
            from fastembed import TextEmbedding   # same model and library as farhad_digital_twin/rag
            _embedder = TextEmbedding(EMBED_MODEL)
    return _embedder


class EmbedRequest(BaseModel):
    texts: list[str]


class Chunk(BaseModel):
    title: str = ""
    text: str = ""


class GenerateRequest(BaseModel):
    question: str
    chunks: list[Chunk] = []
    model: str = DEFAULT_MODEL
    max_tokens: int = 260
    temperature: float = DEFAULT_TEMPERATURE   # 0 = most predictable; clamped to 0..MAX_TEMPERATURE


app = FastAPI(title="T801 answer writer")


def _read(path: str) -> str | None:
    try:
        return open(path).read().strip()
    except OSError:
        return None


@app.get("/health")
def health():
    return {"models": {name: {"label": spec["label"], "file": spec["file"], "loaded": name in _models,
                              "error": _errors.get(name)} for name, spec in MODELS.items()},
            "default": DEFAULT_MODEL, "threads": THREADS, "cpu_count": os.cpu_count(),
            "affinity": len(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else None, "embedder_loaded": _embedder is not None, "cpu_max": _read("/sys/fs/cgroup/cpu.max"), "cpu_weight": _read("/sys/fs/cgroup/cpu.weight")}


@app.post("/embed")
def embed(req: EmbedRequest, x_t801_secret: str | None = Header(default=None)):
    if SECRET and x_t801_secret != SECRET:
        raise HTTPException(status_code=401, detail="Wrong or missing X-T801-Secret header.")
    texts = [t[:2000] for t in req.texts[:16]]
    if not texts:
        raise HTTPException(status_code=400, detail="No texts.")
    vectors = [v.tolist() for v in get_embedder().embed(texts)]
    return {"vectors": vectors, "model": EMBED_MODEL}


@app.post("/generate")
def generate(req: GenerateRequest, x_t801_secret: str | None = Header(default=None)):
    if SECRET and x_t801_secret != SECRET:
        raise HTTPException(status_code=401, detail="Wrong or missing X-T801-Secret header.")
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Empty question.")
    model = req.model if req.model in MODELS else DEFAULT_MODEL
    start = time.time()
    answer = write_answer(req.question[:500], [c.model_dump() for c in req.chunks], model,
                          max(32, min(req.max_tokens, 600)), max(0.0, min(req.temperature, MAX_TEMPERATURE)))
    return {"answer": answer, "seconds": round(time.time() - start, 2), "model": model, "usage": dict(LAST_USAGE),
            "temperature": max(0.0, min(req.temperature, MAX_TEMPERATURE))}


# Small test page at "/" (paste a passage, ask a question).
def _try(model_label: str, question: str, passage: str) -> str:
    name = next(n for n, s in MODELS.items() if s["label"] == model_label)
    return write_answer(question, [{"title": "Test passage", "text": passage}], name) if question.strip() else ""


demo = gr.Interface(
    fn=_try,
    inputs=[gr.Radio([s["label"] for s in MODELS.values()], value=MODELS[DEFAULT_MODEL]["label"], label="Model"),
            gr.Textbox(label="Question"), gr.Textbox(label="Passage from the website", lines=8)],
    outputs=gr.Textbox(label="T801 answer"),
    title="T801 answer writer",
    description="Qwen3 1.7B and BitNet b1.58 2B on CPU. Used by farhadshad.com's T801 chat via POST /generate.",
    flagging_mode="never",
)
app = gr.mount_gradio_app(app, demo, path="/", ssr_mode=False)


def _preload():
    # Download and load the embedder and both models in the background so the first questions do not wait.
    try:
        get_embedder()
    except Exception as err:
        print(f"Could not load the embedding model: {err}")
    for name in MODELS:
        try:
            get_llm(name)
        except Exception as err:
            print(f"Could not load {name}: {err}")


threading.Thread(target=_preload, daemon=True).start()

if __name__ == "__main__":
    port = int(os.getenv("GRADIO_SERVER_PORT") or os.getenv("PORT") or "7860")
    uvicorn.run(app, host=os.getenv("GRADIO_SERVER_NAME", "0.0.0.0"), port=port)
