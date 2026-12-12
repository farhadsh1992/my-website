"""Text embeddings with a small local multilingual model (fastembed, ONNX on CPU).

The model's input is short (128 word pieces), so each chunk is stored as several
vectors, one per ~450-character window; a chunk's similarity to a question is its
best window's. Vectors are unit length, so cosine similarity = dot product."""

from functools import lru_cache

import numpy as np

from . import config

WINDOW = 450
STEP = 400


@lru_cache(maxsize=1)
def _model():
    from fastembed import TextEmbedding  # imported lazily: only needed when semantic search is on

    config.MODEL_CACHE.mkdir(parents=True, exist_ok=True)
    return TextEmbedding(config.EMBED_MODEL, cache_dir=str(config.MODEL_CACHE))


def _normalize(v: np.ndarray) -> np.ndarray:
    norm = np.linalg.norm(v, axis=-1, keepdims=True)
    return (v / np.maximum(norm, 1e-12)).astype(np.float32)


def _windows(text: str) -> list[str]:
    if len(text) <= WINDOW:
        return [text]
    out, start = [], 0
    while start < len(text):
        out.append(text[start:start + WINDOW])
        if start + WINDOW >= len(text):
            break
        start += STEP
    return out


def _remote(texts: list[str]) -> np.ndarray:
    """Embed on the Hugging Face Space (llm_space/app.py, POST /embed), same model as the index."""
    import requests

    headers = {"X-T801-Secret": config.LLM_SECRET} if config.LLM_SECRET else {}
    res = requests.post(config.EMBED_URL + "/embed", json={"texts": texts}, headers=headers,
                        timeout=config.EMBED_TIMEOUT)
    res.raise_for_status()
    vectors = np.array(res.json()["vectors"], dtype=np.float32)
    if vectors.shape != (len(texts), config.EMBED_DIM):
        raise ValueError(f"unexpected embedding shape {vectors.shape}")
    return vectors


def embed_query(text: str) -> np.ndarray:
    if config.REMOTE_EMBED:
        return _normalize(_remote([text])[0])
    return _normalize(next(iter(_model().embed([text]))))


def embed_texts(texts: list[str]) -> np.ndarray:
    """One unit vector per (short) text: here when the model runs locally, else on the Space in batches
    of 16 (its /embed limit). Used for the intent router's example sentences."""
    if config.REMOTE_EMBED:
        return _normalize(np.concatenate([_remote(texts[i:i + 16]) for i in range(0, len(texts), 16)]))
    return _normalize(np.array(list(_model().embed(texts, batch_size=64)), dtype=np.float32))


def embed_windows(texts: list[str], batch_size: int = 64):
    """Embed every ~450-character window of every text. Returns (vectors, owner index per vector)."""
    pieces, owner = [], []
    for i, text in enumerate(texts):
        for w in _windows(text):
            pieces.append(w)
            owner.append(i)
    vectors = np.array(list(_model().embed(pieces, batch_size=batch_size)), dtype=np.float32)
    return _normalize(vectors), owner


if __name__ == "__main__":
    # Download the model ahead of time (e.g. in the Render build step):  python -m rag.embed
    _model()
    print(f"{config.EMBED_MODEL} ready in {config.MODEL_CACHE}")
