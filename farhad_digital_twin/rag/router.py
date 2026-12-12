"""Intent Classification and Adaptive Retrieval Router for T-801.

Runs before the hybrid RAG pipeline and decides whether the website index is needed at all:

    message ─▶ normalise ─▶ A. rules (no embedding, no DB, no LLM)
                          ─▶ B. semantic: cosine to example sentences (rag/intents.json)
                          ─▶ C. optional LLM classifier (Space /classify, strict JSON)
                          ─▶ fallback: WEBSITE_QUERY (retrieve; the evidence gate still guards)
             ─▶ conversation context: follow-ups are rewritten or answered from earlier evidence
             ─▶ Route {intent, confidence, requires_retrieval, collection, rewritten_query,
                       language, response_mode, routing_method}

Two gates stay separate: this router is the *retrieval necessity* gate; the *evidence
relevance* gate (cosine / keyword coverage) stays in rag/retrieve.py.

    python -m rag.router "Hi, who created you?"     # classify one message
    python -m rag.router --build                    # rebuild the cached intent embeddings
"""

import hashlib
import json
import logging
import os
import re
import sys
import time
import unicodedata
from dataclasses import dataclass, field

import numpy as np

from . import config

log = logging.getLogger("rag")

INTENTS = ("GREETING", "SMALL_TALK", "AGENT_IDENTITY", "AGENT_CAPABILITIES", "WEBSITE_QUERY",
           "FOLLOW_UP", "GENERAL_QUERY", "OUT_OF_SCOPE", "CLARIFICATION")
MODES = ("template", "direct_llm", "grounded_rag", "contextual", "clarification")
COLLECTION_HINTS = ("profile", "blog", "all")
VECTORS_PATH = config.RAG_DIR / "intent_vectors.npz"


def _load(name: str) -> dict:
    with open(config.RAG_DIR / name, encoding="utf-8") as fh:
        return json.load(fh)


IDENTITY = _load("agent_identity.json")
RESPONSES = {k: v for k, v in _load("responses.json").items() if not k.startswith("_")}


def _policy() -> dict:
    policy = {k: v for k, v in _load("t801_policy.json").items() if not k.startswith("_")}
    for key, value in list(policy.items()):
        env = os.getenv("T801_" + key.upper())
        if env is None:
            continue
        if isinstance(value, bool):
            policy[key] = env.strip().lower() in ("1", "true", "yes", "on")
        elif isinstance(value, (int, float)):
            try:
                policy[key] = type(value)(float(env))
            except ValueError:
                log.warning("Ignoring T801_%s=%r (not a number)", key.upper(), env)
        elif isinstance(value, list):
            policy[key] = [x.strip() for x in env.split(",") if x.strip()]
    return policy


POLICY = _policy()
LANGS = tuple(POLICY.get("supported_languages") or ("en",))


def reply_text(key: str, lang: str) -> str:
    texts = RESPONSES.get(key) or RESPONSES["clarify"]
    if not POLICY.get("allow_multilingual_responses", True):
        lang = "en"
    return texts.get(lang) or texts["en"]


# ---------------------------------------------------------------------------
# Normalisation
# ---------------------------------------------------------------------------
_FA_MAP = str.maketrans({"ي": "ی", "ى": "ی", "ك": "ک", "ة": "ه", "‌": " ", "‍": "", "ـ": ""})


def _fold(text: str) -> str:
    """Drop combining marks (accents, Arabic-script diacritics): 'olá' -> 'ola', 'آ' -> 'ا'."""
    text = unicodedata.normalize("NFD", text)
    return unicodedata.normalize("NFC", "".join(c for c in text if unicodedata.category(c) != "Mn"))


def normalize(text: str) -> str:
    """Lower-case, Unicode-normalised, punctuation-free, accent-free form used by the rules."""
    t = unicodedata.normalize("NFKC", text or "").lower().replace("ß", "ss").translate(_FA_MAP)
    t = re.sub(r"['’`´]", " ", t)
    t = re.sub(r"[^\w\s]", " ", t).replace("_", " ")
    t = _fold(t)
    t = re.sub(r"([^\W\d_])\1{2,}", r"\1", t)          # "hiiii" -> "hi", "heyyy" -> "hey"
    return re.sub(r"\s+", " ", t).strip()


# ---------------------------------------------------------------------------
# Language detection (small marker-word vote; Persian by script)
# ---------------------------------------------------------------------------
_MARKERS = {
    "en": "hi hello hey the is are what who where when how why your you his he does did thanks thank please tell about can could explain good morning bye name created which",
    "pt": "ola oi voce tu teu tua seu sua dele dela ele ela nao sim obrigado obrigada qual quais quem onde como porque isso isto esse fale diga sobre projetos investigacao doutoramento tudo bem bom boa dia tarde noite adeus tchau estas esta estudou trabalhou podes pode criou nome fazer ajuda percebi muito mais explica",
    "fr": "bonjour salut bonsoir merci je tu vous est c qui quoi quel quelle quels comment ca il elle ses son sa les des une pour avec sur ou recherche projets doctorat au revoir s appelles appelez peux pouvez explique plus simplement a t etudie",
    "es": "hola que eres gracias usted estas cual quien donde como su sus proyectos investigacion adios hasta luego puedes llamas",
    "de": "hallo ich du ist wie was wer wo und nicht sein seine ihm danke tschuss bitte kannst heisst hat dich gemacht guten",
    "it": "ciao come sei chi il suo sua grazie che cosa progetti ricerca arrivederci puoi chiami buongiorno",
    "nl": "hoi hoe wat wie ben je jij het een zijn dank bedankt onderzoek projecten doei kun heet",
}
_MARKER_SETS = {lang: set(words.split()) for lang, words in _MARKERS.items()}
_PT_CHARS = re.compile(r"[ãõç]|ção|ções")
_ES_CHARS = re.compile(r"[ñ¿¡]")
_FR_CHARS = re.compile(r"[èêëàâœîû]|\bqu'|\bc'est|\bj'|\bl'|\bd'")
_DE_CHARS = re.compile(r"[äöüß]")


