"""One-hot multiplication, embedding gather, cosine and 2D RoPE. Requires NumPy."""
import numpy as np

E = np.array([[.2, -.1], [.8, .4], [-.3, .7], [.1, -.6]])
ids = np.array([1, 3, 1])
assert np.allclose(np.eye(len(E))[ids] @ E, E[ids])
print(E[ids])

query = np.array([1., 1.])
scores = E @ query / (np.linalg.norm(E, axis=1) * np.linalg.norm(query))
print(np.round(scores, 3))

def rotate(vector, angle):
    c, s = np.cos(angle), np.sin(angle)
    return np.array([[c, -s], [s, c]]) @ vector

q, k = np.array([1., 0.]), np.array([1., 0.])
assert np.isclose(rotate(q, .3) @ rotate(k, .6), q @ rotate(k, .3))
