"""T801 answer writer: small open LLMs on a free Hugging Face Space (CPU basic).

The website backend (farhad_digital_twin/api.py on Render) finds the relevant passages
(RAG) and sends them here; this Space turns them into a short written answer.

    POST /generate   {"question": "...", "chunks": [{"title": "...", "text": "..."}], "model": "qwen3-1.7b"}
                     -> {"answer": "...", "seconds": 4.2, "model": "qwen3-1.7b"}
    POST /chat       {"question": "...", "history": [{"role", "content"}], "identity": {...}}
                     -> {"answer": "..."}   direct reply, no website passages (T-801 response mode B)
    POST /classify   {"message": "...", "history": "..."} -> {"raw": "{JSON route}"}
                     intent classification for the backend's router (stage C); JSON constrained by a
                     schema grammar, thinking off, validated again by the backend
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

DEFAULT_IDENTITY = {
    "name": "T-801", "creator": "Farhad Shadmand", "role": "Personal and research website AI assistant",
    "website": "https://farhadshad.com/",
    "personality": {"friendly": True, "professional": True, "concise": True, "helpful": True},
}


def identity_preamble(identity: dict | None) -> str:
    """Who the assistant is, independent of any retrieved passage (from the backend's agent_identity.json)."""
    ident = {**DEFAULT_IDENTITY, **(identity or {})}
    traits = ", ".join(k for k, v in (ident.get("personality") or {}).items() if v) or "helpful"
    return (f"You are {ident['name']}, an AI assistant created by {ident['creator']} for his website "
            f"{ident['website']} ({ident['role']}). You are not {ident['creator']} himself: always refer to him in "
            f"the third person and never speak as him. Your personality: {traits}.")


SYSTEM_PROMPT = """Answer the visitor's question using ONLY the numbered passages from the website below.
Rules:
- If the passages do not contain the answer, say briefly that you could not find it on the website. Never invent facts.
- Answer in the same language as the question (English, Portuguese, Farsi, ...).
- Questions about Farhad: refer to him in the third person.
- Questions about a topic (e.g. a machine learning idea from his blog): just explain the topic. Do not say what Farhad thinks or does about it unless the passages say so.
- Be concise: at most about 100 words. Use plain text (a short list is fine).
- Do not mention "passages" or their numbers, and do not end with offers like "feel free to ask"."""

CONTEXTUAL_PROMPT = """The visitor is asking about your previous answer (for example: simpler words, shorter, another language, an example).
Rework your previous answer as asked, using ONLY facts from that answer and the numbered passages below. Never add new facts.
Answer in the language the visitor asks for, or else the language of their message. At most about 100 words, plain text.
Do not mention "passages" or their numbers."""

SHORT_PROMPT = """You are T801, the assistant on Farhad Shadmand's website. Answer the question in one to three sentences using only the passages. If they do not contain the answer, say: I could not find that on the website."""

CHAT_PROMPT = """Reply to the visitor briefly and naturally (one to three sentences), in the language of their message.
You have NO website passages in this conversation: do not state any facts about Farhad Shadmand (his work, studies, publications, projects, contacts). If they want such facts, suggest asking you a specific question so you can search his website.
Do not invent links or sources."""

CLASSIFY_PROMPT = """Classify the visitor's message for T-801, the assistant on Farhad Shadmand's personal and research website (CV, projects, publications and a blog with machine-learning lessons).
Intents:
GREETING (hello), SMALL_TALK (how are you, thanks, bye, chit-chat), AGENT_IDENTITY (questions about T-801 itself: name, creator, model),
AGENT_CAPABILITIES (what T-801 can do), WEBSITE_QUERY (about Farhad, his work, projects, publications, or a topic his blog covers such as machine learning, statistics, LLMs, Python),
FOLLOW_UP (depends on the previous turn), GENERAL_QUERY (general knowledge unrelated to the site), OUT_OF_SCOPE (tasks T-801 cannot do: write essays, book things, make images),
CLARIFICATION (too vague to answer).
Return only JSON with: intent, confidence (0-1), requires_retrieval (true only for WEBSITE_QUERY or a FOLLOW_UP that needs new facts),
collection ("profile" for Farhad/CV/projects/publications, "blog" for topics and lessons, "all" if unsure, null without retrieval),
rewritten_query (a standalone English search query for retrieval, with pronouns resolved, else null), language (two-letter code of the message),
response_mode (template | direct_llm | grounded_rag | contextual | clarification), routing_method ("llm")."""

CLASSIFY_SCHEMA = {
    "type": "object",
    "properties": {
        "intent": {"type": "string", "enum": ["GREETING", "SMALL_TALK", "AGENT_IDENTITY", "AGENT_CAPABILITIES", "WEBSITE_QUERY",
                                              "FOLLOW_UP", "GENERAL_QUERY", "OUT_OF_SCOPE", "CLARIFICATION"]},
        "confidence": {"type": "number"},
        "requires_retrieval": {"type": "boolean"},
        "collection": {"type": ["string", "null"], "enum": ["profile", "blog", "all", None]},
        "rewritten_query": {"type": ["string", "null"]},
        "language": {"type": "string", "minLength": 2, "maxLength": 2},
        "response_mode": {"type": "string", "enum": ["template", "direct_llm", "grounded_rag", "contextual", "clarification"]},
        "routing_method": {"type": "string", "enum": ["llm"]},
    },
    "required": ["intent", "confidence", "requires_retrieval", "collection", "rewritten_query", "language",
                 "response_mode", "routing_method"],
}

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


def _history_block(history: list[dict] | None, limit: int = 1200) -> str:
    """Earlier turns as plain text (newest kept when long), for small models that follow one prompt best."""
    lines = []
    for m in history or []:
        role = "Visitor" if m.get("role") == "user" else "You"
        lines.append(f"{role}: {(m.get('content') or '').strip()[:400]}")
    text = "\n".join(lines)
    return text[-limit:] if text else ""


def build_messages(question: str, chunks: list[dict], suffix: str, short: bool = False,
                   max_chunks: int = MAX_CHUNKS, chunk_chars: int = MAX_CHUNK_CHARS, identity: dict | None = None,
                   history: list[dict] | None = None, previous_answer: str | None = None,
                   task: str = "rag") -> list[dict]:
    parts = []
    for i, chunk in enumerate(chunks[:max_chunks], start=1):
        text = best_window(chunk.get("text") or "", question, chunk_chars)
        parts.append(f"[{i}] {chunk.get('title', '')}\n{text}")
    context = "\n\n".join(parts) or "(no passages found)"
    if short:
        system = SHORT_PROMPT
    else:
        system = identity_preamble(identity) + "\n" + (CONTEXTUAL_PROMPT if task == "contextual" else SYSTEM_PROMPT)
    convo = "" if short else _history_block(history)
    user = (f"Conversation so far:\n{convo}\n\n" if convo else "")
    if task == "contextual" and previous_answer and not short:
        user += f"Your previous answer:\n{previous_answer.strip()[:1200]}\n\n"
    user += f"Passages from the website:\n\n{context}\n\nQuestion: {question.strip()}{suffix}"
    return [{"role": "system", "content": system}, {"role": "user", "content": user}]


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
                 temperature: float = DEFAULT_TEMPERATURE, identity: dict | None = None,
                 history: list[dict] | None = None, previous_answer: str | None = None, task: str = "rag") -> str:
    spec = MODELS[model]
    llm = get_llm(model)
    with _run_lock:
        out = llm.create_chat_completion(
            messages=build_messages(question, chunks, spec["suffix"], spec["short_prompt"],
                                    spec["max_chunks"], spec["chunk_chars"], identity, history, previous_answer, task),
            max_tokens=min(max_tokens, spec["max_tokens"]),
            temperature=temperature,
            top_p=0.8,
            top_k=20,
            repeat_penalty=spec["repeat_penalty"],
            stop=spec["stop"],
        )
    LAST_USAGE.clear(); LAST_USAGE.update(out.get("usage") or {})
    return clean(out["choices"][0]["message"]["content"] or "")


