"""MCP server for the website's content (blog, CV, projects): lets AI agents and apps search it.

Endpoint: POST /mcp on the backend (e.g. https://my-website-1pap.onrender.com/mcp), using the
Model Context Protocol's Streamable HTTP transport in its simplest, stateless form: every POST
carries one JSON-RPC message and gets a plain JSON reply (no sessions, no server-sent events).
It is read-only and serves only content that is already public on farhadshad.com.

Tools
  search_blog(query, top_k=3)                         blog posts and lessons
  search_site(query, top_k=3, collection="all")       blog + CV + projects ("all" | "blog" | "profile")
  list_blog_posts()                                   the blog's posts with their links

Search is T-801's hybrid retrieval (rag/retrieve.py), including its relevance check: when nothing
relevant is found the result says so (found = false), so a client can fall back to a web search.

Kept dependency-free on purpose (no MCP SDK) so it adds nothing to the small Render instance.
"""

import json

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response

from . import config
from .retrieve import _connect, search

SERVER_INFO = {"name": "farhadshad-blog", "title": "Farhad Shadmand's blog and site", "version": "1.0.0"}
PROTOCOL_VERSIONS = ("2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05")   # newest first
MAX_TOP_K = 5

INSTRUCTIONS = (
    "Search the content of farhadshad.com: Farhad Shadmand's machine learning blog (lessons on math "
    "foundations, calculus and optimization, generalization, classical ML algorithms, quantization, "
    "deep learning for audio, image watermarking) and his CV and projects. Results are passages from the "
    "site with links. If found is false, the site has nothing relevant: use another source."
)

_PASSAGE_SCHEMA = {
    "type": "object",
    "properties": {
        "found": {"type": "boolean", "description": "False when nothing relevant was found"},
        "query": {"type": "string"},
        "results": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "url": {"type": "string"},
                    "collection": {"type": "string", "enum": ["blog", "profile"]},
                    "text": {"type": "string"},
                    "score": {"type": "number"},
                },
                "required": ["title", "url", "collection", "text"],
            },
        },
    },
    "required": ["found", "query", "results"],
}

TOOLS = [
    {
        "name": "search_blog",
        "title": "Search the blog",
        "description": "Search Farhad Shadmand's machine learning blog (posts and lessons) for passages that "
                       "answer a question. Returns the best passages with titles and links, or found = false.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "The question or keywords, any language"},
                "top_k": {"type": "integer", "minimum": 1, "maximum": MAX_TOP_K, "default": 3,
                          "description": "How many passages to return"},
            },
            "required": ["query"],
        },
        "outputSchema": _PASSAGE_SCHEMA,
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "search_site",
        "title": "Search the whole site",
        "description": "Search all of farhadshad.com: the blog plus Farhad Shadmand's CV and projects. "
                       "Use collection = 'profile' for questions about Farhad himself.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "The question or keywords, any language"},
                "top_k": {"type": "integer", "minimum": 1, "maximum": MAX_TOP_K, "default": 3},
                "collection": {"type": "string", "enum": ["all", "blog", "profile"], "default": "all"},
            },
            "required": ["query"],
        },
        "outputSchema": _PASSAGE_SCHEMA,
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "list_blog_posts",
        "title": "List blog posts",
        "description": "List the posts on Farhad Shadmand's blog with their links.",
        "inputSchema": {"type": "object", "properties": {}},
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
]


class InvalidParams(ValueError):
    pass


def _run_search(args: dict, collection: str | None) -> dict:
    query = args.get("query")
    if not isinstance(query, str) or not query.strip():
        raise InvalidParams("'query' must be a non-empty string")
    try:
        top_k = int(args.get("top_k", 3))
    except (TypeError, ValueError):
        raise InvalidParams("'top_k' must be an integer")
    top_k = max(1, min(top_k, MAX_TOP_K))
    hits = search(query.strip()[:500], top_k, collection)
    results = [{"title": h["title"], "url": h["url"], "collection": h["collection"],
                "text": h["text"], "score": h["score"]} for h in hits]
    data = {"found": bool(results), "query": query.strip(), "results": results}
    if results:
        text = "\n\n".join(f"[{i}] {r['title']}\n{r['url']}\n{r['text']}" for i, r in enumerate(results, 1))
    else:
        text = f"Nothing relevant to \"{query.strip()}\" was found on farhadshad.com."
    return {"content": [{"type": "text", "text": text}], "structuredContent": data, "isError": False}


