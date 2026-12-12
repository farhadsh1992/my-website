"""Tests for T-801's intent router, conversation store and adaptive turn handling.

    cd farhad_digital_twin && .venv/bin/python -m unittest discover -s tests -v

No network: the embedding / LLM / search functions are replaced where a test needs them.
"""

import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from rag import agent, router  # noqa: E402
from rag.conversation import SessionStore  # noqa: E402


def no_embed(_text):
    raise AssertionError("the fast path must not compute an embedding")


def no_llm(*_args):
    raise AssertionError("the fast path must not call the LLM classifier")


FAST_PATH = {
    "Hi": ("GREETING", "en"), "Hello": ("GREETING", "en"), "Hey": ("GREETING", "en"),
    "Good morning": ("GREETING", "en"), "Good evening": ("GREETING", "en"),
    "How are you?": ("SMALL_TALK", "en"), "What is your name?": ("AGENT_IDENTITY", "en"),
    "Who are you?": ("AGENT_IDENTITY", "en"), "Who created you?": ("AGENT_IDENTITY", "en"),
    "What can you do?": ("AGENT_CAPABILITIES", "en"), "Thank you": ("SMALL_TALK", "en"), "Goodbye": ("SMALL_TALK", "en"),
    "Olá": ("GREETING", "pt"), "Como estás?": ("SMALL_TALK", "pt"), "Qual é o teu nome?": ("AGENT_IDENTITY", "pt"),
    "Bonjour": ("GREETING", "fr"), "Salut": ("GREETING", "fr"),
    "سلام": ("GREETING", "fa"), "خوبی؟": ("SMALL_TALK", "fa"), "اسمت چیه؟": ("AGENT_IDENTITY", "fa"),
}


class FastPathTests(unittest.TestCase):
    def test_conversational_messages_bypass_everything(self):
        for text, (intent, lang) in FAST_PATH.items():
            with self.subTest(text=text):
                r = router.route(text, embed_fn=no_embed, llm_fn=no_llm)
                self.assertEqual(r.intent, intent)
                self.assertEqual(r.language, lang)
                self.assertEqual(r.routing_method, "rules")
                self.assertFalse(r.requires_retrieval)
                self.assertEqual(r.response_mode, "template")

    def test_case_punctuation_unicode_and_repeats(self):
        for text in ["HELLO!!!", "  hello   there ", "Heyyy :)", "hi, T-801!", "Olá!!", "  سلام  ", "Good-morning..."]:
            with self.subTest(text=text):
                self.assertEqual(router.route(text, embed_fn=no_embed).intent, "GREETING")
        # Arabic yeh / kaf and a zero-width non-joiner normalise to the Persian forms.
        self.assertEqual(router.route("اسمت چيه؟", embed_fn=no_embed).intent, "AGENT_IDENTITY")

    def test_greeting_plus_question_is_retrieved(self):
        r = router.route("Hi, what is Farhad's research background?", embed_fn=no_embed)
        self.assertEqual(r.intent, "WEBSITE_QUERY")
        self.assertTrue(r.requires_retrieval)
        self.assertEqual(r.rewritten_query, "what is Farhad's research background?")

    def test_greeting_plus_identity_question(self):
        r = router.route("Hello, who made you?", embed_fn=no_embed)
        self.assertEqual((r.intent, r.reply_key), ("AGENT_IDENTITY", "creator"))

    def test_no_substring_matching(self):
        # "hi" inside "machine" / "this", "thanks" inside a longer request: never a greeting or small talk.
        for text in ["Which machine learning methods does this blog cover?", "Explain this hierarchy in his thesis",
                     "Thanks to which project did Farhad learn PyTorch?"]:
            with self.subTest(text=text):
                r = router.route(text, embed_fn=lambda _t: None)
                self.assertTrue(r.requires_retrieval, r)

    def test_templates_answer_the_spec_examples(self):
        self.assertEqual(router.reply_text("name", "en"), "My name is T-801. I am Farhad Shadmand's AI assistant.")
        self.assertEqual(router.reply_text("creator", "en"), "I was created by Farhad Shadmand to help visitors explore "
                         "his research, professional experience, projects, and website content.")
        self.assertEqual(router.reply_text("how_are_you", "en"), "I'm ready to help! What would you like to explore today?")
        for key, texts in router.RESPONSES.items():
            for lang in ("en", "pt", "fr", "fa"):
                self.assertIn(lang, texts, f"{key} has no {lang} text")


