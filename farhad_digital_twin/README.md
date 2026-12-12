---
title: Farhad Digital Twin
emoji: 🤖
colorFrom: gray
colorTo: red
sdk: gradio
sdk_version: 6.20.0
app_file: app.py
pinned: false
---

# Farhad's Digital Twin

An AI chatbot that answers visitor questions about Farhad (career, research, background) using
an open-source LLM (Llama 3.3 via Groq), never says anything negative about him, and logs every
question + answer to a Google Sheet named `ai-agents`.

Meant to be embedded on/linked from farhadshad.com, LinkedIn, and the ISR profile page.

## 1. Fill in your profile

Edit [`profile.md`](profile.md) with your bio, LinkedIn content, ISR page content, website
content, and skills. This file is the *only* thing the AI knows about you — anything missing
here, it won't be able to answer.

## 2. Get a free Groq API key

1. Sign up at https://console.groq.com
2. Create an API key
3. Add it to your root `.env` file (or a local `.env` in this folder):

```
GROQ_API_KEY=gsk_...
```

## 3. Wire up the Google Sheet logging

1. Create (or open) a Google Sheet named `ai-agents`.
2. In the Sheet, go to **Extensions > Apps Script**.
3. Delete the placeholder code and paste in the contents of [`apps_script.gs`](apps_script.gs).
4. Click **Deploy > New deployment**, choose type **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Click **Deploy**, authorize it (you'll see a Google warning since it's your own unverified
   script — click through "Advanced > Go to project (unsafe)", this is safe since you wrote it).
6. Copy the Web App URL (ends in `/exec`) and add it to your `.env`:

```
SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/XXXXXXXX/exec
```

The script auto-creates two tabs the first time it's called: `QA` (timestamp, question, answer)
and `Contacts` (timestamp, name, email, notes — filled when a visitor leaves their email).

If `SHEETS_WEBHOOK_URL` isn't set, the app just prints what it would have logged, so you can
run it before finishing the Sheet setup.

## 4. Run it

```bash
cd 1_foundations/community_contributions/farhad_digital_twin
uv run app.py
```

This launches a local Gradio chat UI.

## 5. Deploy publicly

Two different deployments exist for two different purposes:

**A standalone chat page (Hugging Face Space, free, Gradio UI)** - good for linking directly
from LinkedIn/ISR, or just trying it out in a browser:

1. Create a new Space at https://huggingface.co/new-space - pick **Gradio** as the SDK, any name
   (e.g. `farhad-digital-twin`). Docker Spaces require a paid plan on Hugging Face, but Gradio
   Spaces are free, and `app.py` is already a standard Gradio app - no changes needed. Note that
   the free tier now runs on **ZeroGPU** hardware, so `app.py`'s `chat()` function needs the
   `@spaces.GPU()` decorator (already added) even though no GPU is actually used.
