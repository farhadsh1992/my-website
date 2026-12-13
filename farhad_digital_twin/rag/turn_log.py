"""T-801 conversation log, sent by the backend (not the browser) to the Data page's store.

After each finished turn (the /turn result when no reply is needed, otherwise after /reply) one record goes to
the Worker: POST <T801_LOG_URL> (default SITE_URL/api/log/t801) with "Authorization: Bearer <LOG_TOKEN>".
The Worker (worker/t801_log.js) stores it in KV for 90 days and shows it on /panel/data. Because only the backend
knows LOG_TOKEN, visitors cannot post fake rows. Sending is fire-and-forget in a thread: it never slows or breaks
an answer. Without LOG_TOKEN nothing is sent and the chats log from the browser as before (`logged` stays False).

A turn that needs /reply waits here (memory, keyed by session + turn id) until the reply comes; if it never comes
(the visitor left), it is sent after PENDING_TTL seconds with no answer.
"""
from __future__ import annotations

import logging
import os
import threading
import time

import requests

log = logging.getLogger(__name__)

SITE_URL = os.getenv("SITE_URL", "https://farhadshad.com").rstrip("/")
LOG_URL = os.getenv("T801_LOG_URL", SITE_URL + "/api/log/t801")
PENDING_TTL = 300
MODEL_NAMES = {"qwen3-1.7b": "Qwen3 1.7B", "bitnet-2b": "BitNet 2B", "retrieval": "Retrieval (fast)"}

_pending: dict[tuple, dict] = {}
_lock = threading.Lock()


def enabled() -> bool:
    return bool(os.getenv("LOG_TOKEN"))


def client_ip(request) -> str:
    """Render puts the visitor first in X-Forwarded-For."""
    fwd = request.headers.get("x-forwarded-for", "")
    ip = fwd.split(",")[0].strip() if fwd else ""
    return ip or (request.client.host if request.client else "")


def _cut(v, n):
    return ("" if v is None else str(v))[:n]


def _sources(items) -> list[dict]:
    out = []
    for c in (items or [])[:8]:
        if c.get("title"):
            out.append({"title": _cut(c.get("title"), 200), "path": _cut(c.get("path") or c.get("url"), 300)})
    return out


def _steps(trace) -> list[dict]:
    out = []
    for s in (trace or [])[:40]:
        st = {"label": _cut(s.get("label"), 120), "detail": _cut(s.get("detail"), 600), "ms": s.get("ms"), "state": ""}
        if s.get("items"):
            st["items"] = [{"rank": it.get("rank"), "title": _cut(it.get("title"), 160), "kept": bool(it.get("kept")),
                            "rrf": it.get("rrf"), "cosine": it.get("cosine")} for it in s["items"][:5]]
        out.append(st)
    return [s for s in out if s["label"]]


def _post(rec: dict) -> None:
    def run():
        try:
            requests.post(LOG_URL, json=rec, timeout=10,
                          headers={"Authorization": "Bearer " + os.getenv("LOG_TOKEN", "")})
        except Exception as err:          # never matters to the visitor
            log.info("T-801 log not sent: %s", err)
    threading.Thread(target=run, daemon=True).start()


def _sweep() -> None:
    now = time.time()
    with _lock:
        old = [k for k, r in _pending.items() if now - r["_t"] > PENDING_TTL]
        recs = [_pending.pop(k) for k in old]
    for r in recs:
        r.pop("_t", None)
        r["reply_ms"] = None
        _post(r)


def after_turn(out: dict, req, request) -> None:
    """Called with the /turn result. Sends now, or keeps the record until /reply."""
    if not enabled():
        return
    _sweep()
    route = out.get("route") or {}
    rec = {
        "ip": client_ip(request), "ua": _cut(request.headers.get("user-agent"), 200),
        "question": _cut(req.message.strip(), 500), "lang": _cut(req.lang, 5), "session": _cut(req.session_id, 40),
        "page": _cut(getattr(req, "page", None), 120), "client": "ai-twin" if getattr(req, "client", None) == "ai-twin" else "chat",
        "panel": bool(getattr(req, "panel", False)),
        "mode": "error" if out.get("error") else (out.get("mode") or route.get("response_mode") or ""),
        "intent": _cut(route.get("intent"), 40), "found": bool(out.get("found")),
        "taught": _cut((out.get("taught") or {}).get("id"), 40),
        "answer": out.get("answer"), "sources": _sources(out.get("results")), "steps": _steps(out.get("trace")),
        "model": "—", "_t": time.time(),
    }
    if req.model == "retrieval" and rec["sources"]:
        rec["model"] = MODEL_NAMES["retrieval"]
    if not rec["answer"] and rec["sources"] and rec["mode"] != "error":
        rec["answer"] = "Passages: " + "; ".join(s["title"] for s in rec["sources"])
    if out.get("needs_reply") and out.get("turn_id") is not None:
        with _lock:
            _pending[(req.session_id or "", out["turn_id"])] = rec
        return
    total = (out.get("timing") or {}).get("total_ms")
    rec.pop("_t")
    rec["reply_ms"] = total
    _post(rec)


def after_reply(result: dict, req) -> None:
    """Called with the /reply result: completes the waiting record and sends it."""
    if not enabled():
        return
    with _lock:
        rec = _pending.pop(((req.session_id or ""), req.turn_id), None)
    if rec is None:
        return
    t = rec.pop("_t")
    llm_ms = (result.get("timing") or {}).get("llm_ms")
    if result.get("error"):
        rec["mode"] = "error"
    if result.get("mode") == "llm" and result.get("answer"):
        rec["answer"] = result["answer"]
        rec["model"] = MODEL_NAMES.get(result.get("model"), result.get("model") or "—")
        rec["steps"].append({"label": "LLM answer · " + rec["model"], "ms": llm_ms, "state": "",
                             "detail": f"temperature {result.get('temperature')}" if result.get("temperature") is not None else ""})
    else:
        rec["steps"].append({"label": "LLM unavailable · passages shown", "ms": llm_ms, "state": "warn", "detail": ""})
        if result.get("answer"):
            rec["answer"] = result["answer"]
    if result.get("sources"):
        rec["sources"] = _sources(result["sources"])
    rec["reply_ms"] = round((time.time() - t) * 1000, 1)
    _post(rec)
