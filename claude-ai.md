# claude-ai.md — AI Twin page and T-801 RAG assistant

Reference for Claude when working on the AI Twin page, the T801 chat widget or the RAG backend.
(General site notes live in `CLAUDE.md`.)

## What it is

T-801 answers visitors' questions about Farhad (CV, projects, blog) **only from the website's own
content**, using hybrid RAG, then a small open LLM writes the answer. Since 2026-12-12 it is an
**Intent-Aware Adaptive Hybrid RAG** assistant: an intent router decides *before* retrieval whether the
website needs to be searched at all (greetings, "what is your name?", "thanks" never touch the index).

```
message ─▶ POST /turn (Render, api.py → rag/agent.py)
           ├─ conversation context   rag/conversation.py (this tab's session, last 6 turns, 600-token budget)
           ├─ intent router          rag/router.py: A rules → B semantic (cosine to rag/intents.json) → C optional LLM
           ├─ retrieval necessity gate
           │    no:  template reply (A) · direct LLM (B) · contextual = previous answer + evidence (D) · clarification (E)
           │    yes: query rewriting ("he", "this topic") → collection routing → rag/retrieve.py
           │         keyword FTS5/BM25 + semantic sqlite-vec → RRF (k=60) → evidence relevance gate (C)
           └─ POST /reply            rag/answer.py → llm_space (Hugging Face Space) → written answer + sources
                                     (falls back to the passages if the Space fails)
```
Architecture picture: `public/assets/images/projects/t801/workflow.jpg`, rendered from `scripts/t801_workflow.html`
(render command in its top comment).

## Two front ends

| Where | Files | Behaviour |
| --- | --- | --- |
| AI Twin page | `public/ai-twin.html`, `public/ai-twin.js`, styles in `public/style.css` (`.twin-*`) | Full chat. Since 2026-12-12 it calls `/turn` then, if `needs_reply`, `/reply`; the Trajectory shows Conversation context → Intent router → Retrieval necessity gate, and the search steps only when a search ran; status lines follow the real path ("Understanding your message…", then "Searching website content… / Ranking… / Generating grounded answer…", or "Understanding conversation context… / Preparing response…"); a **Router debug** panel (`#twin-debug`) appears only in panel mode, with `?t801debug=1` or `localStorage['t801-debug']='1'`; if the backend has no `/turn` (404) the old flow below is used. Older description: Always sends `llm: true` and the chosen `model`. Shows the answer, then "Sources · model · seconds" with links. One-line summary + **Info** button (a `<dialog>`) explaining RAG, the two models and the free Hugging Face hosting. Model picker (`#model-select`: Qwen3 1.7B, BitNet 2B, or **Retrieval (fast)** = `retrieval`, which shows the passages from `/search` and never calls `/answer`) with a status light (always green for Retrieval) in front (`#model-status`: green = the selected model is loaded on the answer-writer Space, red = not configured/asleep/down, grey = checking; from `GET /llm/status`, which reads the Space's `/health`, cached 30 s, re-checked every 60 s), top_k slider (`#t801-topk`) and answer temperature slider (`#t801-temp`, 0–1.5). Right side: live **Trajectory** panel (`aside.twin-trace`, hidden ≤1000px) — the page calls `/search` with `trace: true`, replays the steps (embed → route → keyword → semantic → RRF → relevance check), then shows the best passage at once as its own chat message ("Retrieval · top-k=1"), then `/answer` with the result ids (the model's answer arrives as a second message) while a running "Generate answer" step counts the seconds; badge RETRIEVAL → GENERATION → DONE. |
| Every other page | `public/t801.js`, `public/t801.css` | Same `/turn` → `/reply` flow, status lines and debug line (`.t801-debug`) as the AI Twin page; no empty Sources block for direct replies. Floating round button (bottom-right, avatar `public/assets/images/AI_agent.png`) opening a small chat popup. Sends `top_k` and the saved model; uses the LLM only if the backend has `USE_LLM=true`. Hidden on the AI Twin page (`body.twin-page`). |

