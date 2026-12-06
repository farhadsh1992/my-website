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
# Chunking (characters), per collection. The blog keeps long passages; the CV and projects
# (profile) use short ones so each passage is about one role, skill block or project.
CHUNK_SIZE = 1500            # blog
CHUNK_OVERLAP = 150
PROFILE_CHUNK_SIZE = 500     # profile: cv.html, my-projects.html + my-projects.js
PROFILE_CHUNK_OVERLAP = 50
CHUNKING = {"blog": (CHUNK_SIZE, CHUNK_OVERLAP), "profile": (PROFILE_CHUNK_SIZE, PROFILE_CHUNK_OVERLAP)}

# Small multilingual embedding model (English, Portuguese, Farsi, ...), run locally via fastembed/ONNX.
EMBED_MODEL = os.getenv("RAG_EMBED_MODEL", "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2")
EMBED_DIM = 384


def _memory_limit_mb():
    """The container's memory limit (Linux cgroups), or None when there is none / it is unknown."""
    for path in ("/sys/fs/cgroup/memory.max", "/sys/fs/cgroup/memory/memory.limit_in_bytes"):
        try:
            value = open(path).read().strip()
        except OSError:
            continue
        if value.isdigit() and int(value) < 1 << 50:
            return int(value) / 1048576
        return None
    return None


# The model needs ~800 MB of RAM once loaded (its 250k-word vocabulary), more than Render's free
# 512 MB instance. RAG_SEMANTIC: "true" = always load it here, "false" = never, "auto" (default) =
# only when the host has room (>= 1.5 GB, or no known limit and not on Render).
_semantic = os.getenv("RAG_SEMANTIC", "auto").lower()
_limit = _memory_limit_mb()
if _semantic in ("1", "true", "yes"):
    LOCAL_EMBED = True
elif _semantic in ("0", "false", "no"):
    LOCAL_EMBED = False
else:
    LOCAL_EMBED = _limit >= 1500 if _limit is not None else not os.getenv("RENDER")
# Without the local model, questions can be embedded by the Hugging Face Space (POST /embed,
# same model, 16 GB RAM). Defaults to LLM_URL; set EMBED_URL="" with RAG_SEMANTIC=false to turn off.
EMBED_URL = os.getenv("EMBED_URL", os.getenv("LLM_URL", "")).rstrip("/")
EMBED_TIMEOUT = float(os.getenv("EMBED_TIMEOUT", "8"))   # seconds; a sleeping Space falls back to keywords
REMOTE_EMBED = not LOCAL_EMBED and bool(EMBED_URL)
SEMANTIC = LOCAL_EMBED or REMOTE_EMBED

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
LLM_URL = os.getenv("LLM_URL", "").rstrip("/")      # e.g. https://<user>-t801-llm.hf.space
LLM_SECRET = os.getenv("T801_SECRET", "")            # must match the Space's T801_SECRET
LLM_TIMEOUT = float(os.getenv("LLM_TIMEOUT", "75"))  # seconds (free CPU: ~10-40 s per answer)
LLM_CONTEXT_CHUNKS = 3                               # passages given to the LLM (at least top_k)
LLM_MODELS = ("qwen3-1.7b", "bitnet-2b")             # models served by llm_space/app.py
LLM_DEFAULT_MODEL = os.getenv("LLM_DEFAULT_MODEL", "qwen3-1.7b")
# Sampling temperature for written answers; the AI Twin page has a slider (0 to LLM_MAX_TEMPERATURE).
LLM_DEFAULT_TEMPERATURE = float(os.getenv("LLM_DEFAULT_TEMPERATURE", "0.2"))
LLM_MAX_TEMPERATURE = 1.5
