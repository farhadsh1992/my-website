---
title: T801 answer writer
emoji: 🤖
colorFrom: gray
colorTo: red
sdk: gradio
sdk_version: 6.33.0
python_version: "3.12"
app_file: app.py
pinned: false
license: apache-2.0
short_description: Writes T801's answers for farhadshad.com from site passages
---

# T801 answer writer

Writes the answers of T801, the chat assistant on farhadshad.com. The website backend finds the
relevant passages of the site (hybrid RAG) and sends them here; a small open model turns them into
a short answer in the visitor's language. Two models are served with llama.cpp on CPU:
`qwen3-1.7b` (Qwen3 1.7B, 4-bit, default) and `bitnet-2b` (Microsoft BitNet b1.58 2B4T).

- `POST /generate` with `{"question": "...", "chunks": [{"title": "...", "text": "..."}], "model": "qwen3-1.7b"}`
  returns `{"answer": "...", "seconds": ..., "model": "..."}`
  (optional: `identity`, `history`, `previous_answer`, `task: "contextual"` to rework the previous answer)
- `POST /chat` with `{"question": "...", "history": [...], "identity": {...}}`: a direct reply without passages
- `POST /classify` with `{"message": "...", "history": "..."}` returns `{"raw": "{...}"}`: intent JSON for the
  website's router (Qwen3, thinking off, constrained by a JSON-schema grammar)
- `GET /health` shows whether the model is loaded
- `/` is a small test page

Settings (Space → Settings → Variables and secrets): `T801_SECRET` (optional; requests must then
send it in the `X-T801-Secret` header), `QWEN_REPO`/`QWEN_FILE`, `BITNET_REPO`/`BITNET_FILE`.
