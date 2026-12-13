"""Lightweight HTTP wrapper around the digital twin's chat() logic, so it can be
called from the static website (../public/ai-twin.js) instead of only through the
Gradio UI in app.py. Run with:

    uv run --no-project uvicorn api:app --reload --port 8799

from this folder (or use .venv/bin/python -m uvicorn api:app --port 8799).
"""

import os
import time
import sys
from pathlib import Path
from typing import List, Optional

BASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE_DIR))
os.chdir(BASE_DIR)  # profile.md / docs/ are opened with relative paths in context.py

import requests
from dotenv import load_dotenv

load_dotenv(override=True)

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from openai import OpenAI

from context import TWIN_SYSTEM_PROMPT, TWIN_NAME, TWIN_GREETING
from tools import tools, handle_tool_calls, log_qa
from rag import config as rag_config
from rag.retrieve import search as rag_search, chunks_by_id as rag_chunks_by_id
from rag.answer import answer as rag_answer
from rag.mcp_server import router as mcp_router
from rag import agent as t801_agent, router as t801_router, taught as t801_taught, turn_log as t801_log

MODEL_NAME = "llama-3.3-70b-versatile"
GROQ_API_KEY = os.getenv("GROQ_API_KEY")

# Models the frontend's model-select dropdown is allowed to request. Add new entries here
# (and a matching <option> in ai-twin.html) as more models/providers are wired up.
AVAILABLE_MODELS = {
    "llama-3.3-70b-versatile": "llama-3.3-70b-versatile",
}

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(mcp_router)   # POST /mcp: MCP server for the site's content (see rag/mcp_server.py)


class Message(BaseModel):
    role: str
    content: str


class SearchRequest(BaseModel):
    query: str
    top_k: int = rag_config.DEFAULT_TOP_K
    collection: Optional[str] = None  # "profile", "blog" or None for both
    trace: bool = False               # /search only: include a step-by-step record of the search
    llm: Optional[bool] = None        # /ask only: write an answer with an LLM (None: follow USE_LLM)
    model: Optional[str] = None       # /ask only: "qwen3-1.7b" or "bitnet-2b"
    temperature: Optional[float] = None  # /ask only: sampling temperature for the written answer (0-1.5)
    session_id: Optional[str] = None  # /ask only: the visitor's conversation (random id kept by the page)
    lang: Optional[str] = None        # /ask only: the page language, a hint for language detection
    adaptive: bool = True             # /ask only: False = the old behaviour (always retrieve)


class TurnRequest(BaseModel):
    message: str
    session_id: Optional[str] = None  # random id per browser tab (sessionStorage); history is never shared
    lang: Optional[str] = None        # page language (hint only: the message's own language wins)
    top_k: int = rag_config.DEFAULT_TOP_K
    model: Optional[str] = None       # "qwen3-1.7b" | "bitnet-2b" | "retrieval" (no LLM)
    trace: bool = False               # include the step-by-step record (router + retrieval)
    page: Optional[str] = None        # for the conversation log: the page it was asked on (/ai-twin, /cv, …)
    client: Optional[str] = None      # "ai-twin" | "chat" (the chat button)
    panel: bool = False               # asked from Farhad's own panel (the Data page can hide these)


class ReplyRequest(BaseModel):
    message: str                      # the visitor's original message (the LLM answers this, not the rewrite)
    mode: str                         # response_mode from /turn: grounded_rag | contextual | direct_llm
    ids: List[int] = []               # chunk ids from /turn (grounded / contextual)
    session_id: Optional[str] = None
    turn_id: Optional[int] = None
    top_k: int = rag_config.DEFAULT_TOP_K
    model: Optional[str] = None
    temperature: Optional[float] = None


class AnswerRequest(BaseModel):
    query: str
    ids: List[int]                    # chunk ids returned by /search (best first)
    top_k: int = rag_config.DEFAULT_TOP_K
    model: Optional[str] = None
    temperature: Optional[float] = None


class ChatRequest(BaseModel):
    message: str
    history: Optional[List[Message]] = None
    model: Optional[str] = None