def detect_language(text: str, hint: str | None = None) -> str:
    raw = (text or "").lower()
    if re.search(r"[؀-ۿ]", raw):
        return "fa" if "fa" in LANGS else "en"
    words = normalize(raw).split()
    scores = {lang: sum(w in markers for w in words) for lang, markers in _MARKER_SETS.items()}
    scores["pt"] += 2 * bool(_PT_CHARS.search(raw))
    scores["es"] += 2 * bool(_ES_CHARS.search(raw))
    scores["fr"] += 2 * bool(_FR_CHARS.search(raw))
    scores["de"] += 2 * bool(_DE_CHARS.search(raw))
    best = max(scores.values())
    if best == 0:
        return hint if hint in LANGS else "en"
    tied = [lang for lang, s in scores.items() if s == best]
    lang = hint if hint in tied else ("en" if "en" in tied else tied[0])
    return lang if lang in LANGS else "en"


# ---------------------------------------------------------------------------
# Stage A: rules. Patterns are matched against the *whole* normalised message (never as a
# substring), after a leading greeting, vocative ("T-801") and "please" are taken off. So
# "Hi, what is Farhad's research background?" keeps "what is farhad s research background",
# which no rule matches, and goes on to retrieval.
# ---------------------------------------------------------------------------
GREETINGS = [
    "hi", "hello", "hey", "hiya", "howdy", "yo", "greetings", "good morning", "good afternoon", "good evening",
    "good day", "morning", "evening", "hi there", "hello there", "hey there", "nice to meet you",
    "ola", "oi", "bom dia", "boa tarde", "boa noite", "viva", "bonjour", "salut", "bonsoir", "coucou",
    "سلام", "درود", "سلام علیکم", "صبح بخیر", "عصر بخیر", "وقت بخیر", "سلام وقت بخیر", "روز بخیر",
    "hola", "buenos dias", "buenas tardes", "buenas", "hallo", "guten morgen", "guten tag", "guten abend", "moin",
    "servus", "ciao", "buongiorno", "buonasera", "salve", "hoi", "goedemorgen", "goedemiddag", "goedenavond",
]
VOCATIVES = ["t 801", "t801", "bot", "there", "friend", "buddy", "everyone", "everybody", "all", "farhad", "dear", "again",
             "a vous", "a toi", "a tous", "pessoal", "a todos", "عزیز", "رفیق"]
POLITE = ["please", "pls", "plz", "por favor", "s il te plait", "s il vous plait", "لطفا", "bitte", "per favore", "alsjeblieft"]

_ALT = lambda words: "|".join(sorted((re.escape(_fold(w)) for w in words), key=len, reverse=True))
_GREET_RE = re.compile(rf"^(?:{_ALT(GREETINGS)})(?: (?:{_ALT(VOCATIVES)}))?(?: |$)")
_POLITE_HEAD = re.compile(rf"^(?:{_ALT(POLITE)})(?: |$)")
_TAIL_RE = re.compile(rf"(?: (?:{_ALT(POLITE + VOCATIVES[:3])}))+$")

