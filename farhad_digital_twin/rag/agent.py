"""One T-801 conversation turn: Intent-Aware Adaptive Hybrid RAG.

    turn()   message ─▶ conversation context ─▶ intent router (rag/router.py)
                     ─▶ retrieval necessity gate
                          ├─ no retrieval: template reply (mode A), or a direct LLM / contextual reply
                          │                to be written by reply() (modes B and D), or clarification (E)
                          └─ retrieval:   query rewriting ─▶ collection routing ─▶ hybrid search + RRF
                                          ─▶ evidence relevance gate (rag/retrieve.py) ─▶ results (mode C)
    reply()  the slow LLM half (modes B, C, D), so the website can show the passages first.
    ask()    both halves in one call (POST /ask).

The website calls /turn then, if needs_reply, /reply. Every turn is stored in the visitor's
session (rag/conversation.py) so follow-ups can be resolved.
"""

import logging
import time

from . import config, router, taught
from .answer import answer as rag_answer, chat as llm_chat, classify as llm_classify, pick_model, pick_temperature
from .conversation import SessionStore
from .retrieve import chunks_by_id, embed_text, search

log = logging.getLogger("rag")
P = router.POLICY
STORE = SessionStore(P["history_max_turns"], P["session_ttl_minutes"], P["max_sessions"])
BUDGET = int(P["history_token_budget"])
_llm_router_off_until = 0.0


def _classifier(message: str, history_text: str) -> str:
    """Stage C call with a back-off: after a failure (timeout, Space without /classify) the LLM
    router is skipped for 5 minutes, so visitors do not wait for it on every ambiguous message."""
    global _llm_router_off_until
    if time.time() < _llm_router_off_until:
        raise RuntimeError("LLM router paused after a recent failure")
    try:
        return llm_classify(message, history_text, float(P["llm_router_timeout_s"]))
    except Exception:
        _llm_router_off_until = time.time() + 300
        raise


def llm_available(model: str | None) -> bool:
    return model != "retrieval" and bool(config.LLM_URL)


def _template_key(r: router.Route) -> str:
    if r.intent == "GENERAL_QUERY":
        return "general_off"
    if r.intent == "OUT_OF_SCOPE":
        return "out_of_scope"
    if r.reply_key in router.RESPONSES:
        return r.reply_key
    return {"GREETING": "greeting", "AGENT_IDENTITY": "who", "AGENT_CAPABILITIES": "capabilities",
            "SMALL_TALK": "chat"}.get(r.intent, "clarify")


def _gate_text(r: router.Route) -> str:
    if r.requires_retrieval:
        where = {"profile": "CV & projects first", "blog": "the blog first"}.get(r.collection or "", "all collections")
        return f"retrieval required → search {where}"
    return {"template": "no retrieval → direct template response",
            "direct_llm": "no retrieval → direct LLM response (no website passages)",
            "contextual": "no retrieval → reuse the previous answer and its evidence",
            "clarification": "no retrieval → clarification / scope response"}[r.response_mode]


def _taught_turn(message: str, session_id: str | None, steps: list | None, embed_fn, t0: float) -> dict | None:
    """A taught answer (written on the Data page, rag/taught.py) for this message: answered at once, before the
    router, with no search and no language model. None when nothing taught matches."""
    if not P.get("enable_taught_answers", True):
        return None
    t = time.perf_counter()
    try:
        taught.refresh(embed_text if config.SEMANTIC else None)
        hit = taught.match(message, embed_fn, float(P.get("taught_min_similarity", 0.93)))
    except Exception as err:
        log.warning("Taught answer check failed: %s", err)
        return None
    if not hit:
        return None
    ms = (time.perf_counter() - t) * 1000
    lang = router.detect_language(message)
    if steps is not None:
        steps.append({"step": "taught", "label": "Taught answer · Data page", "ms": round(ms, 1),
                      "detail": f"{hit['how']} as “{hit['question']}” (similarity {hit['similarity']:.2f}) → the answer "
                                "saved on the Data page, no search and no language model"})
    route = {"intent": "TAUGHT", "confidence": hit["similarity"], "requires_retrieval": False, "collection": "all",
             "rewritten_query": None, "language": lang, "response_mode": "template", "routing_method": "taught",
             "reply_key": None, "classification_ms": round(ms, 1), "stages": []}
    turn_rec = STORE.add(session_id, user=message, intent="TAUGHT", mode="template", language=lang, query=None,
                         source_ids=[], answer=hit["answer"], based_on=None)
    out = {"route": route, "mode": "template", "answer": hit["answer"], "results": [], "found": True,
           "needs_reply": False, "retrieved": False, "taught": {"id": hit["id"], "question": hit["question"],
                                                                 "similarity": hit["similarity"]},
           "turn_id": turn_rec.id if turn_rec else None,
           "timing": {"classification_ms": round(ms, 1), "retrieval_ms": None,
                      "total_ms": round((time.perf_counter() - t0) * 1000, 1)},
           "context": STORE.usage(session_id, BUDGET), "passages": 0}
    if steps is not None:
        out["trace"] = steps
    return out


