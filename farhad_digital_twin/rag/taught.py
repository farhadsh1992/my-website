"""Taught answers: answers Farhad wrote or corrected on the website's Data page (/panel/data).

The Worker keeps them in KV and serves the switched-on ones at GET {SITE_URL}/api/t801/taught
(worker/t801_log.js) as {items: [{id, questions: [text], answer, updated}]}. This module fetches that list
(every REFRESH_S seconds, in a background thread, so a turn never waits for it) and, at the start of each turn
(rag/agent.py), looks for a taught question that means the same as the visitor's message:

    1. the same words (lower case, punctuation and extra spaces ignored)       → similarity 1.0
    2. else cosine similarity of the embeddings ≥ taught_min_similarity (policy, default 0.93; 0.9 already
       matched "Where does Farhad work?" to "Where is Farhad based?", so keep it high and teach several wordings)
    3. else, without embeddings, word overlap (Jaccard) ≥ 0.8

A match answers at once with the taught text: no search and no language model.
T801_TAUGHT_URL overrides the address ("" switches taught answers off).
"""

import json
import logging
import os
import re
import threading
import time
import unicodedata
import urllib.request

import numpy as np

from . import config

log = logging.getLogger("rag")
URL = os.getenv("T801_TAUGHT_URL", config.SITE_URL.rstrip("/") + "/api/t801/taught")
REFRESH_S = 120
_lock = threading.Lock()
_state = {"items": [], "rows": [], "vecs": None, "loaded_at": 0.0, "loading": False, "error": None}


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKC", text or "").lower()
    text = re.sub(r"[^\w\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _words(text: str) -> set:
    return set(normalize(text).split())


def _load(embed_fn) -> None:
    try:
        req = urllib.request.Request(URL, headers={"accept": "application/json", "user-agent": "t801-backend"})
        with urllib.request.urlopen(req, timeout=6) as res:
            items = json.loads(res.read().decode("utf-8")).get("items") or []
        rows = [(it, q) for it in items if it.get("answer") for q in (it.get("questions") or []) if q.strip()]
        vecs = None
        if rows and embed_fn is not None:
            try:
                got = [embed_fn(q) for _, q in rows]
                if all(v is not None for v in got):
                    vecs = np.vstack(got).astype(np.float32)
            except Exception as err:
                log.warning("Taught answers: embedding failed, word match only: %s", err)
        with _lock:
            _state.update(items=items, rows=rows, vecs=vecs, error=None)
        log.info("Taught answers: %d answer(s), %d question(s)", len(items), len(rows))
    except Exception as err:
        with _lock:
            _state["error"] = str(err)
        log.warning("Taught answers could not be loaded from %s: %s", URL, err)
    finally:
        with _lock:
            _state["loaded_at"] = time.time()
            _state["loading"] = False


def refresh(embed_fn=None, wait: bool = False) -> None:
    """Reload the list in the background when it is older than REFRESH_S (wait=True: now, in this thread)."""
    if not URL:
        return
    with _lock:
        if _state["loading"] or (not wait and time.time() - _state["loaded_at"] < REFRESH_S):
            return
        _state["loading"] = True
    if wait:
        _load(embed_fn)
    else:
        threading.Thread(target=_load, args=(embed_fn,), daemon=True).start()


def status() -> dict:
    with _lock:
        return {"url": URL, "answers": len(_state["items"]), "questions": len(_state["rows"]),
                "embedded": _state["vecs"] is not None, "loaded_at": _state["loaded_at"], "error": _state["error"]}


def match(message: str, embed_fn=None, min_similarity: float = 0.93) -> dict | None:
    """The taught answer for this message, or None: {id, answer, question, similarity, how}.
    Call refresh() first; embed_fn here embeds the message (the agent shares that vector with the router)."""
    with _lock:
        rows, vecs = _state["rows"], _state["vecs"]
    if not rows:
        return None
    n = normalize(message)
    if not n:
        return None
    for it, q in rows:
        if normalize(q) == n:
            return {"id": it.get("id"), "answer": it["answer"], "question": q, "similarity": 1.0, "how": "same words"}
    if vecs is not None and embed_fn is not None:
        v = embed_fn(message)
        if v is not None:
            sims = vecs @ np.asarray(v, dtype=np.float32).reshape(-1)
            i = int(np.argmax(sims))
            if float(sims[i]) >= min_similarity:
                it, q = rows[i]
                return {"id": it.get("id"), "answer": it["answer"], "question": q,
                        "similarity": round(float(sims[i]), 3), "how": "same meaning"}
            return None
    w = _words(message)
    best, best_row = 0.0, None
    for it, q in rows:
        qw = _words(q)
        j = len(w & qw) / max(1, len(w | qw))
        if j > best:
            best, best_row = j, (it, q)
    if best_row and best >= 0.8:
        it, q = best_row
        return {"id": it.get("id"), "answer": it["answer"], "question": q, "similarity": round(best, 3), "how": "same words (overlap)"}
    return None