def write_chat(question: str, history: list[dict] | None, identity: dict | None, model: str = DEFAULT_MODEL,
               temperature: float = DEFAULT_TEMPERATURE, language: str | None = None) -> str:
    """Direct reply without passages (greeting-like chit-chat or, if the site allows it, general knowledge)."""
    spec = MODELS[model]
    llm = get_llm(model)
    system = identity_preamble(identity) + "\n" + CHAT_PROMPT
    if language:
        system += f"\nThe visitor's language code is '{language}'."
    messages = [{"role": "system", "content": system}]
    for m in (history or [])[-6:]:
        if m.get("role") in ("user", "assistant") and m.get("content"):
            messages.append({"role": m["role"], "content": m["content"][:600]})
    messages.append({"role": "user", "content": question.strip()[:500] + spec["suffix"]})
    with _run_lock:
        out = llm.create_chat_completion(messages=messages, max_tokens=min(160, spec["max_tokens"]),
                                         temperature=temperature, top_p=0.8, top_k=20,
                                         repeat_penalty=spec["repeat_penalty"], stop=spec["stop"])
    LAST_USAGE.clear(); LAST_USAGE.update(out.get("usage") or {})
    return clean(out["choices"][0]["message"]["content"] or "")


def classify_message(message: str, history: str = "") -> str:
    """Intent JSON for the backend router. Always Qwen3 (BitNet is too weak), temperature 0, thinking off,
    output constrained to CLASSIFY_SCHEMA when this llama-cpp-python supports schema grammars."""
    spec = MODELS["qwen3-1.7b"]
    llm = get_llm("qwen3-1.7b")
    user = (f"{history.strip()}\n\n" if history.strip() else "") + f"Message: {message.strip()}{spec['suffix']}"
    messages = [{"role": "system", "content": CLASSIFY_PROMPT}, {"role": "user", "content": user}]
    kwargs = dict(messages=messages, max_tokens=140, temperature=0.0, top_p=1.0, top_k=1)
    with _run_lock:
        try:
            out = llm.create_chat_completion(response_format={"type": "json_object", "schema": CLASSIFY_SCHEMA}, **kwargs)
        except Exception:            # older llama-cpp-python without schema grammars: plain JSON prompt
            out = llm.create_chat_completion(**kwargs)
    text = out["choices"][0]["message"]["content"] or ""
    return re.sub(r"<think>.*?</think>", "", text, flags=re.S).strip()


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


