"""Build a searchable document index."""

import unittest


import re


def search_documents(documents, query):
    lengths, postings = {}, {}
    for document_id, text in documents.items():
        words = re.findall(r"\w+", text.casefold())
        lengths[document_id] = len(words)
        counts = {}
        for word in words:
            counts[word] = counts.get(word, 0) + 1
        for word, count in counts.items():
            postings.setdefault(word, {})[document_id] = count
    terms = {}
    for word in re.findall(r"\w+", query.casefold()):
        terms[word] = postings.get(word, {})
    missing = []
    for word, posting in terms.items():
        if not posting:
            missing.append(word)
    ordered = sorted(terms, key=lambda word: len(terms[word]))
    candidates = set(terms[ordered[0]]) if ordered else set()
    for word in ordered[1:]:
        candidates.intersection_update(terms[word])
    scores = {}
    for document_id in candidates:
        score = 0
        for word in ordered:
            score += terms[word][document_id]
        scores[document_id] = score
    hits = []
    for document_id in sorted(scores, key=lambda doc: (-scores[doc], doc)):
        hits.append((document_id, scores[document_id]))
    return dict(lengths=lengths, postings=postings, hits=hits, missing=missing)


class QuestionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertTrue(search_documents({"b": "red red BLUE", "a": "blue red red", "c": "red"}, "Red blue red")["hits"] == [("a", 3), ("b", 3)])

    def test_case_2(self):
        self.assertTrue(search_documents({"a": "red"}, "red green")["missing"] == ["green"])


if __name__ == "__main__":
    unittest.main()