# (intent, reply key, patterns). Order matters: the first full match wins.
RULES = [
    ("AGENT_IDENTITY", "name", [
        r"(what s|whats|what is|tell me) (your|ur) name", r"your name", r"do you have a name", r"what (should|can|do) i call you",
        r"what are you called", r"may i (know|ask|have) your name",
        r"qual (e )?(o )?(teu|seu) nome", r"como (e que )?(te chamas|se chama|te chamam)", r"(o )?teu nome", r"tens (um )?nome",
        r"comment (tu t appelles|t appelles tu|vous appelez vous|vous vous appelez)", r"tu t appelles comment",
        r"quel est (ton|votre) nom", r"c est quoi ton nom", r"ton nom",
        r"(اسم|نام) ?(ت|تون|تو|شما)? ?(چیه|چیست|چی هست|چی است|چی بود|چی)",
        r"como te llamas", r"cual es tu nombre", r"wie heisst du", r"wie ist dein name", r"come ti chiami",
        r"qual e il tuo nome", r"hoe heet (je|jij)", r"wat is (je|jouw) naam"]),
    ("AGENT_IDENTITY", "creator", [
        r"who (made|created|built|developed|designed|programmed|trained|wrote|owns|coded|makes) (you|u|this( bot| chatbot| assistant)?)",
        r"who (is|s) your (creator|maker|developer|author|owner|father|dad|boss)", r"who are you (made|created|built|developed) by",
        r"who is behind (you|this)", r"where do you come from", r"who do you belong to", r"who do you work for",
        r"quem (te|o) (criou|fez|construiu|desenvolveu|programou)", r"quem (criou|fez|desenvolveu) (este|o) (assistente|chatbot|bot)",
        r"quem e o (teu|seu) (criador|autor|dono)",
        r"qui (t a|vous a) (cree|fait|construit|developpe|programme|concu)", r"qui (a cree|a developpe|a fait) (cet|ce) (assistant|chatbot|bot)",
        r"qui est (ton|votre) (createur|auteur|proprietaire)",
        r"(کی|چه کسی) (تو|ترو|تورو|شما)( رو| را)? (ساخته|ساخت|درست کرده|طراحی کرده|برنامه نویسی کرده)( است)?",
        r"(تو|ترو|تورو)( رو| را)? کی ساخته", r"سازنده ?(ات|ت|تو|شما|تون) (کیه|کیست|چه کسیه|کی هست)", r"کی ساختت",
        r"quien te (creo|hizo|programo)", r"wer hat dich (gemacht|erstellt|gebaut|programmiert|entwickelt)",
        r"chi ti ha (creato|fatto|programmato)", r"wie heeft (je|jou) (gemaakt|gebouwd)"]),
    ("AGENT_IDENTITY", "how", [
        r"(what|which) (llm|model|language model|ai model|ai) (are you|do you use|is this|powers you|runs you|is behind this)",
        r"are you (chat ?gpt|gpt|claude|gemini|llama|qwen)", r"how do you work", r"what technology (powers|runs) you",
        r"what are you (built|made) (with|on)",
        r"(que|qual) modelo (usas|e que usas|es)", r"como funcionas", r"quel modele (utilises tu|es tu)",
        r"comment (fonctionnes tu|tu fonctionnes)", r"از چه مدلی استفاده (میکنی|می کنی)", r"(تو )?چطور کار (میکنی|می کنی)"]),
    ("AGENT_IDENTITY", "who", [
        r"who (are|r) (you|u)", r"who is this", r"what (are|r) (you|u)", r"who am i (talking|speaking|chatting) (to|with)",
        r"introduce yourself", r"tell me about yourself",
        r"are (you|u) (a |an )?(real )?(bot|robot|ai|human|real|person|chatbot|machine|program|farhad|farhad shadmand|llm|artificial intelligence)( or (a |an )?(bot|robot|ai|human|person|real person))?",
        r"quem (es|e)( tu| voce)?", r"o que (es|e) (tu|voce)", r"(es|e) (um )?(robo|bot|humano|ia|pessoa real|o farhad)", r"apresenta te",
        r"fala me (de|sobre) ti",
        r"qui (es tu|etes vous)", r"tu es qui", r"t es qui", r"(tu es|vous etes|es tu|etes vous) (un |une )?(robot|bot|humain|ia|vraie personne|farhad)",
        r"presente toi", r"presentez vous",
        r"(تو|شما) کی (هستی|هستید|هستین)", r"کی هستی", r"(تو|شما) چی (هستی|هستید)", r"خودت( و| رو| را|و)? معرفی کن",
        r"(تو|شما) (ربات|انسان|آدم|هوش مصنوعی|فرهاد) (هستی|هستید|هستین)", r"ربات هستی", r"آدمی", r"با کی (دارم )?حرف (میزنم|می زنم)",
        r"quien eres", r"eres (un )?(robot|bot|humano)", r"wer bist du", r"bist du (ein )?(bot|roboter|mensch)",
        r"chi sei", r"sei (un )?(robot|bot|umano)", r"wie ben (je|jij)", r"ben je (een )?(bot|robot|mens)"]),
    ("AGENT_CAPABILITIES", "capabilities", [
        r"what (can|could) (you|u) do( for me)?", r"what do you do", r"what (can|could) you help( me)? with", r"how (can|could) you help( me)?",
        r"(can|could) you help( me)?", r"what are you (able to do|capable of|good at|good for)",
        r"what (kind of |sort of )?(questions|things) (can|should) i ask( you)?", r"what can i ask( you)?", r"help( me)?",
        r"what do you know", r"what are your (capabilities|features|skills|abilities|functions)", r"how does this (work|chat work)",
        r"how do i use (you|this)",
        r"o que (e que )?(podes|pode|sabes|sabe) fazer", r"(em que|como) (me )?(podes|pode) ajudar", r"ajuda( me)?", r"o que posso (perguntar|pedir)",
        r"o que sabes",
        r"(que|qu est ce que) (peux|pouvez|sais|savez) (tu|vous) faire", r"qu est ce que (tu peux|vous pouvez|tu sais|vous savez) faire",
        r"tu (peux|sais) faire quoi", r"comment (peux tu|pouvez vous) m aider", r"aide( moi)?", r"(qu est ce que|que) je peux (te |vous )?demander",
        r"چه (کارهایی|کاری|کارایی) (از دستت بر ?میاد|می ?تونی (بکنی|انجام بدی)|می ?توانی (بکنی|انجام دهی))",
        r"چیکار (می ?تونی|می ?توانی) (بکنی|کنی)", r"چطور (می ?تونی|می ?توانی) (کمکم|به من کمک) (کنی|بکنی)", r"کمک", r"کمکم کن",
        r"چی (می ?تونم|می ?توانم) (ازت|از تو) بپرسم", r"چه (سوالایی|سوالاتی|سوال هایی) (می ?تونم|می ?توانم) بپرسم",
        r"چه کمکی از دستت بر ?میاد",
        r"que (puedes|sabes) hacer", r"was kannst du( tun| machen)?", r"cosa (puoi|sai) fare", r"wat kun (je|jij)( doen)?"]),
    ("SMALL_TALK", "how_are_you", [
        r"how (are|r) (you|u|ya)( doing)?( today)?", r"how (s|is) (it going|everything|life|your day)", r"how have you been",
        r"what s up", r"whats up", r"sup", r"how do you do", r"(are )?you (ok|okay|alright|well|good)", r"how (are|r) things",
        r"como (estas|esta|vai|vais|te sentes|tem passado)( tu| voce)?( hoje)?", r"tudo (bem|bom|fixe)( contigo| consigo| com voce)?",
        r"(esta|estas) tudo bem", r"(estas|esta) bem",
        r"(comment )?ca va( bien)?", r"comment (allez vous|vas tu|tu vas|vous allez)", r"(tu vas|vous allez) bien",
        r"(خوبی|خوبین|خوب هستی|خوب هستید|چطوری|چطورین|چه خبر|احوالت چطوره)",
        r"(حال|احوال) ?(ت|تون|شما)? (چطوره|چطور است|خوبه)",
        r"(como|que) (estas|tal)( hoy)?", r"como te va", r"wie geht( s| es)?( dir| ihnen| es dir)?", r"wie gehts", r"alles (gut|klar)",
        r"come (stai|va|sta)( oggi)?", r"tutto bene", r"hoe (gaat het|is het)( met (je|jou))?", r"alles goed"]),
    ("SMALL_TALK", "thanks", [
        r"(thanks|thank you|thank u|thx|ty|tysm|cheers|many thanks)( (so|very) much| a lot| a bunch| again| for (the|your) (help|answer|information|info))?",
        r"(ok|okay|great|perfect|cool|awesome|nice) (thanks|thank you|thx)", r"(i )?appreciate (it|that)", r"much appreciated",
        r"(muito )?(obrigado|obrigada|obg)( (pela|pelo) (ajuda|resposta|informacao))?", r"valeu", r"agradeco",
        r"merci( beaucoup| bien| infiniment| pour (ton|votre) aide| pour (la|ta|votre) reponse)?", r"je vous remercie",
        r"(خیلی )?(ممنون|ممنونم|مرسی|متشکرم|سپاس|سپاسگزارم|تشکر)", r"(دستت|دستتون) درد نکنه", r"لطف کردی",
        r"(muchas )?gracias", r"danke( schon| sehr)?", r"vielen dank", r"grazie( mille)?", r"(dank (je|u)( wel)?|bedankt)"]),
    ("SMALL_TALK", "bye", [
        r"(good ?bye|bye( bye)?|see (you|ya)( later| soon| tomorrow)?|take care|farewell|later|good night|cya|ttyl)",
        r"have a (nice|good|great) (day|evening|night|one)", r"talk (to you )?later",
        r"(adeus|tchau|xau|fica bem|bom resto de dia)", r"ate (logo|ja|amanha|breve|a proxima)",
        r"(au revoir|bonne (nuit|journee|soiree))", r"a (bientot|plus|demain|tout a l heure)",
        r"(خداحافظ|خدانگهدار|خدا نگهدار|بای|فعلا|شب بخیر|فعلا خداحافظ|روز خوش|بدرود)",
        r"(adios|chao)", r"hasta (luego|pronto|manana)", r"(tschuss|auf wiedersehen)", r"bis (bald|spater|morgen)",
        r"(arrivederci|a presto|ci vediamo)", r"(doei|tot ziens|tot later)"]),
    ("SMALL_TALK", "compliment", [
        r"(you re|you are|ur|u r) (so |very |really )?(great|awesome|amazing|smart|clever|helpful|cool|the best|brilliant|nice)",
        r"(good|nice|great) (bot|job|work|answer)", r"well done", r"i (like|love) (you|this|this bot|it)",
        r"(es|e) (muito )?(util|fixe|espetacular|incrivel)", r"bom trabalho", r"gosto (de ti|disto)",
        r"(tu es|vous etes) (genial|geniale|super|top|tres utile)", r"bon travail", r"bravo",
        r"(آفرین|عالی بودی|دمت گرم|تو خیلی خوبی|ایول)"]),
    ("SMALL_TALK", "ack", [
        r"(ok|okay|k|cool|nice|great|awesome|good|perfect|alright|all right|sure|fine|wow|interesting|lol|haha|i see|got it|understood|makes sense|noted|right|yes|yeah|yep|no|nope)( (then|great))?",
        r"(certo|fixe|otimo|perfeito|percebi|entendi|esta bem|ta bem|boa|sim|nao|claro)",
        r"(d accord|super|genial|parfait|je vois|compris|oui|non|tres bien)",
        r"(باشه|اوکی|عالی|عالیه|فهمیدم|جالبه|خوبه|آره|نه|بله|خیلی خوب|اوکیه)",
        r"(vale|de acuerdo|entendido|si)", r"(alles klar|verstanden|gut|ja|nein)", r"(va bene|capito|perfetto)", r"(oke|prima|top|begrepen|ja|nee)"]),
    ("FOLLOW_UP", "reformulate", [
        r"((can|could|would) you )?(explain|say|put|rephrase|describe|write) (that|it|this|the answer)( again)? (in|with|using) (simpler|simple|plain|easier|other|fewer|layman s|laymans) (words|terms|language|english)",
        r"((can|could|would) you )?(explain|say|put|describe|write) (that|it|this|the answer) (more )?(simply|simpler|easier|briefly|clearly)",
        r"((can|could|would) you )?(rephrase|simplify|summari[sz]e|shorten|reword|repeat|clarify|translate) (that|it|this|the answer|your answer)",
        r"((can|could|would) you )?(simplify|summari[sz]e|shorten|rephrase|reword|repeat|clarify)( (that|it|this))?",
        r"(in )?(simpler|plain|simple) (words|terms|english)", r"simpler", r"eli5", r"tl ?dr", r"make it (shorter|simpler|easier)",
        r"(shorter|simpler) version", r"what do you mean( by that)?", r"i (don t|dont|do not) (understand|get it)", r"i m (confused|lost)",
        r"((can|could) you )?(say|answer|translate|write) (that|it|this) (in|to|into) (portuguese|french|persian|farsi|english|spanish|german|italian|dutch)",
        r"in (portuguese|french|persian|farsi|english|spanish|german|italian|dutch)",
        r"(podes|pode) (explicar|dizer) (isso|isto)( de forma| por palavras| em palavras)? (mais )?(simples|simplificada|facil)",
        r"explica (isso|isto)( de forma| por palavras| em palavras)? (mais )?(simples|simplificada|facil|simplesmente)",
        r"(resume|resuma|simplifica|simplifique|repete|reformula)( isso| isto)?", r"nao (percebi|entendi|compreendi)",
        r"(o que|que) queres dizer( com isso)?", r"em (portugues|ingles|frances)",
        r"(peux|pouvez) (tu|vous) (l |le |la )?(expliquer|dire|reformuler) (plus )?(simplement|clairement)",
        r"explique( le| la| ca| cela)? (plus )?(simplement|clairement)", r"(resume|resumez|simplifie|simplifiez|reformule|reformulez)( ca| cela| le)?",
        r"je (n ai pas|ne) (compris|comprends pas)", r"je ne comprends pas", r"qu est ce que tu veux dire", r"en (francais|anglais|portugais)",
        r"ساده ?تر (توضیح بده|بگو|بنویس)", r"به زبان (ساده|ساده ?تر) (توضیح بده|بگو)", r"خلاصه ?(اش|ش)? ?(کن|بکن|بگو)",
        r"(متوجه نشدم|نفهمیدم)", r"منظورت (چیه|چیست)", r"(به )?فارسی (بگو|بنویس|توضیح بده)", r"دوباره (توضیح بده|بگو)"]),
    ("FOLLOW_UP", "more", [
        r"(tell|show) me more( about (it|that|this|him|this topic|that topic))?", r"more( details| info| information)?",
        r"go on", r"continue", r"keep going", r"and (what else|then)", r"what else( is there| can you tell me)?",
        r"anything else( about (it|that|this|him))?", r"elaborate", r"can you elaborate( on (that|it|this))?", r"expand on (that|it|this)",
        r"(conta|diz|fala)( me)? mais( sobre (isso|isto|ele))?", r"mais (detalhes|informacao|informacoes)", r"continua", r"e (mais|que mais)",
        r"(dis|raconte|dites|racontez) m en plus", r"plus de (details|precisions|informations)", r"et (quoi )?d autre", r"developpe",
        r"بیشتر (توضیح بده|بگو)", r"(ادامه|ادامه بده)", r"دیگه چی", r"جزئیات بیشتر"]),
    ("CLARIFICATION", "clarify", [
        r"(what|huh|hm|hmm|eh|um|uh|and|so|well|why|how|this|that|it|the thing|that one|this one|the other (thing|one)|something|anything|stuff|about it|info|information|question|tell me|explain)",
        r"(o que|hein|isto|isso|e|entao|porque)", r"(quoi|hein|ca|cela|et|alors|pourquoi)", r"(چی|هان|این|اون|آن|خب|چرا|چطور)"]),
]
_RULES = [(intent, reply, re.compile(r"^(?:" + "|".join(_fold(p) for p in pats) + r")$")) for intent, reply, pats in RULES]
_WHY = {"why", "how", "porque", "pourquoi", "چرا", "چطور"}

