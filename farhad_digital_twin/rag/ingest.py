"""Build T801's search index: read the website's text into SQLite.

    cd farhad_digital_twin
    .venv/bin/python -m rag.ingest            # full rebuild (keyword + semantic)
    .venv/bin/python -m rag.ingest --no-embed # keyword index only (fast, no model download)
    .venv/bin/python -m rag.ingest --check    # exit 1 if the index is out of date (writes nothing)
    .venv/bin/python -m rag.ingest --force    # rebuild even if nothing changed

Unchanged content is detected with a fingerprint stored in the index, so re-running is cheap.
On GitHub, .github/workflows/rebuild-index.yml runs this after every push that touches public/.

Collections
  profile  CV page (cv.html) and Projects page (my-projects.html + the project cards in my-projects.js)
  blog     blog posts (public/blog/post-N.txt) and every long-form post page under public/blog/<post>/

Each page's text is cut into chunks: blog 1500 characters with 150 overlap, profile (CV and
projects) 500 characters with 50 overlap (config.CHUNKING).
The index is written to a temporary file and swapped in at the end, so it can be
re-run at any time (even while the API is serving the old one).
"""

import argparse
import hashlib
import json
import re
import sqlite3
import subprocess
import sys
import time
from dataclasses import dataclass, field
from html.parser import HTMLParser
from pathlib import Path

from . import config

# Bump when the extraction or schema changes, so the next run rebuilds even if pages did not change.
INDEX_VERSION = 1

SCHEMA = f"""
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE chunks (
  id          INTEGER PRIMARY KEY,
  collection  TEXT NOT NULL,          -- 'profile' or 'blog'
  title       TEXT NOT NULL,          -- page (or project) title
  path        TEXT NOT NULL,          -- site path, e.g. /cv.html#experience
  url         TEXT NOT NULL,          -- absolute source URL
  chunk_index INTEGER NOT NULL,       -- position of the chunk within its page
  text        TEXT NOT NULL,
  anchors     TEXT NOT NULL DEFAULT '[]'  -- JSON [[offset in text, section id], ...] of sections starting inside
);
CREATE INDEX chunks_collection ON chunks(collection);
-- One embedding per ~450-character window of a chunk (empty with --no-embed).
CREATE TABLE chunk_vectors (
  id        INTEGER PRIMARY KEY,
  chunk_id  INTEGER NOT NULL REFERENCES chunks(id),
  embedding BLOB NOT NULL             -- float32[{config.EMBED_DIM}], unit length
);
CREATE INDEX chunk_vectors_chunk ON chunk_vectors(chunk_id);
-- Keyword search (BM25), kept in sync with chunks by the build.
CREATE VIRTUAL TABLE chunks_fts USING fts5(
  title, text, content='chunks', content_rowid='id',
  tokenize='porter unicode61 remove_diacritics 2'
);
"""
VEC_SCHEMA = f"""
-- Semantic search (sqlite-vec). rowid = chunk_vectors.id
CREATE VIRTUAL TABLE chunks_vec USING vec0(embedding float[{config.EMBED_DIM}], collection text, chunk_id integer);
"""


# --------------------------------------------------------------------------
# HTML -> plain text, remembering where each section (element with an id) starts
# --------------------------------------------------------------------------
SKIP_TAGS = {"head", "script", "style", "svg", "noscript", "template", "math", "nav", "footer",
             "select", "button", "canvas", "iframe", "video", "audio", "form", "dialog"}
VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta",
             "source", "track", "wbr", "param"}
BLOCK_TAGS = {"p", "div", "section", "article", "main", "header", "aside", "li", "ul", "ol",
              "table", "tr", "h1", "h2", "h3", "h4", "h5", "h6", "pre", "blockquote",
              "figure", "figcaption", "dl", "dt", "dd", "details", "summary", "br", "hr"}
ANCHOR_TAGS = {"section", "article", "h1", "h2", "h3", "h4"}
# Duplicates or navigation, not content (e.g. the CV's mobile copy of its sidebar).
SKIP_CLASSES = {"cv-sidebar-mobile", "chapter-nav", "sr-only", "visually-hidden", "site-nav",
                "avatar-fallback", "download-buttons", "back", "back-link"}


class TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.length = 0
        self.anchors: list[tuple[int, str]] = []
        self.skip: list[str] = []
        self.title = ""
        self.h1 = ""
        self._in_title = False
        self._in_h1 = False
        self._pre = 0

    def _emit(self, s: str):
        self.parts.append(s)
        self.length += len(s)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "title":
            self._in_title = True
        if self.skip:
            if tag == self.skip[-1] and tag not in VOID_TAGS:
                self.skip.append(tag)
            return
        hidden = (attrs.get("aria-hidden") == "true" or "hidden" in attrs
                  or bool(SKIP_CLASSES & set((attrs.get("class") or "").split())))
        if (tag in SKIP_TAGS or hidden) and tag not in VOID_TAGS:
            self.skip.append(tag)
            return
        if tag in ANCHOR_TAGS and attrs.get("id"):
            self.anchors.append((self.length, attrs["id"]))
        if tag == "pre":
            self._pre += 1
        if tag == "h1" and not self.h1:
            self._in_h1 = True
        elif self._in_h1:
            self.h1 += " "
        if tag in BLOCK_TAGS:
            self._emit("\n")
        elif tag in ("td", "th"):
            self._emit(" ")

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False
        if self.skip:
            if tag == self.skip[-1]:
                self.skip.pop()
            return
        if tag == "h1":
            self._in_h1 = False
        if tag == "pre":
            self._pre = max(0, self._pre - 1)
        if tag in BLOCK_TAGS:
            self._emit("\n")

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        if self.skip:
            return
        if not self._pre:
            data = re.sub(r"\s*\n\s*", " ", data)   # source line breaks are just spaces in HTML
        if self._in_h1:
            self.h1 += data
        self._emit(data)


def clean(text: str) -> str:
    lines = [re.sub(r"[ \t\r\f\v ]+", " ", line).strip() for line in text.split("\n")]
    # Runs of short lines (lists, contact details, skills) are joined with " · " to stay readable and compact.
    out, run = [], []
    for line in (l for l in lines if l):
        if len(line) < 60:
            run.append(line)
            continue
        if run:
            out.append(" · ".join(run))
            run = []
        out.append(line)
    if run:
        out.append(" · ".join(run))
    return "\n".join(out)


@dataclass
class Page:
    collection: str
    title: str
    path: str                     # site path without anchor
    text: str
    anchors: list = field(default_factory=list)   # [(offset in text, id)]


def html_page(file: Path, collection: str, path: str) -> Page:
    parser = TextExtractor()
    parser.feed(file.read_text(encoding="utf-8"))
    parser.close()
    raw = "".join(parser.parts)
    # Map anchor offsets from the raw text onto the cleaned text.
    text, anchors = "", []
    marks = sorted(parser.anchors) + [(len(raw), None)]
    prev = 0
    for offset, anchor in marks:
        piece = clean(raw[prev:offset])
        if piece:
            text += ("\n" if text else "") + piece
        if anchor:
            anchors.append((len(text) + (1 if text else 0), anchor))
        prev = offset
    h1 = " ".join(parser.h1.split())
    title = h1 or " ".join(parser.title.split()) or file.stem
    return Page(collection, title, path, text, anchors)


# --------------------------------------------------------------------------
# Sources
# --------------------------------------------------------------------------
def project_pages(site: Path) -> list[Page]:
    """Project cards are a JS array in my-projects.js; read it with Node."""
    script = r"""
const fs = require('fs');
const src = fs.readFileSync(process.argv[1], 'utf8');
const start = src.indexOf('var PROJECTS = [');
const end = src.indexOf('\n  ];', start);
if (start < 0 || end < 0) { console.error('PROJECTS array not found'); process.exit(1); }
const PROJECTS = eval(src.slice(start + 'var PROJECTS = '.length, end + 4));
console.log(JSON.stringify(PROJECTS));
"""
    try:
        out = subprocess.run(["node", "-e", script, str(site / "my-projects.js")],
                             capture_output=True, text=True, check=True).stdout
    except (OSError, subprocess.CalledProcessError) as err:
        sys.exit(f"Could not read the project cards with Node ({err}). Install Node.js and retry.")
    pages = []
    for p in json.loads(out):
        body = p.get("descriptionHtml") or p.get("description") or p.get("shortDescription") or ""
        extractor = TextExtractor()
        extractor.feed(body)
        parts = [p.get("title", ""), p.get("affiliation", ""), p.get("role", ""),
                 p.get("shortDescription", ""), clean("".join(extractor.parts))]
        story = p.get("story") or {}
        for key in ("problem", "complexity", "ownership", "approach", "obstacles", "persistence", "outcome"):
            text = (story.get(key) or {}).get("en")
            if text:
                parts.append(f"{key.capitalize()}: {text}")
        if p.get("tech"):
            parts.append("Technologies: " + ", ".join(p["tech"]))
        for link in p.get("links") or []:
            parts.append(f"Link: {link.get('label', '')}")
        text = "\n".join(x.strip() for x in parts if x and x.strip())
        pages.append(Page("profile", f"Project: {p.get('title', p['id'])}",
                          f"/my-projects.html#{p['id']}", text))
    return pages


