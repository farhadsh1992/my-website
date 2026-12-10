"""Temperature, top-k and nucleus sampling in that order. Requires NumPy."""
import numpy as np

def probabilities(logits, temperature=1., top_k=0, top_p=1.):
    if temperature <= 0 or not 0 < top_p <= 1 or top_k < 0:
        raise ValueError("invalid sampling parameters")
    logits = np.asarray(logits, dtype=float)
    order = np.argsort(-logits, kind="stable")
    if top_k:
        order = order[:top_k]
    scaled = (logits[order] - logits[order[0]]) / temperature
    p = np.exp(scaled)
    p /= p.sum()
    cutoff = min(len(p), np.searchsorted(np.cumsum(p), top_p) + 1)
    result = np.zeros_like(logits)
    result[order[:cutoff]] = p[:cutoff] / p[:cutoff].sum()
    return result

p = probabilities([2., 1., 0.], .8, 3, .9)
assert np.isclose(p.sum(), 1.)
print(p, np.random.default_rng(42).choice(len(p), p=p))