# Questions that are clearly about the website's owner or content (retrieval, no classifier needed).
_SITE_RE = re.compile(_fold(
    r"\b(farhad|farhads|shadmand|t ?801|t ?802|cv|resume|curriculum|phd|thesis|doutoramento|doctorat|"
    r"publications?|publicacoes|blog|blogue|linkedin|github)\b|فرهاد|شادمند|رزومه|دکترا|وبلاگ"))
_HE_RE = re.compile(_fold(r"\b(he|his|him|ele|dele|lui|er)\b|(^| )او( |$)"))
_BLOG_RE = re.compile(_fold(r"\b(blog|blogue|post|posts|article|articles|artigo|artigos|lesson|lessons|aula|aulas|lecon|lecons|tutorial|wrote|written)\b|وبلاگ|مقاله|درس"))
_BLOG_STRONG_RE = re.compile(_fold(r"\b(blog|blogue|blog post|lesson|lessons|aula|aulas|lecon|lecons)\b|وبلاگ"))
_PROFILE_RE = re.compile(_fold(
    r"\b(farhad|shadmand|he|his|him|ele|dele|il|cv|resume|experience|experiencia|career|carreira|carriere|job|work|worked|"
    r"trabalhou|education|educacao|formacao|formation|study|studied|estudou|etudie|university|universidade|universite|"
    r"degree|phd|doutoramento|doctorat|skills|competencias|competences|projects?|projetos|projets|publications?|publicacoes|"
    r"papers?|contact|email|linkedin|github|hire|employment)\b|فرهاد|او|رزومه|تحصیل|دانشگاه|پروژه|مهارت|تجربه|سوابق"))