def blog_post_pages(site: Path) -> list[Page]:
    pages, n = [], 1
    while (post := site / "blog" / f"post-{n}.txt").exists():
        lines = post.read_text(encoding="utf-8").splitlines()
        title, date = lines[0].strip(), (lines[1].strip() if len(lines) > 1 else "")
        rest = lines[2:]
        link = None
        if rest and rest[0].startswith("Link:"):
            link = rest[0][5:].strip()
            rest = rest[1:]
        path = "/" + link.lstrip("/") if link and not link.startswith("http") else "/blog.html"
        text = clean(f"{title}\nBlog post, {date}\n\n" + "\n".join(rest))
        pages.append(Page("blog", title, path, text))
        n += 1
    return pages


def blog_folder_pages(site: Path) -> list[Page]:
    pages = []
    for file in sorted((site / "blog").glob("*/**/*.html")):
        rel = file.relative_to(site).as_posix()
        path = "/" + (rel[: -len("index.html")] if rel.endswith("/index.html") else rel)
        page = html_page(file, "blog", path)
        if len(page.text) > 200:
            pages.append(page)
    return pages


def _titled(page: Page, title: str) -> Page:
    page.title = title
    return page


def collect_pages(site: Path) -> list[Page]:
    pages = [
        _titled(html_page(site / "cv.html", "profile", "/cv.html"), "CV — Farhad Shadmand"),
        html_page(site / "my-projects.html", "profile", "/my-projects.html"),
        *project_pages(site),
        *blog_post_pages(site),
        *blog_folder_pages(site),
    ]
    return [p for p in pages if p.text]


