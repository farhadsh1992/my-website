# CLAUDE.md

Personal website for Farhad Shadmand (farhadshad.com). Plain static HTML/CSS/JS, no build step.

## Layout

- `public/` — everything that is deployed. Cloudflare Pages serves it as-is (`wrangler.toml`, `pages_build_output_dir = "./public"`); pushing to `main` on GitHub triggers a rebuild.
  - `index.html`, `cv.html`, `my-projects.html`, `blog.html`, `ai-twin.html` — top-level pages sharing `style.css` and `site.js`.
  - `site.js` — dark/light theme toggle and the language switcher (en, pt, nl, de, fr, it, es). Translatable text uses `data-en`, `data-pt`, … attributes on the element; add all seven when adding UI text.
  - `blog/`, `blog.js` — the blog (see below).
  - `my-projects.js` — project cards on the My Projects page.
  - `ai-twin.js` — T-801 chat on the RAG system: calls `/ask` on the Render backend (`https://my-website-1pap.onrender.com`, or `127.0.0.1:8799` locally) with `llm: true` and the chosen model (Qwen3 1.7B / BitNet 2B); the page also explains the RAG pipeline above the chat.
  - `sitemap.xml`, `robots.txt` — update the sitemap when adding a page.
- `farhad_digital_twin/` — Python backend for the AI Twin (`api.py`, `app.py`, `tools.py`, `profile.md`). Secrets live in its `.env` (gitignored, never commit).
  - `farhad_digital_twin/rag/` — T801 site search (hybrid FTS5/BM25 + sqlite-vec embeddings, RRF) behind `POST /search` and `POST /ask`; the index `rag/site_index.db` is committed. **It is rebuilt automatically**: `.github/workflows/rebuild-index.yml` runs `python -m rag.ingest` on GitHub after every push that touches `public/` and commits the index if the content changed (a fingerprint in the index skips unchanged content). Because that bot commit lands on `main`, **run `git pull --rebase` before pushing**. Locally: `cd farhad_digital_twin && .venv/bin/python -m rag.ingest` (`--check` tells whether it is stale). With `USE_LLM=true` + `LLM_URL`, `/ask` also gets a written answer from `farhad_digital_twin/llm_space/` (Qwen3 1.7B or BitNet 2B, llama.cpp, on a free Hugging Face CPU Space; falls back to passages if it fails). Details in `farhad_digital_twin/README.md` §6.
  - `farhad_digital_twin/rag/mcp_server.py` — MCP server (`POST /mcp` on the Render backend, Streamable HTTP, stateless JSON, no SDK): tools `search_blog`, `search_site`, `list_blog_posts`, read-only. Advertised in a box on `blog.html`. Used by the Farhad Listener (live_transcriber) app to answer questions from the blog first.
- `public/t801.js`, `public/t801.css` — T801 chat widget (bottom-right button), loaded on every page with root paths (`/t801.css`, `/t801.js`); add both tags to the `<head>` of any new page. top_k comes from the slider on the AI Twin page (`localStorage['t801-top-k']`, default 1).
- `scripts/build_resume.py`, `scripts/build_resume_docx.py` — generate the résumé PDF/DOCX from `resume_source/`.
- `public/cv2.html` and `public/style-cv2.css` are a local-only test page (gitignored).
- `add_to_blogs/` — local staging area for content to turn into blog posts; not deployed.

## Blog

Full instructions: `public/blog/README.txt`.

**New blog pages and lesson collections must follow `docs/blog-page-style.md`** (local file, not committed). It is the house standard taken from Classical Machine Learning Algorithms, and covers templates, theme/language system, content arc, demos, the publish steps and a checklist. Read it before creating or publishing any blog page.