@app.on_event("startup")
def warm_up_search():
    """Load the embedding model in the background so the first T801 question is not slow."""
    import threading

    def load():
        try:
            # Only when the model runs here (not on a small host; see rag/config.py LOCAL_EMBED).
            if rag_config.LOCAL_EMBED and rag_config.DB_PATH.exists():
                from rag.embed import embed_query
                embed_query("warm up")
        except Exception as err:  # retrieval falls back to keyword search
            print("T801: embedding model not loaded:", err)

    threading.Thread(target=load, daemon=True).start()


@app.get("/health")
def health():
    return {"status": "ok", "groq_configured": bool(GROQ_API_KEY), "twin_name": TWIN_NAME,
            "rag_index": rag_config.DB_PATH.exists(), "use_llm": rag_config.USE_LLM,
            "embeddings": "local" if rag_config.LOCAL_EMBED else "space" if rag_config.REMOTE_EMBED else "off",
            "llm_url_set": bool(rag_config.LLM_URL),
            "taught_answers": t801_taught.status(),
            "conversation_log": "backend (LOG_TOKEN set)" if t801_log.enabled() else "browser",
            "router": {"semantic_vectors": "cached" if not t801_router.vectors_stale() else "stale",
                       "policy": {k: v for k, v in t801_router.POLICY.items() if k != "supported_languages"}}}


_llm_status_cache = {"at": 0.0, "value": None}


@app.get("/llm/status")
def llm_status():
    """Which answer-writing models can be used right now (the green/red light on the AI Twin page).
    Asks the answer-writer Space's /health; cached for 30 s so page visits do not hammer it."""
    now = time.time()
    if _llm_status_cache["value"] is not None and now - _llm_status_cache["at"] < 30:
        return _llm_status_cache["value"]
    models = {name: False for name in rag_config.LLM_MODELS}
    if not rag_config.LLM_URL:
        value = {"available": False, "models": models, "reason": "not configured"}
    else:
        try:
            res = requests.get(rag_config.LLM_URL.rstrip("/") + "/health", timeout=6)
            res.raise_for_status()
            served = res.json().get("models", {})
            for name in models:
                info = served.get(name) or {}
                models[name] = bool(info.get("loaded")) and not info.get("error")
            value = {"available": any(models.values()), "models": models,
                     "reason": "ok" if any(models.values()) else "models not loaded"}
        except Exception:   # asleep, starting or down
            value = {"available": False, "models": models, "reason": "unreachable"}
    _llm_status_cache.update(at=now, value=value)
    return value


@app.get("/greeting")
def greeting():
    return {"greeting": TWIN_GREETING}


@app.post("/chat")
def chat_endpoint(req: ChatRequest):
    if not GROQ_API_KEY:
        return {
            "error": "GROQ_API_KEY is not set. Add a free key from console.groq.com to your .env file to enable the AI Twin."
        }

    model_name = AVAILABLE_MODELS.get(req.model, MODEL_NAME)

    groq = OpenAI(api_key=GROQ_API_KEY, base_url="https://api.groq.com/openai/v1")
    system = [{"role": "system", "content": TWIN_SYSTEM_PROMPT}]
    clean_history = [
        {"role": m.role, "content": m.content}
        for m in (req.history or [])
        if m.role in ("user", "assistant") and m.content
    ]
    messages = system + clean_history + [{"role": "user", "content": req.message}]

    response = groq.chat.completions.create(model=model_name, messages=messages, tools=tools)
    while response.choices[0].finish_reason == "tool_calls":
        tool_message = response.choices[0].message
        tool_calls = tool_message.tool_calls
        results = handle_tool_calls(tool_calls)
        messages.append(tool_message)
        messages.extend(results)
        response = groq.chat.completions.create(model=model_name, messages=messages, tools=tools)

    answer = response.choices[0].message.content
    log_qa(req.message, answer)
    return {"answer": answer}