- Shared settings in localStorage: `t801-top-k` (1–10, default 1), `t801-model` (`qwen3-1.7b` | `bitnet-2b` | `retrieval`; the T801 widget has the same picker in its header and sends `llm: false` for `retrieval`; with a model the widget also answers in two steps: `/search` → top-1 passage card, then `/answer` → written answer with source links), `t801-temperature` (0–1.5, default 0.2; sent as `temperature` to `/ask` and `/answer`, clamped by the backend, passed to the Space's `/generate`).
- Every HTML page loads `<link rel="stylesheet" href="/t801.css">` and `<script src="/t801.js" defer></script>`
  (root paths). **Add both to any new page**, including blog posts (the `add_to_blogs/` sources have them too).
- UI text uses the site's 7 languages (`data-en/pt/nl/de/fr/it/es`); the widget keeps its own strings table.
- API base: `http://127.0.0.1:8799` on localhost, otherwise `https://my-website-1pap.onrender.com`.

## Intent router and conversation (`rag/router.py`, `rag/agent.py`, `rag/conversation.py`)

- **Intents:** GREETING, SMALL_TALK, AGENT_IDENTITY, AGENT_CAPABILITIES, WEBSITE_QUERY, FOLLOW_UP, GENERAL_QUERY,
  OUT_OF_SCOPE, CLARIFICATION. A route = `{intent, confidence, requires_retrieval, collection, rewritten_query,
  language, response_mode, routing_method}` (+ `stages` for debugging). Confidence is a rule hit (1.0), a cosine or the
  LLM's own number, **not** a calibrated probability.
- **Stage A, rules:** whole-message regexes (never substrings) on a normalised text (NFKC, lower case, no accents or
  punctuation, Arabic → Persian letters, "hiiii" → "hi"), after a leading greeting / "please" / "T-801" is taken off,
  so "Hi, what is Farhad's research background?" is still retrieved. Names (Farhad, CV, PhD, blog, lesson…) or "he/his"
  → WEBSITE_QUERY directly. No embedding, no DB, no LLM.
- **Stage B, semantic:** cosine between the message and ~300 example sentences (`rag/intents.json`, en/pt/fr/fa +
  greetings in es/de/it/nl), embedded once with the retrieval model and cached in `rag/intent_vectors.npz`
  (committed; rebuilt by `python -m rag.router --build`, by `rag.ingest` and by the GitHub workflow when `intents.json`
  changes). Accepted when best ≥ `semantic_min_similarity` **and** best − runner-up ≥ `semantic_min_margin`. The same
  vector is reused by retrieval when the query was not rewritten.
- **Stage C, LLM (optional):** only when A and B are unsure and a model is chosen; the Space's `/classify` (Qwen3,
  thinking off, JSON grammar from a schema) → `parse_llm_route()` validates strictly (unknown keys/labels, bad
  confidence or language → ignored). Below `llm_router_min_confidence` (0.6), failed or timed out (20 s) → fallback; after
  a failure stage C pauses 5 min. The intent decides retrieval and mode, not the model's own fields.
- **Fallback:** WEBSITE_QUERY with retrieval (the old behaviour); the evidence gate still answers "not found".
- **Follow-ups:** "where did he study?" → "Where did Farhad Shadmand study?"; "does he have publications about this
  topic?" → the latest earlier query with a real subject; "explain that in simpler words" / "summarise" / "in
  Portuguese" → contextual (no search, previous answer + its passages); "tell me more" → same query, passages already
  shown excluded. Without history they get a clarification.
- **Policy** `rag/t801_policy.json` (env override `T801_<KEY>`): `allow_general_knowledge` (false: general questions
  are declined after a quick site check, `probe_site_for_general_queries`), `allow_small_talk`, `enable_*`
  switches, thresholds, history size/budget, session TTL. **Calibrate** after editing `intents.json`:
  `.venv/bin/python -m rag.router_eval --write` (held-out `rag/intent_validation.json`; takes the strictest thresholds
  within 7% of the best score with zero missed retrievals; also reports the embedding model per language —
  2026-12-12: 0.40 / 0.04, 95% intents, 0 missed retrievals; model alone en 91%, pt/fr/fa 100%).
- **Identity** `rag/agent_identity.json` (T-801, created by Farhad, not Farhad); sent to the Space with every LLM call.
  Template replies in `rag/responses.json` (en, pt, fr, fa, es, de, it, nl).
- **Sessions:** in memory, one per browser tab (`sessionStorage['t801-session']`, random id), never shared, expire
  after 30 min, max 1000; a Render restart forgets them (a follow-up is then treated as a new question).
- Tests: `cd farhad_digital_twin && .venv/bin/python -m unittest discover -s tests`.

## Backend (`farhad_digital_twin/`)

