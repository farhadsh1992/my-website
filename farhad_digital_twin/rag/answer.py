"""Answer generation, kept separate from retrieval (rag/retrieve.py).

Pipeline:  question -> retrieve.search() -> chunks -> answer() -> reply

USE_LLM=false: the reply is the retrieved chunks themselves; the website widget shows
each chunk's text, page title and a link to the source page.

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


def generate(question: str, chunks: list[dict], model: str = config.LLM_DEFAULT_MODEL,
             temperature: float = config.LLM_DEFAULT_TEMPERATURE) -> str:
    """LLM step: turn the retrieved chunks into a written answer (raises on failure)."""
    if not config.LLM_URL:
        raise RuntimeError("USE_LLM is on but LLM_URL is not set.")
    headers = {"X-T801-Secret": config.LLM_SECRET} if config.LLM_SECRET else {}
    res = requests.post(
        config.LLM_URL.rstrip("/") + "/generate",
        json={"question": question, "model": model, "temperature": temperature,
              "chunks": [{"title": c["title"], "text": c["text"]} for c in chunks]},
        headers=headers,
        timeout=config.LLM_TIMEOUT,
    )
    res.raise_for_status()
    answer = (res.json().get("answer") or "").strip()
    if not answer:
        raise RuntimeError("The answer writer returned an empty answer.")
    return answer


def answer(question: str, chunks: list[dict], top_k: int = config.DEFAULT_TOP_K,
           use_llm: bool | None = None, model: str | None = None, temperature: float | None = None) -> dict:
    """chunks: best first. The LLM may read more chunks than the top_k shown as sources.
    use_llm=None follows USE_LLM; model is one of config.LLM_MODELS (default LLM_DEFAULT_MODEL)."""
    sources = chunks[:max(1, top_k)]
    if not chunks:
        return {"found": False, "mode": "retrieval", "answer": None, "sources": []}
    model = model if model in config.LLM_MODELS else config.LLM_DEFAULT_MODEL
    temperature = config.LLM_DEFAULT_TEMPERATURE if temperature is None else \
        round(max(0.0, min(float(temperature), config.LLM_MAX_TEMPERATURE)), 2)
    if config.USE_LLM if use_llm is None else use_llm:
        try:
            start = time.time()
            text = generate(question, chunks, model, temperature)
            return {"found": True, "mode": "llm", "model": model, "temperature": temperature, "answer": text,
                    "seconds": round(time.time() - start, 1), "sources": sources}
        except Exception as err:  # Space asleep / down / timeout: show the passages instead
            log.warning("LLM answer failed, falling back to retrieval: %s", err)
    return {"found": True, "mode": "retrieval", "answer": None, "sources": sources}
