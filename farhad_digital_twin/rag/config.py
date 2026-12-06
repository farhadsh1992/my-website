"""Settings for T801's site search (RAG). Every value can be overridden with an
environment variable of the same name (e.g. in farhad_digital_twin/.env)."""

import os
from pathlib import Path

RAG_DIR = Path(__file__).resolve().parent
SITE_DIR = Path(os.getenv("RAG_SITE_DIR", RAG_DIR.parent.parent / "public"))
DB_PATH = Path(os.getenv("RAG_DB_PATH", RAG_DIR / "site_index.db"))
MODEL_CACHE = Path(os.getenv("RAG_MODEL_CACHE", RAG_DIR / ".model_cache"))
SITE_URL = os.getenv("RAG_SITE_URL", "https://farhadshad.com")

# Chunking (characters).
CHUNK_SIZE = 1500
CHUNK_OVERLAP = 150

# Small multilingual embedding model (English, Portuguese, Farsi, ...), run locally via fastembed/ONNX.
EMBED_MODEL = os.getenv("RAG_EMBED_MODEL", "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")
EMBED_DIM = 384
# Set RAG_SEMANTIC=false to use keyword search only (e.g. on a host with very little memory).
SEMANTIC = os.getenv("RAG_SEMANTIC", "true").lower() not in ("0", "false", "no")

COLLECTIONS = ("profile", "blog")
DEFAULT_TOP_K = 1
MAX_TOP_K = 10
CANDIDATES = 20          # results taken from each search before fusion
RRF_K = 60               # Reciprocal Rank Fusion constant
# Relevance gate (cosine similarity between question and chunk):
#   any hit with >= MIN_COSINE counts; a keyword hit that contains more than half of the
#   question's words needs only >= MIN_COSINE_KEYWORD.
# Without embeddings (RAG_SEMANTIC=false) every keyword hit counts.
MIN_COSINE = float(os.getenv("RAG_MIN_COSINE", "0.33"))
MIN_COSINE_KEYWORD = float(os.getenv("RAG_MIN_COSINE_KEYWORD", "0.25"))

# ---------------------------------------------------------------------------
# LLM step. With USE_LLM=false T801 answers with the retrieved chunks only. With
# USE_LLM=true, rag/answer.py:generate() sends the question and chunks to the answer
# writer on Hugging Face (farhad_digital_twin/llm_space, Qwen3 1.7B on a free CPU Space)
# and the reply shows the written answer above its sources. If the Space fails or is
# too slow, T801 falls back to the chunks.
# ---------------------------------------------------------------------------
USE_LLM = os.getenv("USE_LLM", "false").lower() in ("1", "true", "yes")
LLM_URL = os.getenv("LLM_URL", "")                   # e.g. https://<user>-t801-llm.hf.space
LLM_SECRET = os.getenv("T801_SECRET", "")            # must match the Space's T801_SECRET
LLM_TIMEOUT = float(os.getenv("LLM_TIMEOUT", "75"))  # seconds (free CPU: ~10-40 s per answer)
LLM_CONTEXT_CHUNKS = 3                               # passages given to the LLM (at least top_k)
LLM_MODELS = ("qwen3-1.7b", "bitnet-2b")             # models served by llm_space/app.py
LLM_DEFAULT_MODEL = os.getenv("LLM_DEFAULT_MODEL", "qwen3-1.7b")
