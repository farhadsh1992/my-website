"""Causal attention from scratch. Requires NumPy."""
import numpy as np

x = np.array([[1., 0.], [0., 1.], [1., 1.]])
wq = np.eye(2)
wk = np.array([[1., 0.], [0., .5]])
wv = np.array([[2., 0.], [0., 3.]])
q, k, v = x @ wq, x @ wk, x @ wv
scores = q @ k.T / np.sqrt(k.shape[-1])
future = np.triu(np.ones_like(scores, dtype=bool), k=1)
scores = np.where(future, -np.inf, scores)
exp = np.exp(scores - scores.max(axis=-1, keepdims=True))
weights = exp / exp.sum(axis=-1, keepdims=True)
assert np.allclose(weights.sum(axis=-1), 1)
assert weights[0, 1] == 0
print(np.round(weights, 3))
print(np.round(weights @ v, 3))
