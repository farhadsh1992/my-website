"""Educational dry-run router."""
def route(text):
    text = text.lower().strip()
    if text.startswith(("translate", "rewrite", "traduza")):
        return "direct LLM", False
    if text.startswith(("send email", "send message", "book appointment", "add calendar")):
        return "prepare tool action", True
    if text.startswith(("summarize", "summarise")):
        return "selected document", False
    if any(term in text for term in ("our policy", "our handbook", "invoice")):
        return "local retrieval", False
    return "direct LLM", False

assert route("Rewrite Portuguese: Are you home?") == ("direct LLM", False)
assert route("Send email to Ana")[1]
assert route("What does our policy say?")[0] == "local retrieval"
for prompt in ("Rewrite Portuguese: Are you home?", "Send email to Ana", "Our policy on returns"):
    print(prompt, "→", route(prompt))
