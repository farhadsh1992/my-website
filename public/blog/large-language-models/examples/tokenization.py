"""Toy BPE training; real tokenizers handle bytes and boundaries."""
from collections import Counter

corpus = [list(word) for word in ("low", "low", "lower", "new")]
merges = []
for _ in range(2):
    counts = Counter(pair for word in corpus for pair in zip(word, word[1:]))
    if not counts:
        break
    pair = max(counts, key=counts.get)
    merges.append(pair)
    for word in corpus:
        i = 0
        while i + 1 < len(word):
            if tuple(word[i:i + 2]) == pair:
                word[i:i + 2] = ["".join(pair)]
            i += 1
assert corpus[0] == ["low"]
print(merges, corpus)
