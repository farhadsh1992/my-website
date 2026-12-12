"""Hybrid retrieval over the site index: keyword search (SQLite FTS5, BM25) plus
semantic search (embeddings in sqlite-vec), merged with Reciprocal Rank Fusion.

    from rag.retrieve import search
    search("what did Farhad do at Adobe?", top_k=1)               # both collections
    search("k-nearest neighbors", top_k=3, collection="blog")     # one collection
"""

import json
import logging
import re
import sqlite3
import time
from functools import lru_cache

import numpy as np

from . import config

log = logging.getLogger("rag")

STOPWORDS = set("""
a an and are as at be by can could did do does for from had has have how i in is it its me my
of on or so tell than that the their them there these they this to was we were what when where
which who whom why will with would you your about please show give know explain
like love want get much many any some also other think does doing just very really
he his him she her hers ele dele ela dela eles lhe live lives living
o a os as um uma uns umas de do da dos das em no na nos nas por para com que qual quais quem
como onde quando porque e ou se ao aos é foi são sobre me fale diga mostre seu sua
""".split())

_semantic_failed = False
_remote_retry_at = 0.0


def _connect() -> sqlite3.Connection:
    if not config.DB_PATH.exists():
        raise FileNotFoundError(f"No search index at {config.DB_PATH}. Run: python -m rag.ingest")
    conn = sqlite3.connect(f"file:{config.DB_PATH}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    return conn


def _load_vec(conn: sqlite3.Connection) -> bool:
    try:
        import sqlite_vec
        conn.enable_load_extension(True)
        sqlite_vec.load(conn)
        conn.enable_load_extension(False)
        return conn.execute("SELECT 1 FROM sqlite_master WHERE name='chunks_vec'").fetchone() is not None
    except Exception:
        return False


def _terms(query: str) -> list[str]:
    terms = [t for t in re.findall(r"\w+", query.lower()) if len(t) > 1 and t not in STOPWORDS]
    return list(dict.fromkeys(terms))[:16]


def _fts_query(query: str) -> str | None:
    terms = _terms(query)
    return " OR ".join(f'"{t}"' for t in terms) if terms else None


def _coverage(conn, query: str, ids: list[int]) -> dict[int, float]:
    """Share of the question's words found in each chunk (a hit on one word of three is weak)."""
    terms = _terms(query)
    if not terms or not ids:
        return {}
    found = {cid: 0 for cid in ids}
    marks = ",".join("?" * len(ids))
    for term in terms:
        for (cid,) in conn.execute(f"SELECT rowid FROM chunks_fts WHERE chunks_fts MATCH ? AND rowid IN ({marks})",
                                   [f'"{term}"', *ids]):
            found[cid] += 1
    return {cid: n / len(terms) for cid, n in found.items()}


def keyword_search(conn, query: str, collection: str | None, limit: int) -> list[int]:
    match = _fts_query(query)
    if not match:
        return []
    sql = ("SELECT c.id FROM chunks_fts f JOIN chunks c ON c.id = f.rowid "
           "WHERE chunks_fts MATCH ? " + ("AND c.collection = ? " if collection else "") +
           "ORDER BY bm25(chunks_fts, 2.0, 1.0) LIMIT ?")
    params = [match] + ([collection] if collection else []) + [limit]
    return [row[0] for row in conn.execute(sql, params)]


@lru_cache(maxsize=2)
def _all_vectors(db_mtime: float):
    """Fallback when sqlite-vec is unavailable: brute force over every stored window vector."""
    conn = _connect()
    rows = conn.execute("SELECT v.chunk_id, c.collection, v.embedding FROM chunk_vectors v "
                        "JOIN chunks c ON c.id = v.chunk_id").fetchall()
    conn.close()
    ids = np.array([r[0] for r in rows])
    cols = np.array([r[1] for r in rows])
    mat = np.frombuffer(b"".join(r[2] for r in rows), dtype=np.float32).reshape(len(rows), config.EMBED_DIM) \
        if rows else np.zeros((0, config.EMBED_DIM), np.float32)
    return ids, cols, mat


def embed_text(text: str):
    """Unit embedding of a question, or None if semantic search is off or unavailable. Shared by the
    intent router (rag/router.py), so one vector can serve both routing and retrieval."""
    global _semantic_failed, _remote_retry_at
    if not config.SEMANTIC or _semantic_failed or time.time() < _remote_retry_at:
        return None
    try:
        from .embed import embed_query
        return embed_query(text)
    except Exception as err:
        if config.REMOTE_EMBED:
            # Space asleep or unreachable: keyword search for a minute, then try again.
            _remote_retry_at = time.time() + 60
            log.warning("Remote embedding failed, keyword search for 60 s: %s", err)
        else:
            _semantic_failed = True
            log.warning("Semantic search disabled, embedding model failed to load: %s", err)
        return None


def query_vector(conn, query: str):
    """Embedding of the question, or None if semantic search is off or unavailable."""
    if conn.execute("SELECT 1 FROM chunk_vectors LIMIT 1").fetchone() is None:
        return None
    return embed_text(query)


def _best_per_chunk(pairs) -> list[tuple[int, float]]:
    best: dict[int, float] = {}
    for cid, sim in pairs:
        if sim > best.get(cid, -2.0):
            best[cid] = sim
    return sorted(best.items(), key=lambda kv: kv[1], reverse=True)


def semantic_search(conn, q, collection: str | None, limit: int) -> list[tuple[int, float]]:
    """Returns [(chunk id, cosine similarity of its best window)], best first."""
    if q is None:
        return []
    windows = limit * 6
    if _load_vec(conn):
        sql = ("SELECT chunk_id, distance FROM chunks_vec WHERE embedding MATCH ? AND k = ?" +
               (" AND collection = ?" if collection else "") + " ORDER BY distance")
        params = [q.tobytes(), windows] + ([collection] if collection else [])
        # Unit vectors: L2 distance d -> cosine = 1 - d^2 / 2
        return _best_per_chunk((row[0], 1 - row[1] ** 2 / 2) for row in conn.execute(sql, params))[:limit]

    ids, cols, mat = _all_vectors(config.DB_PATH.stat().st_mtime)
    scores = mat @ q
    if collection:
        scores = np.where(cols == collection, scores, -np.inf)
    top = np.argsort(-scores)[:windows]
    return _best_per_chunk((int(ids[i]), float(scores[i])) for i in top if np.isfinite(scores[i]))[:limit]


# Questions about Farhad himself look in the CV / projects first.
ABOUT_HIM = re.compile(r"\b(he|his|him|farhad|shadmand|ele|dele|seu|sua|você|you|your)\b|\bاو\b|فرهاد", re.I)
BLOG_WORDS = re.compile(r"\b(blog|post|posts|article|lesson|wrote|write|written|artigo|aula)\b", re.I)


def _cosines(conn, q, ids: list[int]) -> dict[int, float]:
    """Cosine similarity of each chunk's best window to the question."""
    if q is None or not ids:
        return {}
    rows = conn.execute(f"SELECT chunk_id, embedding FROM chunk_vectors WHERE chunk_id IN "
                        f"({','.join('?' * len(ids))})", ids).fetchall()
    return dict(_best_per_chunk((r[0], float(np.frombuffer(r[1], dtype=np.float32) @ q)) for r in rows))


def _best_path(row, terms: list[str]) -> str:
    """Link to the section where the question's words first appear in the chunk, not just where it starts."""
    anchors = json.loads(row["anchors"] or "[]")
    if not anchors or not terms:
        return row["path"]
    for _, name in anchors:                       # a section named after the question wins
        if any(t[:5] in name.lower() for t in terms if len(t) >= 4):
            return row["path"].split("#")[0] + "#" + name
    text = row["text"].lower()
    hits = [m.start() for t in terms for m in [re.search(r"(?<!\w)" + re.escape(t), text)] if m]
    if not hits:
        return row["path"]
    first = min(hits)
    best = None
    for offset, name in anchors:
        if offset <= first:
            best = name
    return row["path"] if best is None else row["path"].split("#")[0] + "#" + best


def _titles(conn, ids) -> dict[int, str]:
    ids = list(ids)
    if not ids:
        return {}
    out = {}
    for cid, title, path in conn.execute(
            f"SELECT id, title, path FROM chunks WHERE id IN ({','.join('?' * len(ids))})", ids):
        # The CV is one long page: add its section so the entries can be told apart.
        section = path.split("#")[1] if path.startswith("/cv.html#") else ""
        out[cid] = f"{title} · {section.capitalize()}" if section else title
    return out


def _hybrid(conn, query: str, q, collection: str | None, top_k: int, trust_top_keyword: bool = False,
            trace: list | None = None, exclude: set | None = None) -> list[dict]:
    scope = collection or "profile + blog"
    t = time.perf_counter()
    keyword = keyword_search(conn, query, collection, config.CANDIDATES)
    t_kw = (time.perf_counter() - t) * 1000
    t = time.perf_counter()
    semantic = semantic_search(conn, q, collection, config.CANDIDATES)
    t_sem = (time.perf_counter() - t) * 1000

    # Reciprocal Rank Fusion: score = sum over lists of 1 / (k + rank)
    fused: dict[int, float] = {}
    for rank, cid in enumerate(keyword, start=1):
        fused[cid] = fused.get(cid, 0) + 1 / (config.RRF_K + rank)
    for rank, (cid, _) in enumerate(semantic, start=1):
        fused[cid] = fused.get(cid, 0) + 1 / (config.RRF_K + rank)

    keyword_rank = {cid: r for r, cid in enumerate(keyword, start=1)}
    semantic_rank = {cid: r for r, (cid, _) in enumerate(semantic, start=1)}
    cosine = _cosines(conn, q, list(fused))
    coverage = _coverage(conn, query, keyword)

    def relevant(cid: int) -> bool:
        if q is None:                       # keyword-only mode: most of the question's words must match
            if cid not in keyword_rank:
                return False
            cov = coverage.get(cid, 0)
            return cov > 0.5 or (trust_top_keyword and keyword_rank[cid] == 1 and cov >= 0.5)
        sim = cosine.get(cid, -1.0)
        if trust_top_keyword and keyword_rank.get(cid) == 1:
            # e.g. "his email" -> the CV's contact block, whose embedding is a mix of many things
            cov = coverage.get(cid, 0)
            if cov == 1 or (cov >= 0.5 and sim >= 0.10):
                return True
        strong_keyword = cid in keyword_rank and coverage.get(cid, 0) > 0.5 or coverage.get(cid, 0) == 1
        return sim >= config.MIN_COSINE or (strong_keyword and sim >= config.MIN_COSINE_KEYWORD)

    order = sorted(fused, key=fused.get, reverse=True)
    ranked = [cid for cid in order if relevant(cid) and not (exclude and cid in exclude)][:top_k]

    if trace is not None:   # step-by-step record for the AI Twin page's trajectory panel
        names = _titles(conn, set(keyword[:3]) | {c for c, _ in semantic[:3]} | set(order[:5]))
        trace.append({"step": "keyword", "label": "Keyword search · FTS5 / BM25", "ms": round(t_kw, 1),
                      "detail": f"{len(keyword)} hits in {scope}" + (f" · terms: {', '.join(_terms(query)[:6])}" if _terms(query) else " · no keywords"),
                      "items": [{"title": names.get(c, ""), "rank": i} for i, c in enumerate(keyword[:3], 1)]})
        trace.append({"step": "semantic", "label": "Semantic search · embeddings / sqlite-vec", "ms": round(t_sem, 1),
                      "detail": f"{len(semantic)} hits" if q is not None else "off (keyword-only mode)",
                      "items": [{"title": names.get(c, ""), "rank": i, "cosine": round(sim, 3)}
                                for i, (c, sim) in enumerate(semantic[:3], 1)]})
        trace.append({"step": "fusion", "label": "Reciprocal Rank Fusion", "ms": None,
                      "detail": f"{len(fused)} candidates merged (k = {config.RRF_K})",
                      "items": [{"title": names.get(c, ""), "rank": i, "rrf": round(fused[c], 4),
                                 "kw": keyword_rank.get(c), "sem": semantic_rank.get(c),
                                 "cosine": round(cosine[c], 3) if c in cosine else None, "kept": c in ranked}
                                for i, c in enumerate(order[:5], 1)]})
        trace.append({"step": "gate", "label": "Relevance check", "ms": None,
                      "detail": f"kept {len(ranked)} of {len(fused)} " + (
                          f"(cosine ≥ {config.MIN_COSINE}, or keyword match with cosine ≥ {config.MIN_COSINE_KEYWORD})"
                          if q is not None else "(keyword match with most of the question's words)")})
    if not ranked:
        return []
    rows = {r["id"]: r for r in conn.execute(
        f"SELECT * FROM chunks WHERE id IN ({','.join('?' * len(ranked))})", ranked)}
    terms = _terms(query)
    paths = {cid: _best_path(rows[cid], terms) for cid in ranked}
    return [{
        "id": cid,
        "title": rows[cid]["title"],
        "text": rows[cid]["text"],
        "path": paths[cid],
        "url": config.SITE_URL + paths[cid],
        "collection": rows[cid]["collection"],
        "chunk_index": rows[cid]["chunk_index"],
        "score": round(fused[cid], 5),
        "keyword_rank": keyword_rank.get(cid),
        "semantic_rank": semantic_rank.get(cid),
        "cosine": round(cosine[cid], 4) if cid in cosine else None,
    } for cid in ranked]


_UNSET = object()


def search(query: str, top_k: int = config.DEFAULT_TOP_K, collection: str | None = None,
           trace: list | None = None, query_vec=_UNSET, prefer: str | None = None,
           exclude_ids: list[int] | None = None) -> list[dict]:
    """Hybrid search over both collections (or one). Returns up to top_k relevant chunks, best first.
    Pass a list as trace to get a step-by-step record of the search (used by the AI Twin page).
    query_vec: the question's embedding if the intent router already computed it (None = keyword only).
    prefer: "profile" or "blog" = search that collection first, then everything if nothing passes the
    relevance gate (default: questions about Farhad prefer "profile", as before).
    exclude_ids: chunks already shown (e.g. "tell me more")."""
    query = (query or "").strip()
    if not query:
        return []
    top_k = max(1, min(int(top_k or config.DEFAULT_TOP_K), config.MAX_TOP_K))
    if collection not in config.COLLECTIONS:
        collection = None
    exclude = set(int(i) for i in exclude_ids or [])

    conn = _connect()
    try:
        t = time.perf_counter()
        reused = query_vec is not _UNSET
        q = query_vec if reused else query_vector(conn, query)
        if trace is not None:
            detail = (f"{config.EMBED_MODEL.split('/')[-1]} · {config.EMBED_DIM} dims"
                      + (" · reused from the intent router" if reused else "")
                      + (" · on Hugging Face" if config.REMOTE_EMBED and not reused else "")) if q is not None \
                else "embeddings unavailable, keyword search only"
            trace.append({"step": "embed", "label": "Embed question", "ms": 0.0 if reused else
                          round((time.perf_counter() - t) * 1000, 1), "detail": detail})
        if prefer not in config.COLLECTIONS:
            prefer = "profile" if ABOUT_HIM.search(query) and not BLOG_WORDS.search(query) else None
        if collection is None and prefer:
            names = {"profile": "CV & projects", "blog": "the blog"}
            if trace is not None:
                trace.append({"step": "route", "label": "Route", "ms": None,
                              "detail": f"search {names[prefer]} first"})
            results = _hybrid(conn, query, q, prefer, top_k, trust_top_keyword=prefer == "profile", trace=trace,
                              exclude=exclude)
            if results:
                return results
            if trace is not None:
                trace.append({"step": "route", "label": "Route", "ms": None,
                              "detail": f"nothing relevant in {names[prefer]} → search everything"})
        return _hybrid(conn, query, q, collection, top_k, trace=trace, exclude=exclude)
    finally:
        conn.close()


def chunks_by_id(ids: list[int]) -> list[dict]:
    """Chunks by id, in the given order (for /answer, which receives ids from the page)."""
    ids = [int(i) for i in ids][:config.MAX_TOP_K]
    if not ids:
        return []
    conn = _connect()
    try:
        rows = {r["id"]: r for r in conn.execute(
            f"SELECT * FROM chunks WHERE id IN ({','.join('?' * len(ids))})", ids)}
    finally:
        conn.close()
    return [{"id": i, "title": rows[i]["title"], "text": rows[i]["text"], "path": rows[i]["path"],
             "url": rows[i]["url"], "collection": rows[i]["collection"], "chunk_index": rows[i]["chunk_index"]}
            for i in ids if i in rows]
