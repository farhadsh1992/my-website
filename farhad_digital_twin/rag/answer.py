"""Answer generation, kept separate from retrieval (rag/retrieve.py).

Pipeline:  question -> retrieve.search() -> chunks -> answer() -> reply

USE_LLM=false: the reply is the retrieved chunks themselves; the website widget shows
each chunk's text, page title and a link to the source page.

Direct replies (no passages) go through chat(); the intent router's optional LLM stage uses
classify(). Both need the Space's /chat and /classify endpoints (llm_space/app.py).

USE_LLM=true: generate() sends the question and chunks to the answer writer, a small
open LLM (Qwen3 1.7B) on a free Hugging Face Space (see farhad_digital_twin/llm_space/),
and the reply carries the written answer plus the chunks as sources. If the Space is
asleep, down or too slow, the reply falls back to the chunks alone.
"""

import logging
import time

import requests

from . import config

log = logging.getLogger("rag")


def _post(path: str, body: dict, timeout: float) -> dict:
    if not config.LLM_URL:
        raise RuntimeError("LLM_URL is not set.")
    headers = {"X-T801-Secret": config.LLM_SECRET} if config.LLM_SECRET else {}
    res = requests.post(config.LLM_URL.rstrip("/") + path, json=body, headers=headers, timeout=timeout)
    res.raise_for_status()
    return res.json()


def generate(question: str, chunks: list[dict], model: str = config.LLM_DEFAULT_MODEL,
             temperature: float = config.LLM_DEFAULT_TEMPERATURE, history: list[dict] | None = None,
             identity: dict | None = None, previous_answer: str | None = None, task: str = "rag") -> str:
    """LLM step: turn the retrieved chunks into a written answer (raises on failure).
    task "rag" = answer from the passages; "contextual" = rework previous_answer (simplify, summarise,
    translate...) using the same passages. history = earlier turns of this visitor's conversation."""
    if not config.LLM_URL:
        raise RuntimeError("USE_LLM is on but LLM_URL is not set.")
    body = {"question": question, "model": model, "temperature": temperature,
            "chunks": [{"title": c["title"], "text": c["text"]} for c in chunks]}
    if identity:
        body["identity"] = identity
    if history:
        body["history"] = history
    if previous_answer:
        body["previous_answer"] = previous_answer
    if task != "rag":
        body["task"] = task
    answer = (_post("/generate", body, config.LLM_TIMEOUT).get("answer") or "").strip()
    if not answer:
        raise RuntimeError("The answer writer returned an empty answer.")
    return answer


def chat(question: str, history: list[dict] | None, identity: dict, model: str = config.LLM_DEFAULT_MODEL,
         temperature: float = config.LLM_DEFAULT_TEMPERATURE, language: str | None = None) -> str:
    """Mode B, direct LLM reply: T-801's system prompt and the conversation, no website passages
    (so no sources are shown). Raises on failure (e.g. a Space without /chat)."""
    data = _post("/chat", {"question": question, "history": history or [], "identity": identity, "model": model,
                           "temperature": temperature, "language": language}, config.LLM_TIMEOUT)
    text = (data.get("answer") or "").strip()
    if not text:
        raise RuntimeError("The language model returned an empty reply.")
    return text


def classify(message: str, history_text: str, timeout: float) -> str:
    """Stage C of the intent router: the Space's /classify returns the model's raw JSON text,
    which rag/router.py:parse_llm_route validates. Raises on timeout / HTTP errors."""
    data = _post("/classify", {"message": message[:500], "history": history_text[:600]}, timeout)
    raw = data.get("raw")
    if not isinstance(raw, str):
        raise ValueError("classifier reply has no 'raw' text")
    return raw


def answer(question: str, chunks: list[dict], top_k: int = config.DEFAULT_TOP_K,
           use_llm: bool | None = None, model: str | None = None, temperature: float | None = None,
           **context) -> dict:
    """chunks: best first. The LLM may read more chunks than the top_k shown as sources.
    use_llm=None follows USE_LLM; model is one of config.LLM_MODELS (default LLM_DEFAULT_MODEL).
    context: history / identity / previous_answer / task, passed on to generate()."""
    sources = chunks[:max(1, top_k)]
    if not chunks:
        return {"found": False, "mode": "retrieval", "answer": None, "sources": []}
    model = pick_model(model)
    temperature = pick_temperature(temperature)
    if config.USE_LLM if use_llm is None else use_llm:
        try:
            start = time.time()
            text = generate(question, chunks, model, temperature, **context)
            return {"found": True, "mode": "llm", "model": model, "temperature": temperature, "answer": text,
                    "seconds": round(time.time() - start, 1), "sources": sources}
        except Exception as err:  # Space asleep / down / timeout: show the passages instead
            log.warning("LLM answer failed, falling back to retrieval: %s", err)
    return {"found": True, "mode": "retrieval", "answer": None, "sources": sources}


def pick_model(model: str | None) -> str:
    return model if model in config.LLM_MODELS else config.LLM_DEFAULT_MODEL


def pick_temperature(temperature: float | None) -> float:
    if temperature is None:
        return config.LLM_DEFAULT_TEMPERATURE
    return round(max(0.0, min(float(temperature), config.LLM_MAX_TEMPERATURE)), 2)
