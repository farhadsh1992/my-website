"""Lightweight per-session conversation history for T-801's contextual follow-ups.

Each browser tab gets its own random session id (sessionStorage on the website), so history
is never shared between visitors or tabs. Sessions live in memory only: they expire after
`session_ttl_minutes` of inactivity, the oldest are dropped beyond `max_sessions`, each keeps
at most `history_max_turns` turns, and the text handed to the language model is cut to
`history_token_budget` tokens (estimated as characters / 4). A restart forgets everything,
which only means the next follow-up is treated as a fresh question.
"""

import re
import threading
import time
from collections import OrderedDict, deque
from dataclasses import dataclass, field

SESSION_ID = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
CHARS_PER_TOKEN = 4


def estimate_tokens(text: str) -> int:
    return (len(text or "") + CHARS_PER_TOKEN - 1) // CHARS_PER_TOKEN


@dataclass
class Turn:
    id: int
    user: str                       # the visitor's message as typed
    intent: str
    mode: str                       # response mode (template, direct_llm, grounded_rag, contextual, clarification)
    language: str
    query: str | None = None        # retrieval query actually used (after rewriting), if any
    source_ids: list[int] = field(default_factory=list)   # chunk ids the answer is based on
    answer: str | None = None       # what T-801 replied (template or LLM text); None while pending
    based_on: int | None = None     # contextual reply: the earlier turn whose answer and evidence it reuses
    at: float = field(default_factory=time.time)


class Session:
    def __init__(self, max_turns: int):
        self.turns: deque[Turn] = deque(maxlen=max_turns)
        self.next_id = 1
        self.seen = time.time()

    def last_evidence_turn(self) -> Turn | None:
        """Most recent turn whose answer was grounded in retrieved passages."""
        for turn in reversed(self.turns):
            if turn.source_ids:
                return turn
        return None

    def find(self, turn_id: int) -> Turn | None:
        return next((t for t in self.turns if t.id == turn_id), None)


class SessionStore:
    def __init__(self, max_turns: int = 6, ttl_minutes: float = 30, max_sessions: int = 1000):
        self.max_turns = max(1, int(max_turns))
        self.ttl = float(ttl_minutes) * 60
        self.max_sessions = max(1, int(max_sessions))
        self._sessions: OrderedDict[str, Session] = OrderedDict()
        self._lock = threading.Lock()

    @staticmethod
    def valid(session_id: str | None) -> bool:
        return bool(session_id) and bool(SESSION_ID.match(session_id))

    def _expire(self, now: float):
        for sid in [sid for sid, s in self._sessions.items() if now - s.seen > self.ttl]:
            del self._sessions[sid]
        while len(self._sessions) > self.max_sessions:
            self._sessions.popitem(last=False)

    def get(self, session_id: str | None, create: bool = False) -> Session | None:
        if not self.valid(session_id):
            return None
        now = time.time()
        with self._lock:
            self._expire(now)
            session = self._sessions.get(session_id)
            if session is None and create:
                session = self._sessions[session_id] = Session(self.max_turns)
            if session is not None:
                session.seen = now
                self._sessions.move_to_end(session_id)
            return session

    def add(self, session_id: str | None, **fields) -> Turn | None:
        session = self.get(session_id, create=True)
        if session is None:
            return None
        with self._lock:
            turn = Turn(id=session.next_id, **fields)
            session.next_id += 1
            session.turns.append(turn)
            return turn

    def complete(self, session_id: str | None, turn_id: int | None, answer: str | None,
                 source_ids: list[int] | None = None) -> None:
        session = self.get(session_id)
        if session is None or turn_id is None:
            return
        with self._lock:
            turn = session.find(int(turn_id))
            if turn is not None:
                turn.answer = (answer or "")[:2000] or turn.answer
                if source_ids is not None:
                    turn.source_ids = list(source_ids)

    def history(self, session_id: str | None, budget_tokens: int, exclude_turn: int | None = None) -> list[dict]:
        """Recent finished turns as chat messages, newest kept first when the budget runs out."""
        session = self.get(session_id)
        if session is None:
            return []
        messages, used = [], 0
        for turn in reversed(session.turns):
            if turn.id == exclude_turn or turn.answer is None:
                continue
            pair = [{"role": "user", "content": turn.user}, {"role": "assistant", "content": turn.answer}]
            cost = sum(estimate_tokens(m["content"]) for m in pair)
            if used + cost > budget_tokens:
                break
            messages[:0] = pair
            used += cost
        return messages

    def usage(self, session_id: str | None, budget_tokens: int) -> dict:
        session = self.get(session_id)
        msgs = self.history(session_id, budget_tokens)
        return {"turns": len(session.turns) if session else 0,
                "tokens_used": sum(estimate_tokens(m["content"]) for m in msgs),
                "token_budget": budget_tokens}