_ANAPHORA_RE = re.compile(_fold(
    r"\b(he|him|his|she|her|they|them|their|it|its|this|that|these|those|there|same|ele|dele|ela|dela|isso|isto|esse|essa|"
    r"este|esta|il|lui|elle|ca|cela|ce|cet|cette|ces|sa|son|ses|el|su|er|ihm|sein|seine|das|dies|suo|sua|questo|quello|"
    r"hij|zijn|hem|dat|dit)\b|(^| )(او|اون|این|آن|همین|همان|اینو|اونو)( |$)"))
_ELLIPSIS_RE = re.compile(_fold(r"^(and|what about|how about|e|e quanto|et|et pour|y|und|ed|و|درباره|راجع به) "))
_DEMONSTRATIVE_ANY = re.compile(_fold(r"\b(this|that|it|isso|isto|esse|essa|ca|cela|ce|cette)\b|(^| )(این|آن|همین|همان)( |$)"))
_HE_SUB = [(re.compile(r"\b(his)\b", re.I), "Farhad Shadmand's"), (re.compile(r"\b(he|him)\b", re.I), "Farhad Shadmand"),
           (re.compile(r"\b(dele)\b", re.I), "do Farhad"), (re.compile(r"\b(ele)\b", re.I), "o Farhad"),
           (re.compile(r"\b(il|lui)\b", re.I), "Farhad"), (re.compile(r"(^|\s)او(\s|$)"), r"\1فرهاد\2")]
_DEMONSTRATIVE_EN = re.compile(r"\b(?:this|that|the same) (?:topic|subject|area|field|project|work|paper|research)\b|\b(?:it|this|that)\b", re.I)


def _strip_frame(norm: str) -> tuple[str, bool]:
    """Remove leading greetings / 'please' and trailing 'please' / vocatives. Returns (rest, greeted)."""
    greeted = False
    rest = norm
    for _ in range(3):
        m = _GREET_RE.match(rest)
        if m:
            greeted, rest = True, rest[m.end():].strip()
            continue
        m = _POLITE_HEAD.match(rest)
        if m:
            rest = rest[m.end():].strip()
            continue
        break
    rest = _TAIL_RE.sub("", rest).strip()
    return rest, greeted


