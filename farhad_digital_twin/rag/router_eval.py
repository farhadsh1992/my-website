"""Calibrate and evaluate T-801's intent router on held-out examples (rag/intent_validation.json).

    .venv/bin/python -m rag.router_eval            # report + recommended thresholds
    .venv/bin/python -m rag.router_eval --write    # also store them in rag/t801_policy.json

What it does:
1. Grid-searches semantic_min_similarity x semantic_min_margin for the full router (rules + semantic
   + fallback, no LLM stage). Score = correct routes - 3 x "missed retrieval" (a website question
   answered without searching, the costly mistake) - 1 x unnecessary retrieval. Because the
   validation set is small, it then takes the *strictest* thresholds whose score is within
   TOLERANCE of the best: a stricter semantic stage sends more doubtful messages to retrieval,
   where the evidence gate still answers "not found", instead of risking a missed retrieval.
2. Reports accuracy per intent and per language with the chosen thresholds, and how often the
   retrieval decision is right.
3. Checks the embedding model on its own (nearest-example intent, no rules, no thresholds) per
   language, to see whether paraphrase-multilingual-MiniLM-L12-v2 separates intents in English,
   Portuguese, Persian and French well enough. Retrieval keeps using the same model; changing it
   would mean re-embedding site_index.db.
The similarity scores are cosines, not calibrated probabilities.
"""

import json
import sys
from collections import defaultdict

import numpy as np

from . import config, router
from .conversation import Session, Turn

ITEMS = router._load("intent_validation.json")["items"]
TOLERANCE = 0.07          # share of the validation set the chosen thresholds may lose to the best score


def _history() -> Session:
    s = Session(max_turns=6)
    s.turns.append(Turn(id=1, user="What is Farhad's PhD research about?", intent="WEBSITE_QUERY",
                        mode="grounded_rag", language="en", query="What is Farhad's PhD research about?",
                        source_ids=[1, 2], answer="Farhad's PhD research is about deep learning for steganography."))
    s.next_id = 2
    return s


def _expected_retrieval(item: dict) -> bool:
    if "retrieval" in item:
        return item["retrieval"]
    return item["intent"] == "WEBSITE_QUERY"


def main(write: bool = False) -> None:
    from .embed import embed_query
    cache: dict[str, np.ndarray] = {}

    def embed(text: str):
        if text not in cache:
            cache[text] = embed_query(text)
        return cache[text]

    def run(sim: float, margin: float):
        router.POLICY["semantic_min_similarity"], router.POLICY["semantic_min_margin"] = sim, margin
        out = []
        for item in ITEMS:
            r = router.route(item["text"], history=_history() if item.get("history") else None,
                             embed_fn=embed, llm_fn=None)
            out.append((item, r))
        return out

    def score(results):
        correct = missed = extra = 0
        for item, r in results:
            correct += r.intent == item["intent"]
            exp = _expected_retrieval(item)
            missed += exp and not r.requires_retrieval
            extra += r.requires_retrieval and not exp
        return correct - 3 * missed - extra, correct, missed, extra

    original = dict(router.POLICY)
    grid = []
    for sim in np.arange(0.30, 0.92, 0.02):
        for margin in np.arange(0.0, 0.16, 0.01):
            sim_r, margin_r = round(float(sim), 2), round(float(margin), 2)
            s = score(run(sim_r, margin_r))
            grid.append((sim_r, margin_r, s))
            if "--grid" in sys.argv and abs(margin_r - 0.04) < 1e-9:
                print(f"  sim {sim_r:.2f} margin 0.04 -> score {s[0]} (correct {s[1]}, missed {s[2]}, extra {s[3]})")
    best_score = max(g[2][0] for g in grid)
    ok = [g for g in grid if g[2][0] >= best_score - TOLERANCE * len(ITEMS) and g[2][2] == 0] or \
        [g for g in grid if g[2][0] == best_score]
    sim, margin, (total, correct, missed, extra) = max(ok, key=lambda g: (g[0], g[1]))
    print(f"Calibrated on {len(ITEMS)} validation messages (best score {best_score}, tolerance {TOLERANCE:.0%}): "
          f"semantic_min_similarity={sim}  semantic_min_margin={margin}")
    print(f"  correct intent {correct}/{len(ITEMS)} ({correct / len(ITEMS):.0%}) · missed retrieval {missed} · unnecessary retrieval {extra}")

    results = run(sim, margin)
    by_intent, by_lang, methods = defaultdict(lambda: [0, 0]), defaultdict(lambda: [0, 0]), defaultdict(int)
    retrieval_ok = 0
    print("\nMisrouted:")
    for item, r in results:
        ok = r.intent == item["intent"]
        by_intent[item["intent"]][0] += ok
        by_intent[item["intent"]][1] += 1
        by_lang[item["lang"]][0] += ok
        by_lang[item["lang"]][1] += 1
        methods[r.routing_method] += 1
        retrieval_ok += r.requires_retrieval == _expected_retrieval(item)
        if not ok:
            print(f"  {item['text'][:48]:48} expected {item['intent']:18} got {r.intent:18} via {r.routing_method}"
                  f" ({r.confidence:.2f})")
    print("\nPer intent:  " + "  ".join(f"{k} {v[0]}/{v[1]}" for k, v in sorted(by_intent.items())))
    print("Per language: " + "  ".join(f"{k} {v[0]}/{v[1]}" for k, v in sorted(by_lang.items())))
    print(f"Retrieval decision right: {retrieval_ok}/{len(ITEMS)}")
    print("Routing methods: " + ", ".join(f"{k} {v}" for k, v in sorted(methods.items())))

    # Embedding model alone: nearest example's intent, no rules and no thresholds.
    print(f"\nEmbedding model alone ({config.EMBED_MODEL.split('/')[-1]}), nearest-example intent:")
    per_lang = defaultdict(lambda: [0, 0, []])
    for item in ITEMS:
        if item.get("history"):
            continue
        scores = router.semantic_scores(embed(item["text"]))
        ok = bool(scores) and scores[0][0] == item["intent"]
        per_lang[item["lang"]][0] += ok
        per_lang[item["lang"]][1] += 1
        per_lang[item["lang"]][2].append(scores[0][1] - scores[1][1] if len(scores) > 1 else 0)
    for lang, (ok, n, margins) in sorted(per_lang.items()):
        print(f"  {lang}: {ok}/{n} ({ok / n:.0%}) · median margin {np.median(margins):.3f}")

    router.POLICY.clear()
    router.POLICY.update(original)
    if write:
        path = config.RAG_DIR / "t801_policy.json"
        data = json.loads(path.read_text(encoding="utf-8"))
        data["semantic_min_similarity"], data["semantic_min_margin"] = sim, margin
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"\nWrote the thresholds to {path}")


if __name__ == "__main__":
    main(write="--write" in sys.argv[1:])