2. In the Space's **Settings > Variables and secrets**, add a secret named `GROQ_API_KEY` with
   your Groq key (and `SHEETS_WEBHOOK_URL` too, if you've set that up).
3. Push this folder's contents to the Space's git remote (same as pushing to GitHub, just a
   different remote URL - the Space page shows the exact `git remote add` / `git push` commands).

In testing, ZeroGPU's free tier queued/rejected anonymous API calls from outside sites (as
opposed to visitors using the Space's own page directly), so it isn't used as the website's
backend - see below instead.

**The actual farhadshad.com chat widget (Render, free, plain FastAPI)** - `api.py` is a thin
HTTP wrapper around the same chat logic, with no Gradio/GPU dependency at all:

1. On [render.com](https://render.com), create a **Web Service** connected to this GitHub repo,
   with **Root Directory** set to `farhad_digital_twin`.
2. **Build Command**: `pip install -r requirements.txt` · **Start Command**:
   `uvicorn api:app --host 0.0.0.0 --port $PORT` · **Instance Type**: Free.
3. Add `GROQ_API_KEY` under **Environment Variables**.
4. `../public/ai-twin.js` already points `API_URL` at the resulting `.onrender.com` URL for any
   visitor not on localhost. Render's free tier sleeps after 15 minutes of inactivity, so the
   first message after a quiet period can take up to a minute to respond.

## 6. T801 site search (chat widget on every page)

The round T801 button in the bottom-right corner of every page of farhadshad.com
(`../public/t801.js` + `t801.css`) answers questions by searching the site itself. Today it
replies with the best matching passages (text, page title, link); no LLM is involved yet.

```
public/*.html, blog/  --rag/ingest.py-->  rag/site_index.db  --rag/retrieve.py-->  rag/answer.py  -->  POST /ask
```

- **Collections**: `profile` (CV page, Projects page and each project card from `my-projects.js`)
  and `blog` (every `blog/post-N.txt` and every long-form post page under `public/blog/<post>/`).
- **Chunks**: blog 1500 characters with 150 overlap; profile (CV and projects) 500 characters with 50 overlap. Each chunk stores its collection,
  page title, source URL (with the section anchor) and chunk index.
- **Hybrid retrieval**: keyword search with SQLite FTS5 (BM25) + semantic search with
  `paraphrase-multilingual-MiniLM-L12-v2` embeddings (local ONNX model via fastembed; English,
  Portuguese, Farsi and more) stored in SQLite with sqlite-vec. Each chunk is embedded as several
  ~450-character windows. The two result lists are merged with Reciprocal Rank Fusion, and weak
  matches are dropped so off-topic questions get a polite "nothing found". Questions about Farhad
  ("his email", "where did he work") look in `profile` first.
- **top_k**: default 1, set with the slider on the AI Twin page (saved in the browser's
  localStorage as `t801-top-k`).

### Endpoints (in `api.py`)

| Endpoint | Body | Returns |
| --- | --- | --- |
| `POST /turn` | `{"message": "...", "session_id": "...", "lang": "en", "top_k": 1, "model": "qwen3-1.7b", "trace": false}` | `{"route", "mode", "answer" (direct replies), "results", "needs_reply", "turn_id", "timing", "context"}` — intent router, retrieval only when needed |
| `POST /reply` | `{"message", "mode", "ids", "session_id", "turn_id", "top_k", "model", "temperature"}` | `{"found", "mode", "answer", "sources"}` — the LLM half (grounded, contextual or direct) |
| `POST /search` | `{"query": "...", "top_k": 1, "collection": null}` | `{"results": [chunk, ...]}` (retrieval only) |
| `POST /ask` | same (+ `session_id`, `lang`, `adaptive`) | `{"found", "mode", "answer", "sources": [chunk, ...], "route"}` — `/turn` + `/reply` in one call; `"adaptive": false` always retrieves |

**Intent-Aware Adaptive Hybrid RAG.** `/turn` first runs the intent router (`rag/router.py`: rules → semantic
similarity to `rag/intents.json` → optional LLM classifier on the Space), so greetings, identity and capability
questions are answered from `rag/responses.json` without touching the index, and follow-ups use the visitor's
session (`rag/conversation.py`). Identity: `rag/agent_identity.json`; policy and thresholds: `rag/t801_policy.json`
(env `T801_<KEY>` overrides). After editing the examples: `.venv/bin/python -m rag.router_eval --write`
(calibration on `rag/intent_validation.json`). Tests: `.venv/bin/python -m unittest discover -s tests`.
Details in `../claude-ai.md`.

`collection` can be `"profile"`, `"blog"` or `null` (both). Each chunk has `title`, `text`, `path`,
`url`, `collection`, `chunk_index`, `score`, `cosine` and the keyword/semantic ranks.

### Rebuild the index (after changing the CV, projects or blog)

```bash
cd farhad_digital_twin
.venv/bin/pip install -r requirements.txt     # once (or: uv pip install -r requirements.txt)
.venv/bin/python -m rag.ingest                # ~30 s; writes rag/site_index.db
.venv/bin/python -m rag.ingest --no-embed     # keyword-only index, no model needed
```

The script reads `../public` (Node.js is needed to read the project cards), writes to a temporary
file and swaps it in, so it is safe to re-run at any time. Commit `rag/site_index.db`: the Render
service serves the committed index. Run the API locally with
`.venv/bin/python -m uvicorn api:app --port 8799`; on localhost the widget calls it automatically.

**Render (free, 512 MB)**: the embedding model needs ~800 MB of RAM once loaded, so it is **not** loaded
there (`RAG_SEMANTIC=auto`, the default, loads it only with ≥ 1.5 GB or off Render). Instead the question is
embedded by the Hugging Face Space (`POST /embed`, same model; `EMBED_URL`, which defaults to `LLM_URL`).
Until the Space is set up, or while it is asleep, search runs keyword-only. The Build Command stays
`pip install -r requirements.txt` (no `python -m rag.embed` needed). `/health` reports `"embeddings"`.

Settings live in `rag/config.py` (each can be overridden with an environment variable):
`RAG_MIN_COSINE` / `RAG_MIN_COSINE_KEYWORD` (how strict "relevant" is), `RAG_EMBED_MODEL`,
`RAG_SEMANTIC` (`auto` / `true` / `false`), `EMBED_URL`, `USE_LLM`.

### Written answers with a free LLM (Hugging Face Space)

Retrieval (`rag/retrieve.py`, `/search`) and answer generation (`rag/answer.py`, `/ask`) are
separate. With `USE_LLM=true`, `/ask` retrieves at least 3 passages, sends them with the question
to the **answer writer** in [`llm_space/`](llm_space/) and returns its answer (`mode: "llm"`) plus
the top_k passages as sources. The widget shows the answer with the sources underneath. If the
Space is asleep, down or slower than `LLM_TIMEOUT` (75 s), T801 shows the passages alone.

The answer writer is a free Hugging Face Space (Gradio SDK, **CPU basic**: 2 vCPU, 16 GB RAM)
serving two models with llama.cpp: **Qwen3 1.7B** (`qwen3-1.7b`, 4-bit GGUF, default) and
**BitNet b1.58 2B** (`bitnet-2b`, Microsoft's ternary-weight model). `/ask` accepts
`"model": "qwen3-1.7b" | "bitnet-2b"` and `"llm": true|false` (overrides `USE_LLM` for that
request). The AI Twin page (`public/ai-twin.html`) always asks for a written answer and has a
model picker; the choice is saved in localStorage (`t801-model`) and the T801 button on the other
pages sends it too. An answer takes
roughly 10-40 s on the free CPU. Free Spaces sleep after 48 hours without visits; the first
question after that waits for the Space to start (T801 shows the passages if it takes too long).

> **Status (December 2026):** Hugging Face now requires PRO for Gradio Spaces on CPU basic, and free
> accounts get ZeroGPU only. The app is deployed on the existing Space **`farhadsh1992/website`**
> (`https://farhadsh1992-website.hf.space`, ZeroGPU). `app.py` handles ZeroGPU: Gradio SSR is off
> (its Node server took port 7860), there is a placeholder `@spaces.GPU` function, and llama.cpp
> threads follow the real CPU limit. ZeroGPU gives the CPU the lowest priority (`cpu.weight` 1), so
> `/embed` is fast (~0.4 s) but `/generate` takes ~100 s. Use it via `EMBED_URL` (with
> `T801_SECRET`), not `LLM_URL`, until the Space runs on CPU basic (PRO).

**Set up the Space (once)**

1. `hf auth login` (a Hugging Face account and a write token from https://huggingface.co/settings/tokens).
2. Create the Space and upload `llm_space/`:
   ```bash
   cd farhad_digital_twin
   .venv/bin/python - <<'PY'
   from huggingface_hub import HfApi
   api = HfApi(); user = api.whoami()["name"]; repo = f"{user}/t801-llm"
   api.create_repo(repo, repo_type="space", space_sdk="gradio", exist_ok=True)
   api.upload_folder(folder_path="llm_space", repo_id=repo, repo_type="space")
   print(f"https://{user}-t801-llm.hf.space")
   PY
   ```
3. Optional but recommended: in the Space's **Settings → Variables and secrets**, add a secret
   `T801_SECRET` with any long random string, so only your backend can use it.
4. On Render (the `api.py` service) add the environment variables `USE_LLM=true`,
   `LLM_URL=https://<user>-t801-llm.hf.space` and, if set in step 3, the same `T801_SECRET`.

To try another model, set `MODEL_REPO` / `MODEL_FILE` in the Space settings (any chat GGUF that
llama.cpp supports, e.g. `Qwen/Qwen2.5-1.5B-Instruct-GGUF` / `qwen2.5-1.5b-instruct-q4_k_m.gguf`).
Run it locally with `pip install -r llm_space/requirements.txt gradio` and `python llm_space/app.py`
(port 7860), then start the API with `USE_LLM=true LLM_URL=http://localhost:7860`.

## Notes

- Every single question and answer is logged automatically in code (see `log_qa` in
  [`tools.py`](tools.py)), not left up to the model to decide, so nothing is missed.
- The system prompt in [`context.py`](context.py) instructs the model to never say anything
  negative about you and to stay on professional topics.
- Swap `MODEL_NAME` in [`app.py`](app.py) for any other Groq-hosted open model
  (see https://console.groq.com/docs/models) if you want a different Llama size or a different
  open-weight model entirely.