# --------------------------------------------------------------------------
# Chunking
# --------------------------------------------------------------------------
def chunk_text(text: str, size: int = config.CHUNK_SIZE, overlap: int = config.CHUNK_OVERLAP):
    """Yield (start offset, chunk) pairs; cuts at a paragraph, sentence or word break near the limit."""
    start, n = 0, len(text)
    while start < n:
        end = min(start + size, n)
        if end < n:
            window = text[start + size // 2:end]
            for sep in ("\n\n", "\n", ". ", " "):
                cut = window.rfind(sep)
                if cut != -1:
                    end = start + size // 2 + cut + len(sep)
                    break
        piece = text[start:end].strip()
        if piece:
            yield start, piece
        if end >= n:
            break
        nxt = max(end - overlap, start + 1)
        space = text.find(" ", nxt, end)          # start the overlap on a word boundary
        start = space + 1 if space != -1 else nxt


def chunk_page(page: Page):
    size, overlap = config.CHUNKING.get(page.collection, (config.CHUNK_SIZE, config.CHUNK_OVERLAP))
    for index, (offset, piece) in enumerate(chunk_text(page.text, size, overlap)):
        anchor = None
        for pos, name in page.anchors:
            if pos <= offset + 40:
                anchor = name
            else:
                break
        path = page.path if (anchor is None or "#" in page.path) else f"{page.path}#{anchor}"
        inside = [] if "#" in page.path else \
            [[pos - offset, name] for pos, name in page.anchors if offset + 40 < pos < offset + len(piece)]
        yield {"collection": page.collection, "title": page.title, "path": path,
               "url": config.SITE_URL + path, "chunk_index": index, "text": piece, "anchors": json.dumps(inside)}


# --------------------------------------------------------------------------
# Build
# --------------------------------------------------------------------------
def load_vec(conn: sqlite3.Connection) -> bool:
    try:
        import sqlite_vec
        conn.enable_load_extension(True)
        sqlite_vec.load(conn)
        conn.enable_load_extension(False)
        return True
    except Exception as err:  # extension missing or sqlite built without extension loading
        print(f"sqlite-vec not available ({err}); semantic search will use NumPy instead.")
        return False


def fingerprint(chunks: list[dict], embed: bool) -> str:
    """Hash of everything that ends up in the index, so an unchanged site is not rebuilt."""
    h = hashlib.sha256()
    h.update(f"{config.EMBED_MODEL if embed else ''}|{sorted(config.CHUNKING.items())}|{INDEX_VERSION}".encode())
    for c in chunks:
        for key in ("collection", "title", "path", "chunk_index", "text", "anchors"):
            h.update(b"\x1f" + str(c[key]).encode("utf-8"))
        h.update(b"\x1e")
    return h.hexdigest()


def stored_fingerprint(db_path: Path) -> str | None:
    if not db_path.exists():
        return None
    try:
        conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
        row = conn.execute("SELECT value FROM meta WHERE key = 'fingerprint'").fetchone()
        conn.close()
        return row[0] if row else None
    except sqlite3.Error:
        return None


def build(site: Path, db_path: Path, embed: bool = True, force: bool = False, check: bool = False) -> bool:
    """Rebuild the index if the site's content changed. Returns True if it was rebuilt (or, with
    check=True, would need rebuilding); False if it is already up to date. check=True never writes."""
    t0 = time.time()
    pages = collect_pages(site)
    chunks = [c for page in pages for c in chunk_page(page)]
    digest = fingerprint(chunks, embed)
    if not force and stored_fingerprint(db_path) == digest:
        print(f"Index is up to date ({len(chunks)} chunks, fingerprint {digest[:12]}); nothing to do.")
        return False
    if check:
        print(f"Index is OUT OF DATE: the site content changed ({len(chunks)} chunks). Run: python -m rag.ingest")
        return True
    print(f"{len(pages)} pages -> {len(chunks)} chunks "
          f"(profile {sum(c['collection'] == 'profile' for c in chunks)}, "
          f"blog {sum(c['collection'] == 'blog' for c in chunks)})")

    vectors, owner = None, []
    if embed:
        from .embed import embed_windows
        print(f"Embedding with {config.EMBED_MODEL} ...")
        vectors, owner = embed_windows([f"{c['title']}\n{c['text']}" for c in chunks])
        print(f"{len(owner)} window vectors")

    tmp = db_path.with_suffix(".tmp")
    tmp.unlink(missing_ok=True)
    conn = sqlite3.connect(tmp)
    conn.executescript(SCHEMA)
    has_vec = vectors is not None and load_vec(conn)
    if has_vec:
        conn.executescript(VEC_SCHEMA)
    for i, c in enumerate(chunks, start=1):
        conn.execute("INSERT INTO chunks VALUES (?,?,?,?,?,?,?,?)",
                     (i, c["collection"], c["title"], c["path"], c["url"], c["chunk_index"], c["text"], c["anchors"]))
    for vid, (vec, i) in enumerate(zip(vectors if vectors is not None else [], owner), start=1):
        blob = vec.tobytes()
        conn.execute("INSERT INTO chunk_vectors VALUES (?,?,?)", (vid, i + 1, blob))
        if has_vec:
            conn.execute("INSERT INTO chunks_vec(rowid, embedding, collection, chunk_id) VALUES (?,?,?,?)",
                         (vid, blob, chunks[i]["collection"], i + 1))
    conn.execute("INSERT INTO chunks_fts(chunks_fts) VALUES ('rebuild')")
    meta = {"built_at": time.strftime("%Y-%m-%dT%H:%M:%S"), "embed_model": config.EMBED_MODEL if embed else "",
            "chunking": {k: {"size": s, "overlap": o} for k, (s, o) in config.CHUNKING.items()}, "chunks": len(chunks),
            "fingerprint": digest}
    conn.executemany("INSERT INTO meta VALUES (?,?)", [(k, str(v)) for k, v in meta.items()])
    conn.commit()
    conn.execute("VACUUM")
    conn.close()
    tmp.replace(db_path)
    print(f"Wrote {db_path} ({db_path.stat().st_size / 1e6:.1f} MB) in {time.time() - t0:.0f}s")
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--site", type=Path, default=config.SITE_DIR, help="website folder (default: ../public)")
    parser.add_argument("--db", type=Path, default=config.DB_PATH, help="output SQLite file")
    parser.add_argument("--no-embed", action="store_true", help="skip embeddings (keyword search only)")
    parser.add_argument("--force", action="store_true", help="rebuild even if the content is unchanged")
    parser.add_argument("--check", action="store_true",
                        help="only report; exit code 1 if the index is out of date (writes nothing)")
    args = parser.parse_args()
    changed = build(args.site.resolve(), args.db.resolve(), embed=not args.no_embed, force=args.force, check=args.check)
    # The intent router's example embeddings (rag/intents.json -> rag/intent_vectors.npz) use the same model;
    # keep them in step so the Render host, which cannot load the model, finds them ready.
    from .router import build_vectors, vectors_stale, VECTORS_PATH
    stale = vectors_stale()
    if stale and args.check:
        print(f"Intent vectors are out of date: {VECTORS_PATH.name}")
        changed = True
    elif stale and not args.no_embed:
        print(f"{build_vectors()} intent examples embedded -> {VECTORS_PATH.name}")
    if args.check and changed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