def _raw_rest(message: str, norm: str, rest: str) -> str:
    """The visitor's own text (case, punctuation) without the greeting / 'please' that _strip_frame removed."""
    words, kept = norm.split(), rest.split()
    if not kept or words == kept:
        return message.strip()
    lead = next((i for i in range(len(words) - len(kept) + 1) if words[i:i + len(kept)] == kept), 0)
    trail = len(words) - lead - len(kept)
    tokens = message.split()
    while lead > 0 and tokens:
        lead -= len(normalize(tokens.pop(0)).split())
    while trail > 0 and tokens:
        trail -= len(normalize(tokens.pop()).split())
    text = " ".join(tokens).strip(" ,;:-")
    return text or rest


def _rules(rest: str) -> tuple[str, str] | None:
    for intent, reply, rx in _RULES:
        if rx.match(rest):
            return intent, reply
    return None


# ---------------------------------------------------------------------------
# Stage B: semantic intent classification (cached example embeddings)
# ---------------------------------------------------------------------------
class _Examples:
    def __init__(self):
        data = _load("intents.json")
        self.texts, self.intents, self.replies, self.collections = [], [], [], []
        for group in data["groups"]:
            for text in group["texts"]:
                self.texts.append(text)
                self.intents.append(group["intent"])
                self.replies.append(group.get("reply"))
                self.collections.append(group.get("collection"))
        payload = json.dumps([self.texts, self.intents, self.replies, self.collections, config.EMBED_MODEL], ensure_ascii=False)
        self.hash = hashlib.sha256(payload.encode()).hexdigest()[:16]
        self.vectors: np.ndarray | None = None
        self.failed_at = 0.0

    def load(self) -> np.ndarray | None:
        if self.vectors is not None:
            return self.vectors
        if time.time() - self.failed_at < 120:        # do not retry an unavailable embedder on every message
            return None
        try:
            with np.load(VECTORS_PATH, allow_pickle=False) as npz:
                if str(npz["hash"]) == self.hash and npz["vectors"].shape == (len(self.texts), config.EMBED_DIM):
                    self.vectors = npz["vectors"].astype(np.float32)
                    return self.vectors
        except (OSError, KeyError, ValueError):
            pass
        try:
            self.vectors = self.build()
            return self.vectors
        except Exception as err:
            self.failed_at = time.time()
            log.warning("Semantic intent router unavailable (no cached vectors, embedder failed): %s", err)
            return None

    def build(self) -> np.ndarray:
        from .embed import embed_texts
        vectors = embed_texts(self.texts)
        try:
            np.savez_compressed(VECTORS_PATH, vectors=vectors, hash=np.array(self.hash))
        except OSError as err:          # read-only host: keep them in memory
            log.info("Could not cache intent vectors: %s", err)
        return vectors


EXAMPLES = _Examples()


def semantic_scores(vec: np.ndarray) -> list[tuple[str, float, str | None, str | None]]:
    """[(intent, best cosine, reply key of the nearest example, collection hint)], best intent first."""
    mat = EXAMPLES.load()
    if mat is None:
        return []
    sims = mat @ vec
    best: dict[str, tuple[float, str | None, str | None]] = {}
    for i in np.argsort(-sims):
        intent = EXAMPLES.intents[i]
        if intent not in best:
            best[intent] = (float(sims[i]), EXAMPLES.replies[i], EXAMPLES.collections[i])
    return sorted(((k, v[0], v[1], v[2]) for k, v in best.items()), key=lambda r: r[1], reverse=True)


# ---------------------------------------------------------------------------
# Stage C: LLM classifier output validation (the call itself is rag/answer.py:classify)
# ---------------------------------------------------------------------------
LLM_SCHEMA_KEYS = {"intent", "confidence", "requires_retrieval", "collection", "rewritten_query", "language",
                   "response_mode", "routing_method"}


def parse_llm_route(raw: str) -> dict:
    """Strictly validate the classifier's JSON. Raises ValueError on anything unexpected."""
    text = (raw or "").strip()
    text = re.sub(r"^```(?:json)?|```$", "", text, flags=re.M).strip()
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end <= start:
        raise ValueError("no JSON object")
    data = json.loads(text[start:end + 1])
    if not isinstance(data, dict):
        raise ValueError("not an object")
    unknown = set(data) - LLM_SCHEMA_KEYS
    if unknown:
        raise ValueError(f"unexpected keys {sorted(unknown)}")
    intent = data.get("intent")
    if intent not in INTENTS:
        raise ValueError(f"unsupported intent {intent!r}")
    conf = data.get("confidence")
    if isinstance(conf, bool) or not isinstance(conf, (int, float)) or not 0 <= conf <= 1:
        raise ValueError("confidence must be a number in [0, 1]")
    if "requires_retrieval" in data and not isinstance(data["requires_retrieval"], bool):
        raise ValueError("requires_retrieval must be a boolean")
    collection = data.get("collection")
    if collection not in (None, *COLLECTION_HINTS):
        raise ValueError(f"unsupported collection {collection!r}")
    rewritten = data.get("rewritten_query")
    if rewritten is not None and (not isinstance(rewritten, str) or len(rewritten) > 300):
        raise ValueError("rewritten_query must be a short string")
    lang = data.get("language")
    if lang is not None and (not isinstance(lang, str) or not re.fullmatch(r"[a-z]{2}", lang)):
        raise ValueError("language must be a two-letter code")
    mode = data.get("response_mode")
    if mode is not None and mode not in MODES:
        raise ValueError(f"unsupported response_mode {mode!r}")
    return {"intent": intent, "confidence": float(conf), "collection": collection,
            "rewritten_query": (rewritten or "").strip() or None, "language": lang}