- `api.py` — FastAPI. `POST /turn {message, session_id, lang, top_k, model, trace}` (router + retrieval only when
  needed; returns `route`, `mode`, `answer` for direct replies or `results`, `needs_reply`, `turn_id`, `timing`,
  `context`, `trace`) and `POST /reply {message, mode, ids, session_id, turn_id, top_k, model, temperature}` (the LLM
  half: grounded, contextual or direct). `/ask` runs both in one call (`adaptive: false` = always retrieve, the old
  behaviour). Older endpoints, unchanged: `POST /search` (retrieval only) and `POST /ask` (retrieval + answer).
  Body: `{"query", "top_k": 1, "collection": null|"profile"|"blog", "llm": null|bool, "model": null|"qwen3-1.7b"|"bitnet-2b"}`.
  `/ask` returns `{found, mode: "llm"|"retrieval", model, answer, seconds, sources[]}`; with an LLM it retrieves
  at least 3 chunks for the model but returns only top_k as sources. `/search` with `"trace": true` also returns `trace` (steps `{step, label, ms, detail, items}`) and `ms`. `POST /answer {query, ids, top_k, model}` writes an answer from already-retrieved chunk ids. The old Groq `/chat` endpoint still
  exists but the page no longer uses it. On startup the embedding model is warmed up in a thread.
- `rag/config.py` — all settings, overridable by env vars: `USE_LLM`, `LLM_URL`, `T801_SECRET`,
  `LLM_TIMEOUT` (75 s), `LLM_DEFAULT_MODEL`, `RAG_SEMANTIC`, `RAG_MIN_COSINE` (0.33), `RAG_MIN_COSINE_KEYWORD` (0.25).
- `rag/ingest.py` — builds the index from `public/`:
  - `profile`: `cv.html`, `my-projects.html`, each project card in `my-projects.js` (read with Node).
  - `blog`: every `public/blog/post-N.txt` and every HTML page under `public/blog/<post>/`.
  - Chunks per collection (`config.CHUNKING`): blog 1500 chars / 150 overlap, profile (CV + projects) 500 / 50; stores collection, title, path/url (+ section anchor), chunk_index,
    anchors inside the chunk; one embedding per ~450-char window (`chunk_vectors`, `chunks_vec`).
  - Skips nav/footer/buttons/scripts/MathML, the CV's mobile sidebar copy, etc.; joins short lines with " · ".
- `rag/retrieve.py` — hybrid search; relevance gates (cosine + keyword coverage); questions about Farhad
  ("he/his/Farhad/ele/seu…", no blog words) search `profile` first; links point to the section where the
  question's words appear.
