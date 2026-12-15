"""MCP server for the website's content (blog, CV, projects): lets AI agents and apps search it.

Two endpoints on the backend (e.g. https://my-website-1pap.onrender.com):
  POST /mcp        the blog
  POST /mcp/site   the other pages: CV and My Projects
Both use the
Model Context Protocol's Streamable HTTP transport in its simplest, stateless form: every POST
carries one JSON-RPC message and gets a plain JSON reply (no sessions, no server-sent events).
It is read-only and serves only content that is already public on farhadshad.com.

Tools of /mcp (blog)
  search_blog(query, top_k=3)                         blog posts and lessons
  list_blog_posts()                                   the blog's posts with their links
  (search_site(query, top_k, collection) still answers on both endpoints for older clients, unlisted)

Tools of /mcp/site (CV and projects)
  search_profile(query, top_k=3)                      CV + My Projects together
  search_cv(query, top_k=3)                           the CV page only (experience, education, skills…)
  search_projects(query, top_k=3)                     the My Projects page only
  list_projects()                                     the projects with their links

Search is T-801's hybrid retrieval (rag/retrieve.py), including its relevance check: when nothing
relevant is found the result says so (found = false), so a client can fall back to a web search.

Kept dependency-free on purpose (no MCP SDK) so it adds nothing to the small Render instance.
"""

import json

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response

from . import config
from .retrieve import _connect, search

SERVER_INFO = {
    "blog": {"name": "farhadshad-blog", "title": "Farhad Shadmand's blog", "version": "1.1.0"},
    "site": {"name": "farhadshad-site", "title": "Farhad Shadmand's CV and projects", "version": "1.0.0"},
}
PROTOCOL_VERSIONS = ("2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05")   # newest first
MAX_TOP_K = 5

INSTRUCTIONS = {
    "blog": "Search Farhad Shadmand's machine learning blog on farhadshad.com (lessons on math foundations, "
            "probability, calculus and optimization, classical ML, unsupervised learning, LLMs, quantization, "
            "deep learning for audio, image watermarking). Results are passages with links. If found is false, "
            "the blog has nothing relevant: use another source.",
    "site": "Search Farhad Shadmand's CV and projects on farhadshad.com (experience, education, skills, "
            "publications, patents, and each project's problem, approach and outcome). Results are passages "
            "with links. If found is false, the pages have nothing relevant: use another source.",
}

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
        "name": "search_profile",
        "title": "Search the CV and projects",
        "description": "Search Farhad Shadmand's CV and My Projects pages together for passages that answer "
                       "a question about him, his work or his projects.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "The question or keywords, any language"},
                "top_k": {"type": "integer", "minimum": 1, "maximum": MAX_TOP_K, "default": 3},
            },
            "required": ["query"],
        },
        "outputSchema": _PASSAGE_SCHEMA,
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "search_cv",
        "title": "Search the CV",
        "description": "Search Farhad Shadmand's CV (about, experience, education, skills, publications, "
                       "patents, projects table) for passages that answer a question.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "The question or keywords, any language"},
                "top_k": {"type": "integer", "minimum": 1, "maximum": MAX_TOP_K, "default": 3},
            },
            "required": ["query"],
        },
        "outputSchema": _PASSAGE_SCHEMA,
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "search_projects",
        "title": "Search the projects",
        "description": "Search Farhad Shadmand's My Projects page (each project's problem, approach, "
                       "obstacles, outcome, keywords) for passages that answer a question.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "The question or keywords, any language"},
                "top_k": {"type": "integer", "minimum": 1, "maximum": MAX_TOP_K, "default": 3},
            },
            "required": ["query"],
        },
        "outputSchema": _PASSAGE_SCHEMA,
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "list_projects",
        "title": "List projects",
        "description": "List Farhad Shadmand's projects (title, where, one-line summary) with their links.",
        "inputSchema": {"type": "object", "properties": {}},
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