# ---------------------------------------------------------------------------
# The route
# ---------------------------------------------------------------------------
@dataclass
class Route:
    intent: str
    confidence: float
    requires_retrieval: bool
    collection: str | None
    rewritten_query: str | None
    language: str
    response_mode: str
    routing_method: str
    reply_key: str | None = None
    ms: float = 0.0
    stages: list = field(default_factory=list)       # what each stage decided (debug panel / trajectory)
    vector: np.ndarray | None = field(default=None, repr=False)
    vector_text: str | None = None                   # the text `vector` embeds (reused by retrieval if equal)
    context_turn: int | None = None                  # earlier turn whose evidence a contextual reply reuses
    exclude_ids: list = field(default_factory=list)  # "tell me more": skip passages already shown

    def public(self) -> dict:
        return {"intent": self.intent, "confidence": round(self.confidence, 3),
                "requires_retrieval": self.requires_retrieval, "collection": self.collection or "all",
                "rewritten_query": self.rewritten_query, "language": self.language,
                "response_mode": self.response_mode, "routing_method": self.routing_method,
                "reply_key": self.reply_key, "classification_ms": round(self.ms, 1), "stages": self.stages}


def _collection_hint(text: str, semantic_hint: str | None = None) -> str | None:
    n = normalize(text)
    if _BLOG_RE.search(n):
        return "blog"
    if _PROFILE_RE.search(n):
        return "profile"
    return semantic_hint


def _content_terms(query: str) -> list[str]:
    from .retrieve import _terms
    return [t for t in _terms(query) if t not in ("farhad", "shadmand", "farhads")]


# Words that say *what kind* of fact is wanted, not the subject: "this topic" never means these.
_GENERIC = set("""study studied studies studying where education university universities degree degrees work worked working
job jobs live lives lived contact email phone address did does do farhad shadmand farhads background career experience
estudou estudar trabalhou trabalho onde etudie travaille travail ou""".split())


def topic_query(history, prev) -> str:
    """The latest earlier retrieval query with a real subject ('PhD research', 'watermarking'), for 'this topic'."""
    for turn in reversed(list(getattr(history, "turns", []) or [])):
        if turn.query and [t for t in _content_terms(turn.query) if t not in _GENERIC]:
            return turn.query
    return (prev.query or prev.user) if prev is not None else ""


def rewrite_followup(message: str, previous_query: str, lang: str) -> str:
    """Resolve pronouns and 'this topic' with the previous retrieval query (rule-based, no LLM)."""
    n = normalize(message)
    had_he = bool(_HE_RE.search(n))
    text = message.strip()
    for rx, repl in _HE_SUB:
        text = rx.sub(repl, text)
    topic = " ".join([t for t in _content_terms(previous_query) if t not in _GENERIC][:6]
                     or _content_terms(previous_query)[:6])
    if not topic:
        return text
    if lang == "en" and _DEMONSTRATIVE_EN.search(text):
        return _DEMONSTRATIVE_EN.sub(topic, text, count=1)
    if _DEMONSTRATIVE_ANY.search(n) or (_ELLIPSIS_RE.match(n) and not had_he):
        return f"{text} {topic}"
    return text


def _mode_for(intent: str, reply: str | None) -> str:
    if intent == "WEBSITE_QUERY":
        return "grounded_rag"
    if intent in ("CLARIFICATION", "OUT_OF_SCOPE"):
        return "clarification"
    if intent == "GENERAL_QUERY":
        return "direct_llm" if POLICY.get("allow_general_knowledge") else "clarification"
    if intent == "SMALL_TALK" and reply == "llm":
        return "direct_llm" if POLICY.get("allow_small_talk", True) else "template"
    return "template"