class SemanticAndFallbackTests(unittest.TestCase):
    def test_unavailable_embeddings_fall_back_to_retrieval(self):
        r = router.route("Something about invisible ink in pictures", embed_fn=lambda _t: None, llm_fn=None)
        self.assertEqual((r.intent, r.routing_method, r.requires_retrieval), ("WEBSITE_QUERY", "fallback", True))

    def test_llm_failure_falls_back(self):
        def broken(*_a):
            raise TimeoutError("Space asleep")
        r = router.route("so what about the second one then", embed_fn=lambda _t: None, llm_fn=broken)
        self.assertEqual(r.routing_method, "fallback")
        self.assertTrue(any(s["stage"] == "llm" and s.get("error") for s in r.stages))

    def test_valid_llm_route_is_used(self):
        raw = json.dumps({"intent": "OUT_OF_SCOPE", "confidence": 0.9, "requires_retrieval": False, "collection": None,
                          "rewritten_query": None, "language": "en", "response_mode": "clarification",
                          "routing_method": "llm"})
        r = router.route("could you sort out my inbox", embed_fn=lambda _t: None, llm_fn=lambda *_a: raw)
        self.assertEqual((r.intent, r.routing_method, r.requires_retrieval), ("OUT_OF_SCOPE", "llm", False))

    def test_low_confidence_llm_route_is_ignored(self):
        raw = json.dumps({"intent": "GENERAL_QUERY", "confidence": 0.2, "requires_retrieval": False, "collection": None,
                          "rewritten_query": None, "language": "en", "response_mode": "direct_llm", "routing_method": "llm"})
        r = router.route("could you sort out my inbox", embed_fn=lambda _t: None, llm_fn=lambda *_a: raw)
        self.assertEqual(r.routing_method, "fallback")


class SchemaTests(unittest.TestCase):
    GOOD = {"intent": "WEBSITE_QUERY", "confidence": 0.96, "requires_retrieval": True, "collection": "profile",
            "rewritten_query": "Farhad Shadmand research experience", "language": "en", "response_mode": "grounded_rag",
            "routing_method": "llm"}

    def test_accepts_the_spec_example_and_code_fences(self):
        self.assertEqual(router.parse_llm_route(json.dumps(self.GOOD))["intent"], "WEBSITE_QUERY")
        self.assertEqual(router.parse_llm_route("```json\n" + json.dumps(self.GOOD) + "\n```")["collection"], "profile")

    def test_rejects_bad_output(self):
        bad = [
            "not json", "[1, 2]", "{\"intent\": ",
            json.dumps({**self.GOOD, "intent": "SMALLTALK"}),
            json.dumps({**self.GOOD, "confidence": 1.7}),
            json.dumps({**self.GOOD, "confidence": True}),
            json.dumps({**self.GOOD, "collection": "everything"}),
            json.dumps({**self.GOOD, "language": "eng"}),
            json.dumps({**self.GOOD, "response_mode": "rag"}),
            json.dumps({**self.GOOD, "requires_retrieval": "yes"}),
            json.dumps({**self.GOOD, "extra": 1}),
            json.dumps({**self.GOOD, "rewritten_query": "x" * 400}),
        ]
        for raw in bad:
            with self.subTest(raw=raw[:60]):
                with self.assertRaises(ValueError):
                    router.parse_llm_route(raw)