def turn(message: str, session_id: str | None = None, lang: str | None = None, top_k: int = 1,
         model: str | None = None, trace: bool = False) -> dict:
    t0 = time.perf_counter()
    message = (message or "").strip()[:500]
    use_llm = llm_available(model)
    session = STORE.get(session_id)
    usage = STORE.usage(session_id, BUDGET)
    steps: list[dict] = []
    if trace:
        steps.append({"step": "context", "label": "Conversation context", "ms": None,
                      "detail": (f"{usage['turns']} earlier turn(s) · {usage['tokens_used']} / {BUDGET} tokens of history"
                                 if usage["turns"] else "new conversation")})

    # One embedding of the message, shared by the taught-answer check and the intent router.
    vec_cache: dict = {}

    def embed_once(text: str):
        if text not in vec_cache:
            vec_cache[text] = embed_text(text)
        return vec_cache[text]

    embed_fn = embed_once if config.SEMANTIC else None
    taught_out = _taught_turn(message, session_id, steps if trace else None, embed_fn, t0)
    if taught_out is not None:
        return taught_out

    r = router.route(message, lang, session, llm_allowed=use_llm,
                     embed_fn=embed_fn, llm_fn=_classifier if use_llm else None)
    if trace:
        steps.append({"step": "router", "label": f"Intent router · {r.routing_method}", "ms": round(r.ms, 1),
                      "detail": f"{r.intent} · confidence {r.confidence:.2f} · language {r.language}"
                                + (f" · query: {r.rewritten_query}" if r.rewritten_query and r.rewritten_query != message else ""),
                      "items": [{"rank": i, "title": f"{s['stage']}: {s.get('result') or '—'}"
                                 + (f" (cos {s['similarity']}, margin {s['margin']})" if "similarity" in s else "")
                                 + (f" ({s['error']})" if s.get("error") else "")}
                                for i, s in enumerate(r.stages, 1)]})
        steps.append({"step": "necessity", "label": "Retrieval necessity gate", "ms": None, "detail": _gate_text(r)})

    out = {"route": r.public(), "mode": r.response_mode, "answer": None, "results": [], "found": None,
           "needs_reply": False, "retrieved": False}
    retrieval_ms = None
    source_ids: list[int] = []
    answer_text = None
    based_on = None
    inherited_query = None
    k = max(top_k, config.LLM_CONTEXT_CHUNKS) if use_llm else top_k

    def retrieve(query: str, **kw) -> list[dict]:
        nonlocal retrieval_ms
        t = time.perf_counter()
        if r.vector_text is not None and r.vector_text == query:
            kw["query_vec"] = r.vector          # reuse the router's embedding (None = embeddings were unavailable)
        prefer = r.collection if r.collection in ("profile", "blog") else None
        results = search(query, k, None, trace=steps if trace else None, prefer=prefer, **kw)
        retrieval_ms = (time.perf_counter() - t) * 1000
        out["retrieved"] = True
        return results

    if r.requires_retrieval:
        results = retrieve(r.rewritten_query or message, exclude_ids=r.exclude_ids)
        out.update(results=results, found=bool(results), needs_reply=bool(results) and use_llm)
        source_ids = [c["id"] for c in results]
        if results and not use_llm:
            answer_text = "Passages: " + "; ".join(c["title"] for c in results[:top_k])
    elif r.response_mode == "contextual":
        prev = session.find(r.context_turn) if session and r.context_turn else None
        results = chunks_by_id(prev.source_ids) if prev else []
        based_on = prev.id if prev else None
        inherited_query = prev.query if prev else None     # "this topic" later still means the original subject
        source_ids = [c["id"] for c in results]
        out.update(results=results, found=bool(results))
        if use_llm and prev is not None:
            out["needs_reply"] = True
        else:
            answer_text = router.reply_text("contextual_no_llm", r.language)
    elif r.response_mode == "direct_llm":
        if use_llm:
            out["needs_reply"] = True
        else:
            answer_text = router.reply_text("general_no_llm" if r.intent == "GENERAL_QUERY" else "chat", r.language)
    elif r.intent == "GENERAL_QUERY" and P.get("probe_site_for_general_queries", True):
        # General knowledge is off: look at the website before declining (the router's vector is reused).
        results = retrieve(message)
        if results:
            out.update(results=results, found=True, needs_reply=use_llm, mode="grounded_rag")
            out["route"]["response_mode"] = "grounded_rag"
            source_ids = [c["id"] for c in results]
            if trace:
                steps.append({"step": "probe", "label": "Site check", "ms": None,
                              "detail": "general question, but the website has relevant passages → grounded answer"})
        else:
            answer_text = router.reply_text("general_off", r.language)
    else:
        answer_text = router.reply_text(_template_key(r), r.language)

    if answer_text is not None and not out["results"]:
        out["answer"] = answer_text
    elif answer_text is not None and r.response_mode == "contextual":
        out["answer"] = answer_text
    if out["results"] and not out["needs_reply"]:
        out["results"] = out["results"][:max(1, top_k)]

    t = STORE.add(session_id, user=message, intent=r.intent, mode=out["mode"], language=r.language,
                  query=r.rewritten_query if out["retrieved"] else inherited_query, source_ids=source_ids,
                  answer=answer_text, based_on=based_on)
    out["turn_id"] = t.id if t else None
    out["timing"] = {"classification_ms": round(r.ms, 1),
                     "retrieval_ms": round(retrieval_ms, 1) if retrieval_ms is not None else None,
                     "total_ms": round((time.perf_counter() - t0) * 1000, 1)}
    out["context"] = STORE.usage(session_id, BUDGET)
    out["passages"] = len(source_ids)
    if trace:
        out["trace"] = steps
    return out