def route(message: str, lang_hint: str | None = None, history: "object | None" = None, llm_allowed: bool = True,
          embed_fn=None, llm_fn=None) -> Route:
    """Classify one message. history: the visitor's conversation.Session (or None).
    embed_fn(text) -> unit vector or None; llm_fn(message, history_text) -> raw JSON text (may raise)."""
    start = time.perf_counter()
    lang = detect_language(message, lang_hint)
    norm = normalize(message)
    rest, greeted = _strip_frame(norm)
    prev = history.last_evidence_turn() if history is not None and POLICY.get("enable_contextual_followups", True) else None
    stages: list[dict] = []

    def done(r: Route) -> Route:
        r.ms = (time.perf_counter() - start) * 1000
        r.stages = stages
        return _apply_context(r, message, rest, prev, history)

    # ---- Stage A: rules -------------------------------------------------------------------
    if not rest:
        intent, reply = ("GREETING", "greeting") if greeted else ("CLARIFICATION", "clarify")
        stages.append({"stage": "rules", "result": intent})
        return done(Route(intent, 1.0, False, None, None, lang, _mode_for(intent, reply), "rules", reply))
    hit = _rules(rest)
    if hit:
        intent, reply = hit
        stages.append({"stage": "rules", "result": intent, "reply": reply})
        return done(Route(intent, 1.0, False, None, None, lang, _mode_for(intent, reply), "rules", reply))
    query_text = _raw_rest(message, norm, rest)
    if _SITE_RE.search(rest) or _HE_RE.search(rest) or _BLOG_STRONG_RE.search(rest):
        stages.append({"stage": "rules", "result": "WEBSITE_QUERY", "reason": "names Farhad, the site or its blog"})
        return done(Route("WEBSITE_QUERY", 1.0, True, _collection_hint(rest), query_text, lang, "grounded_rag",
                          "rules"))
    stages.append({"stage": "rules", "result": None})

    # ---- Stage B: semantic ----------------------------------------------------------------
    vec = None
    scores: list = []
    if POLICY.get("enable_semantic_router", True) and embed_fn is not None:
        vec = embed_fn(query_text)
        scores = semantic_scores(vec) if vec is not None else []
    if scores:
        (top, sim, reply, coll), second = scores[0], (scores[1][1] if len(scores) > 1 else -1.0)
        margin = sim - second
        ok = sim >= POLICY["semantic_min_similarity"] and margin >= POLICY["semantic_min_margin"]
        stages.append({"stage": "semantic", "result": top, "similarity": round(sim, 3), "margin": round(margin, 3),
                       "runner_up": scores[1][0] if len(scores) > 1 else None, "accepted": ok})
        if ok:
            requires = top == "WEBSITE_QUERY"
            r = Route(top, sim, requires, _collection_hint(rest, coll) if requires else None,
                      query_text if requires else None, lang, _mode_for(top, reply), "semantic", reply)
            r.vector, r.vector_text = vec, query_text
            return done(r)
    else:
        stages.append({"stage": "semantic", "result": None, "reason": "disabled or embeddings unavailable"})

    # ---- Stage C: optional LLM classifier ------------------------------------------------
    if POLICY.get("enable_llm_router", True) and llm_allowed and llm_fn is not None:
        history_text = ""
        if prev is not None:
            history_text = f"Previous question: {prev.user[:200]}\nPrevious answer: {(prev.answer or '')[:300]}"
        t = time.perf_counter()
        try:
            parsed = parse_llm_route(llm_fn(message, history_text))
            stages.append({"stage": "llm", "result": parsed["intent"], "confidence": parsed["confidence"],
                           "ms": round((time.perf_counter() - t) * 1000)})
            if parsed["confidence"] >= POLICY["llm_router_min_confidence"]:
                intent = parsed["intent"]
                requires = intent == "WEBSITE_QUERY"
                reply = {"GREETING": "greeting", "AGENT_IDENTITY": "who", "AGENT_CAPABILITIES": "capabilities",
                         "OUT_OF_SCOPE": "out_of_scope", "CLARIFICATION": "clarify", "GENERAL_QUERY": "llm",
                         "SMALL_TALK": "llm", "FOLLOW_UP": "more"}.get(intent)
                lang_llm = parsed["language"] if parsed["language"] in LANGS else lang
                coll = parsed["collection"] if parsed["collection"] in ("profile", "blog") else None
                r = Route(intent, parsed["confidence"], requires, _collection_hint(rest, coll) if requires else None,
                          (parsed["rewritten_query"] or query_text) if requires or intent == "FOLLOW_UP" else None,
                          lang_llm, _mode_for(intent, reply), "llm", reply)
                if r.rewritten_query == query_text:
                    r.vector, r.vector_text = vec, query_text
                return done(r)
        except Exception as err:           # invalid JSON, unknown label, timeout, Space without /classify, ...
            stages.append({"stage": "llm", "result": None, "error": str(err)[:160],
                           "ms": round((time.perf_counter() - t) * 1000)})

    # ---- Fallback: retrieve, and let the evidence gate decide -------------------------------
    conf = scores[0][1] if scores else 0.0
    hint = scores[0][3] if scores and scores[0][0] == "WEBSITE_QUERY" else None
    r = Route("WEBSITE_QUERY", conf, True, _collection_hint(rest, hint), query_text, lang, "grounded_rag", "fallback")
    r.vector, r.vector_text = vec, query_text
    return done(r)


def _apply_context(r: Route, message: str, rest: str, prev, history=None) -> Route:
    """Conversation context: turn follow-ups into contextual replies or rewritten retrieval queries."""
    if not POLICY.get("enable_contextual_followups", True):
        if r.intent == "FOLLOW_UP":
            r.intent, r.reply_key, r.response_mode, r.requires_retrieval = "CLARIFICATION", "followup_none", "clarification", False
        return r
    if r.intent == "FOLLOW_UP" or (r.intent == "CLARIFICATION" and rest in _WHY):
        if prev is None:
            r.intent, r.reply_key, r.response_mode, r.requires_retrieval = "CLARIFICATION", "followup_none", "clarification", False
            r.rewritten_query = None
            return r
        r.intent = "FOLLOW_UP"
        if r.reply_key == "more":                       # new passages on the same subject
            r.requires_retrieval, r.response_mode = True, "grounded_rag"
            r.rewritten_query = prev.query or prev.user
            r.collection = _collection_hint(r.rewritten_query)
            r.exclude_ids = list(prev.source_ids)
        else:                                           # reword / simplify / translate the last answer
            r.requires_retrieval, r.response_mode, r.reply_key = False, "contextual", "reformulate"
            r.rewritten_query, r.collection = None, None
            r.context_turn = prev.id
        r.vector = None
        return r
    if prev is not None and r.intent in ("WEBSITE_QUERY", "CLARIFICATION"):
        n = normalize(message)
        own_terms = [t for t in _content_terms(message) if not _ANAPHORA_RE.fullmatch(t)]
        if (_ANAPHORA_RE.search(n) or _ELLIPSIS_RE.match(n)) and len(own_terms) <= 4:
            rewritten = rewrite_followup(r.rewritten_query or message, topic_query(history, prev), r.language)
            r.intent, r.requires_retrieval, r.response_mode = "FOLLOW_UP", True, "grounded_rag"
            r.routing_method += "+context"
            r.rewritten_query = rewritten
            r.collection = _collection_hint(rewritten) or r.collection
            if rewritten != r.vector_text:
                r.vector = None
    return r


def build_vectors() -> int:
    """(Re)compute the cached intent embeddings; returns the number of examples."""
    EXAMPLES.vectors = None
    EXAMPLES.failed_at = 0.0
    vectors = EXAMPLES.build()
    EXAMPLES.vectors = vectors
    return len(vectors)


def vectors_stale() -> bool:
    try:
        with np.load(VECTORS_PATH, allow_pickle=False) as npz:
            return str(npz["hash"]) != EXAMPLES.hash
    except (OSError, KeyError, ValueError):
        return True


if __name__ == "__main__":
    if sys.argv[1:] == ["--build"]:
        print(f"{build_vectors()} intent examples embedded -> {VECTORS_PATH}")
        sys.exit(0)
    from .embed import embed_query
    for msg in sys.argv[1:] or ["Hi, what is Farhad's research background?"]:
        r = route(msg, embed_fn=embed_query)
        print(json.dumps(r.public(), ensure_ascii=False, indent=2))
