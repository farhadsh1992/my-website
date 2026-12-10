"""Offline RAG lab. Default synthesis is extractive. --model-dir enables local generation."""
import argparse
from collections import Counter
import math
from pathlib import Path
import re

DOCUMENTS = {
    "D1": "Returns: Customers may return unused items within 30 days.",
    "D2": "Shipping: Standard shipping usually takes 3 business days.",
    "D3": "Returns: Custom items are excluded from the standard return policy.",
    "D4": "Repairs: Submit a receipt to open a repair request.",
}
ALIASES = {"refunded": "return", "refund": "return", "returns": "return"}
STOP = {"the", "a", "are", "can", "may", "how", "what", "is", "in", "to", "of", "i"}

def tokens(text):
    return [ALIASES.get(word, word) for word in re.findall(r"[a-z0-9]+", text.lower())
            if word not in STOP]

def chunks(text, size=32, overlap=6):
    words = text.split()
    for start in range(0, len(words), size - overlap):
        yield " ".join(words[start:start + size])
        if start + size >= len(words):
            break

def cosine(a, b):
    norm = math.sqrt(sum(x * x for x in a.values()) * sum(y * y for y in b.values()))
    return sum(value * b.get(term, 0) for term, value in a.items()) / norm if norm else 0.

def retrieve(question, top_k=2):
    query = Counter(tokens(question))
    entries = [(f"{key}.{i}", chunk, Counter(tokens(chunk)))
               for key, text in DOCUMENTS.items() for i, chunk in enumerate(chunks(text), 1)]
    scored = [(cosine(query, vec), key, chunk) for key, chunk, vec in entries]
    return sorted((entry for entry in scored if entry[0] > 0),
                  key=lambda entry: (-entry[0], entry[1]))[:top_k]

def build_prompt(question, evidence):
    context = "\n".join(f"[{key}] {text}" for _, key, text in evidence)
    return ("Use these references as evidence. Cite their IDs. Say when evidence is insufficient."
            f"\n\nReferences:\n{context}\n\nQuestion: {question}\nAnswer:")

def answer(question, model_dir=None):
    evidence = retrieve(question)
    if not evidence:
        return "Insufficient evidence."
    if model_dir:
        from transformers import AutoModelForCausalLM, AutoTokenizer, pipeline
        local = str(Path(model_dir).resolve(strict=True))
        model = AutoModelForCausalLM.from_pretrained(local, local_files_only=True)
        tokenizer = AutoTokenizer.from_pretrained(local, local_files_only=True)
        generate = pipeline("text-generation", model=model, tokenizer=tokenizer, device=-1)
        return generate(build_prompt(question, evidence), max_new_tokens=80,
                        do_sample=False, return_full_text=False)[0]["generated_text"].strip()
    return "\n".join(f"{text} [{key}]" for _, key, text in evidence)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("question", nargs="?", default="How many days do I have to return unused items?")
    parser.add_argument("--model-dir")
    args = parser.parse_args()
    assert "30 days" in answer("return unused items")
    assert answer("temperature") == "Insufficient evidence."
    print(answer(args.question, args.model_dir))