def reply(message: str, mode: str, ids: list[int] | None = None, session_id: str | None = None,
          turn_id: int | None = None, top_k: int = 1, model: str | None = None,
          temperature: float | None = None) -> dict:
    """Write the answer for a turn whose /turn result said needs_reply (modes B, C and D)."""
    t0 = time.perf_counter()
    message = (message or "").strip()[:500]
    session = STORE.get(session_id)
    current = session.find(int(turn_id)) if session and turn_id is not None else None
    lang = current.language if current else router.detect_language(message)
    history = STORE.history(session_id, BUDGET, exclude_turn=turn_id)
    model, temperature = pick_model(model), pick_temperature(temperature)
    identity = router.IDENTITY

    if mode == "direct_llm":
        try:
            text = llm_chat(message, history, identity, model, temperature, lang)
            result = {"found": True, "mode": "llm", "model": model, "temperature": temperature, "answer": text,
                      "seconds": round(time.perf_counter() - t0, 1), "sources": []}
        except Exception as err:
            log.warning("Direct LLM reply failed: %s", err)
            text = router.reply_text("llm_unavailable", lang)
            result = {"found": True, "mode": "direct", "answer": text, "sources": []}
    else:
        chunks = chunks_by_id(ids or (current.source_ids if current else []))
        context = {"history": history, "identity": identity}
        if mode == "contextual":
            prev = session.find(current.based_on) if session and current and current.based_on else None
            context.update(previous_answer=(prev.answer if prev else None), task="contextual")
        result = rag_answer(message, chunks, top_k, True, model, temperature, **context)
        text = result.get("answer") or ("Passages: " + "; ".join(c["title"] for c in result.get("sources", [])))
    STORE.complete(session_id, turn_id, text)
    result["timing"] = {"llm_ms": round((time.perf_counter() - t0) * 1000, 1)}
    result["context"] = STORE.usage(session_id, BUDGET)
    return result


def ask(message: str, session_id: str | None = None, lang: str | None = None, top_k: int = 1,
        model: str | None = None, temperature: float | None = None) -> dict:
    """/turn and /reply in one call, in the older /ask reply shape {found, mode, answer, sources}."""
    first = turn(message, session_id, lang, top_k, model)
    base = {"route": first["route"], "timing": first["timing"], "context": first["context"]}
    if first["needs_reply"]:
        second = reply(message, first["mode"], [c["id"] for c in first["results"]], session_id, first["turn_id"],
                       top_k, model, temperature)
        second["timing"] = {**first["timing"], **second["timing"]}
        return {**second, "route": first["route"], "context": second["context"]}
    if first["answer"] is not None:
        return {"found": True, "mode": "direct", "answer": first["answer"],
                "sources": first["results"][:max(1, top_k)] if first["mode"] == "contextual" else [], **base}
    if first["results"]:
        return {"found": True, "mode": "retrieval", "answer": None, "sources": first["results"][:max(1, top_k)], **base}
    return {"found": False, "mode": "retrieval", "answer": None, "sources": [], **base}