# Which tools each endpoint lists (search_site is still callable on both, for older clients)
LISTED = {
    "blog": ("search_blog", "list_blog_posts"),
    "site": ("search_profile", "search_cv", "search_projects", "list_projects"),
}
TOOLS_BY = {server: [t for t in TOOLS if t["name"] in names] for server, names in LISTED.items()}


class InvalidParams(ValueError):
    pass


PAGE_PATHS = {"cv": "/cv.html", "projects": "/my-projects.html"}


def _run_search(args: dict, collection: str | None, page: str | None = None) -> dict:
    query = args.get("query")
    if not isinstance(query, str) or not query.strip():
        raise InvalidParams("'query' must be a non-empty string")
    try:
        top_k = int(args.get("top_k", 3))
    except (TypeError, ValueError):
        raise InvalidParams("'top_k' must be an integer")
    top_k = max(1, min(top_k, MAX_TOP_K))
    if page:   # one page of the profile collection: search wider, keep that page's passages
        base = PAGE_PATHS[page]
        hits = [h for h in search(query.strip()[:500], config.MAX_TOP_K, "profile")
                if h["url"].split(config.SITE_URL, 1)[-1].split("#")[0] == base][:top_k]
    else:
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


def _list_projects() -> dict:
    conn = _connect()
    try:
        rows = conn.execute(
            "SELECT title, path, text FROM chunks WHERE collection = 'profile' AND chunk_index = 0 "
            "AND path LIKE '/my-projects.html#%' ORDER BY id").fetchall()
    finally:
        conn.close()
    projects = []
    for title, path, text in rows:
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        projects.append({"title": title.removeprefix("Project: "), "url": config.SITE_URL + path,
                         "where": lines[1] if len(lines) > 1 else "", "summary": lines[2] if len(lines) > 2 else ""})
    text = "\n".join(f"- {p['title']} ({p['where']}): {p['summary']} {p['url']}" for p in projects) \
        or "No projects found."
    return {"content": [{"type": "text", "text": text}], "structuredContent": {"projects": projects}, "isError": False}


def _call_tool(params: dict, server: str = "blog") -> dict:
    name, args = params.get("name"), params.get("arguments") or {}
    if name != "search_site" and name not in LISTED[server]:
        raise InvalidParams(f"Unknown tool: {name}")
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
    if name == "search_profile":
        return _run_search(args, "profile")
    if name == "search_cv":
        return _run_search(args, "profile", "cv")
    if name == "search_projects":
        return _run_search(args, "profile", "projects")
    if name == "list_projects":
        return _list_projects()
    raise InvalidParams(f"Unknown tool: {name}")


def handle(message, server: str = "blog") -> dict | None:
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
                       "serverInfo": SERVER_INFO[server], "instructions": INSTRUCTIONS[server]})
        if method == "ping":
            return ok({})
        if method == "tools/list":
            return ok({"tools": TOOLS_BY[server]})
        if method == "tools/call":
            try:
                return ok(_call_tool(params, server))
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


async def _serve(request: Request, server: str):
    try:
        body = json.loads(await request.body())
    except (ValueError, UnicodeDecodeError):
        return JSONResponse({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}},
                            status_code=400)
    if isinstance(body, list):                      # JSON-RPC batch (older protocol versions)
        replies = [r for r in (handle(m, server) for m in body) if r is not None]
        return JSONResponse(replies) if replies else Response(status_code=202)
    reply = handle(body, server)
    return JSONResponse(reply) if reply is not None else Response(status_code=202)


@router.post("/mcp")
async def mcp_post(request: Request):
    return await _serve(request, "blog")


@router.post("/mcp/site")
async def mcp_site_post(request: Request):
    return await _serve(request, "site")


@router.get("/mcp")
@router.delete("/mcp")
@router.get("/mcp/site")
@router.delete("/mcp/site")
async def mcp_other():
    # Stateless server: no server-to-client event stream and no sessions to end.
    return Response(status_code=405, headers={"Allow": "POST"})