- `rag/embed.py` — `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2` via fastembed (ONNX, CPU),
  cached in `rag/.model_cache/` (gitignored). `python -m rag.embed` pre-downloads it.
  **Memory:** the model needs ~800 MB RAM once loaded (250k-word vocabulary) — more than Render's free 512 MB,
  where loading it crashed the server (502/503, "can't reach the server"). So `RAG_SEMANTIC=auto` (default) loads
  it only on hosts with ≥ 1.5 GB (cgroup limit) or off Render. Otherwise questions are embedded by the Space
  (`POST /embed`, `EMBED_URL`, defaults to `LLM_URL`, 8 s timeout, 60 s back-off on failure), or, with no Space,
  search is keyword-only (a hit must contain more than half of the question's words). `/health` shows
  `"embeddings": "local" | "space" | "off"`. API RSS: ~90 MB keyword/Space mode vs ~800 MB local.
- `rag/answer.py` — `generate()` posts to `LLM_URL + /generate`; `answer()` builds the reply / fallback.
- `rag/site_index.db` — the index, **committed** (Render serves it). ~7 MB.

**The index is rebuilt automatically.** `.github/workflows/rebuild-index.yml` runs on GitHub after every push to
`main` that touches `public/**` (or the indexer): it installs fastembed/sqlite-vec/numpy, caches the model, runs
`python -m rag.ingest` and commits `site_index.db` if it changed ("Rebuild T-801 search index for <sha>"). That commit
makes Render redeploy with the new index. `ingest` stores a SHA-256 fingerprint of all chunks (plus model, chunk sizes
and `INDEX_VERSION`) in `meta`, so unchanged content is skipped in seconds; bump `INDEX_VERSION` when the extraction
changes. Since the bot pushes to `main`, **`git pull --rebase` before pushing**. Locally:
```bash
cd farhad_digital_twin && .venv/bin/python -m rag.ingest      # ~30 s; no-op if unchanged
.venv/bin/python -m rag.ingest --check                         # exit 1 if the index is stale
```

## MCP server (`rag/mcp_server.py`, `POST /mcp`)

- Model Context Protocol, Streamable HTTP transport in its stateless form: each POST is one JSON-RPC message, the reply
  is plain JSON (notifications → 202, `GET`/`DELETE /mcp` → 405). Hand-written (no SDK) to keep Render's memory low;
  checked with the official Python SDK client (mcp 2.3, protocol 2025-11-25). Supports protocol versions 2024-11-05 …
  2025-11-25.
- Tools (read-only, public content only): `search_blog(query, top_k≤5)`, `search_site(query, top_k, collection =
  all|blog|profile)`, `list_blog_posts()`. Search results carry `structuredContent {found, query, results[{title,
  url, collection, text, score}]}` plus a text version; `found: false` means nothing relevant (the relevance gates of
  `retrieve.py` apply), so clients can fall back to the web.
- Live URL: `https://my-website-1pap.onrender.com/mcp` (shown with a Copy button in the `.blog-mcp` box on
  `blog.html`, 7 languages). Free Render sleeps after ~15 min idle: the first call can take ~1 min.
- Client: Farhad Listener (`Programming11/Learning_AI_Agents/agents2/live_transcriber`, `BlogKnowledge.swift`)
  searches the blog first when answering a detected question, then the web.

## LLM answer writer (`farhad_digital_twin/llm_space/`)

- A free Hugging Face Space (Gradio SDK, CPU basic: 2 vCPU, 16 GB). `app.py` runs FastAPI + a small Gradio
  test page on port 7860: `POST /generate {question, chunks, model}`, `GET /health`.
- llama.cpp via `llama-cpp-python==0.3.19` (prebuilt CPU wheels, see `requirements.txt`).
- `POST /embed {texts}` → 384-d vectors with the same fastembed model as the index (for the Render backend).
- Also `POST /chat {question, history, identity, model}` (direct reply, no passages, mode B) and
  `POST /classify {message, history}` → `{raw}` (router stage C). `/generate` accepts `identity`, `history`,
  `previous_answer` and `task: "contextual"`; old requests still work. **Redeploy the Space** to get them; until then
  the backend falls back (no stage C, a fixed message instead of a direct LLM reply).
- Models (both loaded at startup): `qwen3-1.7b` = `unsloth/Qwen3-1.7B-GGUF` Q4_K_M (default, `/no_think`);
  `bitnet-2b` = BitNet b1.58 2B4T, TQ2_0 GGUF `Synapticode/bitnet-b1.58-2B-4T-tq2_0-gguf` (`BITNET_REPO`/`BITNET_FILE`); experimental — weak, so it gets 1 passage of 800 chars, 110 tokens, repeat penalty 1.3 and hard stops.
  **Caveat:** the TQ2_0 conversion `Tractorman/bitnet-b1.58-2B-4T-TQ2_0-GGUF` produced gibberish with
  llama.cpp (both llama-cpp-python 0.3.38 and llama.cpp build 12774) — verify any BitNet file before using it.
- Prompt: answer only from the passages, in the question's language, ≤ ~100 words, no invented facts,
  don't attribute opinions to Farhad on blog topics. Temperature 0.2.
- Speed: ~3–14 s locally with 2 threads; expect ~10–40 s on the free Space. Free Spaces sleep after 48 h idle.
- Optional `T801_SECRET` (Space secret) must match Render's `T801_SECRET` (sent as `X-T801-Secret`).

## Deployment status / checklist

1. Space: `hf auth login` (user's write token), then create `<user>/t801-llm` and upload `llm_space/`
   (snippet in `farhad_digital_twin/README.md` §6). Not done yet as of 2026-12-06.
2. Render env vars: `USE_LLM=true`, `LLM_URL=https://<user>-t801-llm.hf.space`, `T801_SECRET`.
   Render Build Command: `pip install -r requirements.txt` (the embedding model is not loaded on Render).
3. Push the site to `main` (Cloudflare deploys `public/`).

## Local testing

```bash
cd farhad_digital_twin && USE_LLM=true LLM_URL=http://localhost:7860 .venv/bin/python -m uvicorn api:app --port 8799
python farhad_digital_twin/llm_space/app.py          # needs llama-cpp-python + gradio (port 7860)
node scripts/serve-blog.mjs 8090                     # then open http://localhost:8090/ai-twin.html
```
Use `localhost` URLs (not file://): the widget uses root paths and only calls the local API on localhost.

## Rules

- Never commit `farhad_digital_twin/.env`, tokens or secrets; never put the user's email in requests to outside services.
- Answers must come from site content only; keep the "nothing found" path for off-topic questions.
- When adding UI text, add all 7 language attributes.