def _list_posts() -> dict:
    conn = _connect()
    try:
        rows = conn.execute(
            "SELECT title, path, text FROM chunks WHERE collection = 'blog' AND chunk_index = 0 "
            "AND text LIKE '%Blog post, %' ORDER BY id").fetchall()
    finally:
        conn.close()
    posts = []
    for title, path, text in rows:
        date = next((line.split("Blog post, ", 1)[1] for line in text.splitlines() if "Blog post, " in line), "")
        posts.append({"title": title, "url": config.SITE_URL + path, "date": date.strip()})
    text = "\n".join(f"- {p['title']} ({p['date']}): {p['url']}" for p in posts) or "No posts found."
    return {"content": [{"type": "text", "text": text}], "structuredContent": {"posts": posts}, "isError": False}


def _call_tool(params: dict) -> dict:
    name, args = params.get("name"), params.get("arguments") or {}
    if not isinstance(args, dict):
        raise InvalidParams("'arguments' must be an object")
    if name == "search_blog":
        return _run_search(args, "blog")
    if name == "search_site":
        collection = args.get("collection", "all")
        if collection not in ("all", "blog", "profile"):
            raise InvalidParams("'collection' must be 'all', 'blog' or 'profile'")
        return _run_search(args, None if collection == "all" else collection)
    if name == "list_blog_posts":
        return _list_posts()
    raise InvalidParams(f"Unknown tool: {name}")


def handle(message) -> dict | None:
    """Handle one JSON-RPC message. Returns the response, or None for notifications."""
    if not isinstance(message, dict) or message.get("jsonrpc") != "2.0" or not isinstance(message.get("method"), str):
        return {"jsonrpc": "2.0", "id": message.get("id") if isinstance(message, dict) else None,
                "error": {"code": -32600, "message": "Invalid Request"}}
    method, params, msg_id = message["method"], message.get("params") or {}, message.get("id")
    if "id" not in message:          # notification (e.g. notifications/initialized): no reply
        return None

    def ok(result):
        return {"jsonrpc": "2.0", "id": msg_id, "result": result}

    def fail(code, text):
        return {"jsonrpc": "2.0", "id": msg_id, "error": {"code": code, "message": text}}

    try:
        if method == "initialize":
            requested = params.get("protocolVersion")
            version = requested if requested in PROTOCOL_VERSIONS else PROTOCOL_VERSIONS[0]
            return ok({"protocolVersion": version, "capabilities": {"tools": {"listChanged": False}},
                       "serverInfo": SERVER_INFO, "instructions": INSTRUCTIONS})
        if method == "ping":
            return ok({})
        if method == "tools/list":
            return ok({"tools": TOOLS})
        if method == "tools/call":
            try:
                return ok(_call_tool(params))
            except InvalidParams as err:
                return fail(-32602, str(err))
            except FileNotFoundError:
                return ok({"content": [{"type": "text", "text": "The search index is not available."}],
                           "isError": True})
        if method in ("resources/list", "prompts/list"):
            return ok({method.split("/")[0]: []})
        return fail(-32601, f"Method not found: {method}")
    except Exception as err:   # never leak a stack trace to the client
        return fail(-32603, f"Internal error: {type(err).__name__}")


router = APIRouter()


@router.post("/mcp")
async def mcp_post(request: Request):
    try:
        body = json.loads(await request.body())
    except (ValueError, UnicodeDecodeError):
        return JSONResponse({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}},
                            status_code=400)
    if isinstance(body, list):                      # JSON-RPC batch (older protocol versions)
        replies = [r for r in (handle(m) for m in body) if r is not None]
        return JSONResponse(replies) if replies else Response(status_code=202)
    reply = handle(body)
    return JSONResponse(reply) if reply is not None else Response(status_code=202)


@router.get("/mcp")
@router.delete("/mcp")
async def mcp_other():
    # Stateless server: no server-to-client event stream and no sessions to end.
    return Response(status_code=405, headers={"Allow": "POST"})