- Posts are `public/blog/post-N.txt`, numbered upward; `blog.js` fetches `post-1.txt`, `post-2.txt`, … until one is missing and shows them by number, highest first (the order is the file number, not the date; `post-1` is the Python Coding Interview post, dated September 25, 2026, shown last).
- Format: line 1 title, line 2 date, optional line 3 `Link: <url>`, blank line, then paragraphs separated by blank lines.
- Optional cover: `post-N.{jpg,jpeg,png,gif,webp,svg,mp4,webm}`.
- With a `Link:` line the tile opens that page. Long-form posts live as self-contained pages in their own folder, e.g. `public/blog/math-foundations/` (interactive ML math notes, linked from `post-2.txt`; full lessons embedded in topic articles keep scoped CSS/JS in its `lessons/` folder — probability distributions, norms, SVD, expectation/variance, covariance/correlation, chain rule, KL/entropy/cross-entropy (the old entropy article was merged into the KL one; `#entropy-and-cross-entropy` now points at its Part II) — recoloured to the page palette, light only). Such pages keep their own CSS/JS and link back to `../../blog.html`.
- Other long-form post pages: `public/blog/quantization/` (GGUF / K-quants / I-quants guide, linked from `post-3.txt`) and `public/blog/watermark/` (deep learning notes on hiding messages in images, linked from `post-4.txt`; its `qr.js` is a self-written QR encoder, byte mode, versions 1–6, used by the interactive demo in `script.js`), and `public/blog/audio-deep-learning/` (deep learning for audio notes, linked from `post-5.txt`; its `dsp.js` is a self-written 16 kHz DSP toolkit — STFT, Mel filter bank, synthetic signals, spread-spectrum watermark and attacks — used by the in-browser demos; all audio is synthesized, no real recordings), and `public/blog/calculus-and-optimization/` (20-topic ML generalization guide, linked from `post-6.txt`; green palette and header photo kept on purpose; `ui.js/.css` add a Green/Blue theme switch and EN/PT/FA language switch (data-pt/data-fa attributes, Farsi is RTL, choice saved in localStorage); unwritten topics are disabled `topic-off` spans on the index; `sections/NN-*.html` pages, finished lessons load CSS/JS from sibling folders like `Data-Leakage/`; shared `side-menu.js/.css` give the left menu with back-to-top and section/subsection highlighting; source drafts live in `add_to_blogs/Calculus-and-Optimization/`), and `public/blog/classical-machine-learning-algorithms/` (8 classical ML algorithm lessons, linked from `post-7.txt`; same shared files, themes and languages as calculus-and-optimization; source drafts in `add_to_blogs/Classical-Machine-Learning-Algorithms/`), and `public/blog/unsupervised-learning/` (17 unsupervised learning lessons in three groups — clustering, dimensionality reduction, anomaly detection — linked from `post-8.txt`; same shared files, themes and languages; lessons start as outline skeletons in the draft folder only — **copy a lesson to `public/` only when Farhad explicitly says to publish it** (the published folder has no `sections/` until then); source drafts in `add_to_blogs/Unsupervised-Learning/`), and `public/blog/python-coding-interview/` ("Python Coding Interview: Questions with Answers", 70 questions in three parts, linked from `post-1.txt`; same shared files, themes and languages; `index.html` is the overview with two part cards, `sections/01-core-patterns.html` holds Q1–25 (from `add_to_blogs/python-interview-pack/`, test files in `python/`) and `sections/02-interview-loops.html` holds Q26–45 (from `add_to_blogs/Python-Interview-20-QA/questions.js`, renumbered +25, iteration stepper) and `sections/03-fewer-loops.html` holds Q46–70 (from `add_to_blogs/Python-Fewer-Loops-25/`, renumbered +45: loop-heavy code to refactor, loop counts and measured timings exported from its `loops.js`/`benchmarks.js`); each question is its own card (`section.level3.pq-q`), answers are closed `<details class="pq-answer">`, code is pre-highlighted with a Copy button; page CSS/JS in `Interview/pq.css|js`; draft copy in `add_to_blogs/Python-Coding-Interview/`, rebuilt with `_build/pq_build.py` (see its README)).
- Post pages share a look: dark navy header band (`#101b28`, bottom border `#709ed7`), blue accents, "← Back to blog" link, and a circular author photo (`assets/author.png`, a 400px copy of `public/assets/images/profile.png`) on the right of the header.

## AI Twin and T-801 RAG assistant

Full notes in **`claude-ai.md`** (read it before touching `ai-twin.*`, `t801.*` or `farhad_digital_twin/rag|llm_space`).
In short: T-801 answers from the site's own content (hybrid RAG: FTS5/BM25 + sqlite-vec embeddings, RRF) and a
small open LLM (Qwen3 1.7B or BitNet 2B) on a free Hugging Face CPU Space writes the answer. Rebuild the index
after changing the CV, projects or blog — done automatically on GitHub after each push (see above); locally:
`cd farhad_digital_twin && .venv/bin/python -m rag.ingest`.

## Local preview

```
node scripts/serve-blog.mjs 8080    # zero-dependency Node server for public/, supports clean URLs like /blog
```
(or `cd public && python3 -m http.server 8000`)
