"""One attention-layer, greedy autoregressive decoder. Requires NumPy."""
import numpy as np

rng = np.random.default_rng(7)
embedding = rng.normal(size=(8, 4))
wq, wk, wv = rng.normal(size=(3, 4, 4))
output = rng.normal(size=(4, 8))

def forward(ids, cache=None):
    x = embedding[ids]
    q, new_k, new_v = x @ wq, x @ wk, x @ wv
    offset = 0 if cache is None else len(cache[0])
    keys = new_k if cache is None else np.concatenate((cache[0], new_k))
    values = new_v if cache is None else np.concatenate((cache[1], new_v))
    scores = q @ keys.T / np.sqrt(q.shape[-1])
    allowed = np.arange(len(keys))[None, :] <= offset + np.arange(len(q))[:, None]
    scores = np.where(allowed, scores, -np.inf)
    weights = np.exp(scores - scores.max(axis=-1, keepdims=True))
    weights /= weights.sum(axis=-1, keepdims=True)
    return (x + weights @ values) @ output, (keys, values)

history = [1, 3, 6]
logits, cache = forward(history)
for _ in range(5):
    full_logits, _ = forward(history)
    assert np.allclose(full_logits[-1], logits[-1])
    next_id = int(np.argmax(logits[-1]))
    history.append(next_id)
    logits, cache = forward([next_id], cache)
print("Generated token IDs:", history[3:])
# NumPy concatenate copies arrays. Production caches preallocate or page storage.