class ConversationTests(unittest.TestCase):
    def setUp(self):
        self.store = SessionStore(max_turns=6, ttl_minutes=30, max_sessions=10)
        self.sid = "visitor-aaaa-0001"
        self.store.add(self.sid, user="What is Farhad's PhD research about?", intent="WEBSITE_QUERY", mode="grounded_rag",
                       language="en", query="What is Farhad's PhD research about?", source_ids=[11, 12],
                       answer="His PhD is about deep learning for steganography.")

    def route(self, text, sid=None):
        return router.route(text, history=self.store.get(sid or self.sid), embed_fn=lambda _t: None, llm_fn=None)

    def test_pronoun_follow_up_is_rewritten_and_retrieved(self):
        r = self.route("Where did he study?")
        self.assertEqual((r.intent, r.response_mode), ("FOLLOW_UP", "grounded_rag"))
        self.assertEqual(r.rewritten_query, "Where did Farhad Shadmand study?")

    def test_this_topic_uses_the_earlier_subject(self):
        self.store.add(self.sid, user="Where did he study?", intent="FOLLOW_UP", mode="grounded_rag", language="en",
                       query="Where did Farhad Shadmand study?", source_ids=[13], answer="In Isfahan and Lisbon.")
        r = self.route("Does he have publications about this topic?")
        self.assertEqual(r.rewritten_query, "Does Farhad Shadmand have publications about phd research?")

    def test_simplify_reuses_previous_evidence_without_retrieval(self):
        r = self.route("Can you explain that in simpler words?")
        self.assertEqual((r.intent, r.response_mode, r.requires_retrieval), ("FOLLOW_UP", "contextual", False))
        self.assertIsNotNone(r.context_turn)

    def test_tell_me_more_skips_shown_passages(self):
        r = self.route("Tell me more")
        self.assertTrue(r.requires_retrieval)
        self.assertEqual(r.exclude_ids, [11, 12])

    def test_thanks_after_answer_is_direct(self):
        r = self.route("Thank you.")
        self.assertEqual((r.intent, r.requires_retrieval), ("SMALL_TALK", False))

    def test_follow_up_without_history_asks_for_clarification(self):
        r = self.route("Can you explain that in simpler words?", sid="visitor-bbbb-0002")
        self.assertEqual((r.intent, r.reply_key), ("CLARIFICATION", "followup_none"))

    def test_sessions_are_isolated_and_bounded(self):
        self.assertIsNone(self.store.get("visitor-bbbb-0002"))
        self.assertIsNone(self.store.get("../etc/passwd"))         # invalid ids never create a session
        for i in range(10):
            self.store.add(self.sid, user=f"q{i}", intent="SMALL_TALK", mode="template", language="en", answer="a" * 400)
        self.assertLessEqual(len(self.store.get(self.sid).turns), 6)
        history = self.store.history(self.sid, budget_tokens=300)
        self.assertLessEqual(sum(len(m["content"]) for m in history) / 4, 300)


class AgentTurnTests(unittest.TestCase):
    def setUp(self):
        self._search = agent.search
        agent.search = self.fail_search

    def tearDown(self):
        agent.search = self._search

    @staticmethod
    def fail_search(*_a, **_k):
        raise AssertionError("no retrieval expected")

    def test_greeting_turn_touches_no_database(self):
        out = agent.turn("Hello!", session_id="agent-test-0001", model="retrieval")
        self.assertEqual(out["mode"], "template")
        self.assertFalse(out["retrieved"])
        self.assertEqual(out["results"], [])
        self.assertTrue(out["answer"].startswith("Hello!"))

    def test_identity_in_portuguese(self):
        out = agent.turn("Qual é o teu nome?", session_id="agent-test-0002", model="retrieval")
        self.assertEqual(out["answer"], router.reply_text("name", "pt"))

    def test_website_question_retrieves(self):
        calls = []
        agent.search = lambda q, k, c, **kw: calls.append((q, kw)) or [
            {"id": 7, "title": "CV", "text": "PhD", "path": "/cv.html#education", "url": "u", "collection": "profile"}]
        out = agent.turn("Where did Farhad study?", session_id="agent-test-0003", model="retrieval")
        self.assertTrue(out["retrieved"])
        self.assertEqual(calls[0][1].get("prefer"), "profile")
        self.assertEqual([r["id"] for r in out["results"]], [7])


if __name__ == "__main__":
    unittest.main()