class Message(BaseModel):
    role: str = "user"
    content: str = ""


class GenerateRequest(BaseModel):
    question: str
    chunks: list[Chunk] = []
    model: str = DEFAULT_MODEL
    max_tokens: int = 260
    temperature: float = DEFAULT_TEMPERATURE   # 0 = most predictable; clamped to 0..MAX_TEMPERATURE
    identity: dict | None = None               # T-801's identity (backend rag/agent_identity.json)
    history: list[Message] = []                # earlier turns of this visitor's conversation
    previous_answer: str | None = None         # task "contextual": the answer to rework
    task: str = "rag"                          # "rag" | "contextual"


class ChatRequest(BaseModel):
    question: str
    history: list[Message] = []
    identity: dict | None = None
    model: str = DEFAULT_MODEL
    temperature: float = DEFAULT_TEMPERATURE
    language: str | None = None


class ClassifyRequest(BaseModel):
    message: str
    history: str = ""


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
                          max(32, min(req.max_tokens, 600)), max(0.0, min(req.temperature, MAX_TEMPERATURE)),
                          req.identity, [m.model_dump() for m in req.history[-8:]], req.previous_answer,
                          "contextual" if req.task == "contextual" else "rag")
    return {"answer": answer, "seconds": round(time.time() - start, 2), "model": model, "usage": dict(LAST_USAGE),
            "temperature": max(0.0, min(req.temperature, MAX_TEMPERATURE))}


@app.post("/chat")
def chat(req: ChatRequest, x_t801_secret: str | None = Header(default=None)):
    if SECRET and x_t801_secret != SECRET:
        raise HTTPException(status_code=401, detail="Wrong or missing X-T801-Secret header.")
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Empty question.")
    model = req.model if req.model in MODELS else DEFAULT_MODEL
    start = time.time()
    answer = write_chat(req.question, [m.model_dump() for m in req.history], req.identity, model,
                        max(0.0, min(req.temperature, MAX_TEMPERATURE)), req.language)
    return {"answer": answer, "seconds": round(time.time() - start, 2), "model": model, "usage": dict(LAST_USAGE)}


@app.post("/classify")
def classify(req: ClassifyRequest, x_t801_secret: str | None = Header(default=None)):
    if SECRET and x_t801_secret != SECRET:
        raise HTTPException(status_code=401, detail="Wrong or missing X-T801-Secret header.")
    if not req.message.strip():
        raise HTTPException(status_code=400, detail="Empty message.")
    start = time.time()
    raw = classify_message(req.message[:500], req.history[:600])
    return {"raw": raw, "seconds": round(time.time() - start, 2)}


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