# ---------------------------------------------------------------------------
# T801 site search (website chat widget, ../public/t801.js). See rag/ and README.
#   POST /turn    intent router + retrieval only when needed (rag/agent.py, rag/router.py)
#   POST /reply   the LLM half of a turn: grounded, contextual or direct answer
#   POST /search  retrieval only: hybrid keyword + semantic search over the site
#   POST /ask     /turn + /reply in one call (adaptive=false: always retrieve, the old behaviour)
# ---------------------------------------------------------------------------
@app.post("/search")
def search_endpoint(req: SearchRequest):
    try:
        if not req.trace:
            return {"results": rag_search(req.query[:500], req.top_k, req.collection)}
        trace: list = []
        start = time.perf_counter()
        results = rag_search(req.query[:500], req.top_k, req.collection, trace=trace)
        return {"results": results, "trace": trace, "ms": round((time.perf_counter() - start) * 1000, 1)}
    except FileNotFoundError as err:
        return {"error": str(err), "results": []}


@app.post("/ask")
def ask_endpoint(req: SearchRequest):
    """One-call answer. adaptive (default): the intent router decides whether to search at all
    (greetings, identity questions... get a direct reply). adaptive=false: always retrieve, as before."""
    use_llm = rag_config.USE_LLM if req.llm is None else req.llm
    if req.adaptive:
        try:
            return t801_agent.ask(req.query, req.session_id, req.lang, req.top_k,
                                  req.model if use_llm else "retrieval", req.temperature)
        except FileNotFoundError as err:
            return {"error": str(err), "found": False, "sources": []}
    # With an LLM, retrieve a few extra passages for it to read; only top_k are shown as sources.
    k = max(req.top_k, rag_config.LLM_CONTEXT_CHUNKS) if use_llm else req.top_k
    try:
        chunks = rag_search(req.query[:500], k, req.collection)
    except FileNotFoundError as err:
        return {"error": str(err), "found": False, "sources": []}
    return rag_answer(req.query[:500], chunks, req.top_k, use_llm, req.model, req.temperature)


@app.post("/turn")
def turn_endpoint(req: TurnRequest, request: Request):
    """First half of a T-801 turn (fast): intent routing, and retrieval only when it is needed.
    Returns the route, a direct answer (templates) or the passages, and needs_reply when /reply
    should write the answer with the language model. With LOG_TOKEN set, the finished turn is logged
    for the Data page from here (rag/turn_log.py) and `logged: true` tells the page not to log it itself."""
    logging_on = t801_log.enabled()
    try:
        out = t801_agent.turn(req.message, req.session_id, req.lang, req.top_k, req.model, req.trace or logging_on)
    except FileNotFoundError as err:
        out = {"error": str(err), "found": False, "results": []}
    if logging_on:
        try:
            t801_log.after_turn(out, req, request)
        except Exception as err:
            print(f"T-801 log skipped: {err}", file=sys.stderr)
        if not req.trace:
            out.pop("trace", None)
        out["logged"] = True
    return out


@app.post("/reply")
def reply_endpoint(req: ReplyRequest):
    """Second half (slow): the language model writes a grounded (C), contextual (D) or direct (B) answer."""
    if req.mode not in ("grounded_rag", "contextual", "direct_llm"):
        return {"error": "mode must be grounded_rag, contextual or direct_llm", "found": False, "sources": []}
    try:
        out = t801_agent.reply(req.message, req.mode, req.ids, req.session_id, req.turn_id, req.top_k,
                               req.model, req.temperature)
    except FileNotFoundError as err:
        out = {"error": str(err), "found": False, "sources": []}
    try:
        t801_log.after_reply(out, req)
    except Exception as err:
        print(f"T-801 log skipped: {err}", file=sys.stderr)
    return out


@app.post("/answer")
def answer_endpoint(req: AnswerRequest):
    """Second half of /ask, used by the AI Twin page to show retrieval and generation live:
    the page calls /search (with trace), shows those steps, then sends the chunk ids here."""
    try:
        chunks = rag_chunks_by_id(req.ids)
    except FileNotFoundError as err:
        return {"error": str(err), "found": False, "sources": []}
    return rag_answer(req.query[:500], chunks, req.top_k, True, req.model, req.temperature)
