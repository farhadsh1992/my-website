// GET  /api/settings/<page>  -> { looks: {web, mobile}, base: {web, mobile}, active: {web, mobile}, schedule, today,
//                                 styles, colors, … }   (public: the page applies looks.web or looks.mobile)
// POST /api/settings/<page>  { look: { size, style, color, mode? } }  (mode: auto | light | dark)  saves the default for 'web', 'mobile' or 'both'
//                                                               (needs a /panel login session, as every POST)
//                            { schedule }  replaces the scheduled periods [{ style, color, size, from, to }]
//                            { focus }     CV only: parts added to/removed from focus-area highlights (KV "focus:<page>")
//                            { visible }   pages with `toggle`: true shows the page to the public, false hides it (KV "visible:<page>" = "on"/"off")
//                            { download }  CV only: 'page' or 'pdf', what the Download CV button gives (KV "download:<page>")
//                            { content: { hidden, text } }  CV only: sections hidden from visitors and texts rewritten
//                                          in the panel (KV "content:<page>"; public/cv-content.js applies them)
//                            { content: { hidden, edits } }  My Projects: projects hidden from visitors and their texts,
//                                          keywords and links edited in the panel (public/my-projects.js applies them)
//                            { sections: { size, mode } }  CV only: 'scroll' (one long page) or 'pages' (one section at
//                                          a time, turned left/right) for 'web', 'mobile' or 'both' (KV "sections:<page>")
//                            { trace: true|false }  T-801 chatbot only: the vertical Trajectory strip beside the open chat on
//                                          computers, shown to visitors or not (KV "trace:t801" = on|off, default off)
//                            { compose: 'bar'|'box'|'inline' }  T-801 chatbot and AI Twin, how phones write a question:
//                                          the usual "Ask me" bar, a message box in the chat (the bar hides while the
//                                          keyboard is up), or the "Ask me" box and Send inside the chat after the last
//                                          message (KV "compose:<page>", default box; the older on/off = box/bar)
//                            { mnav: true|false }  CV only: the section menu on phones (☰ list + wheel of section names,
//                                          public/cv-mnav.js) shown to visitors or not (KV "mnav:<page>" = on|off)
// GET  /api/pages            -> { "<page>": true|false } for the pages with `toggle` (public: site.js hides menu links)
// /api/cv-settings is kept as another name for /api/settings/cv.
//
// Each page has a style + colour for computers ("web") and one for phones ("mobile", 640px and narrower).
// What visitors see today: the first scheduled period (sorted by start date, both days included, Lisbon time) that
// contains today and is for that size ('both', 'web' or 'mobile'), otherwise the saved default of that size.
//
// KV namespace CV_SETTINGS (wrangler.toml), keys per page: "look:<page>" = { web: {style, color, mode?}, mobile: {…} } and
// "schedule:<page>". The older "style:<page>"/"color:<page>" keys are read once through fromOld() until the first save.
// Login sessions: "session:<token>" (worker/session.js).
import { PAGES, SIZES, fromOld } from './pages.js';
import { checkSession } from './session.js';

const MAX_PERIODS = 30;
const TIME_ZONE = 'Europe/Lisbon';
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date()); // YYYY-MM-DD

function validDate(s) {
  if (!DATE.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

const validLook = (id, l) => !!l && PAGES[id].styles.includes(l.style) && PAGES[id].colors.includes(l.color) && (l.mode == null || MODES.includes(l.mode));
// Light/dark mode of a look: 'auto' = the visitor's ☀/🌙 choice, 'light' or 'dark' = always that one. Left out when not
// chosen yet; public/site-style.js then uses the style's natural mode (Pearl Glass light, the others the visitor's).
const MODES = ['auto', 'light', 'dark'];
const pick = (l) => (l.mode ? { style: l.style, color: l.color, mode: l.mode } : { style: l.style, color: l.color });

function cleanSchedule(id, list) {
  if (!Array.isArray(list) || list.length > MAX_PERIODS) return null;
  const out = [];
  for (let p of list) {
    if (p && !('color' in p)) { // a period saved before the Control Panel
      const l = fromOld(id, p.style);
      p = l ? { ...p, ...l, size: 'both' } : null;
    }
    const size = p && (p.size || 'both');
    if (!p || !validLook(id, p) || !['both', ...SIZES].includes(size) || !validDate(p.from) || !validDate(p.to) || p.from > p.to) return null;
    out.push({ ...pick(p), size, from: p.from, to: p.to });
  }
  return out.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

async function readBase(env, id) {
  const P = PAGES[id];
  const def = { style: P.styles[0], color: P.colors[0] };
  const saved = await env.CV_SETTINGS.get('look:' + id, 'json');
  if (saved) return Object.fromEntries(SIZES.map((s) => [s, validLook(id, saved[s]) ? pick(saved[s]) : def]));
  const [old, oldColor] = await Promise.all([env.CV_SETTINGS.get('style:' + id), env.CV_SETTINGS.get('color:' + id)]);
  const l = (old && fromOld(id, old, oldColor)) || def;
  return { web: l, mobile: l };
}

async function readState(env, id) {
  const P = PAGES[id];
  const now = today();
  const state = { page: id, today: now, styles: P.styles, colors: P.colors, schedule: [], base: null, looks: null, active: null };
  if (env.CV_SETTINGS && P.styles.length) {
    const [base, sched] = await Promise.all([readBase(env, id), env.CV_SETTINGS.get('schedule:' + id, 'json')]);
    state.base = base;
    state.schedule = cleanSchedule(id, sched) || [];
  } else if (P.styles.length) {
    const def = { style: P.styles[0], color: P.colors[0] };
    state.base = { web: def, mobile: def };
  }
  if (state.base) {
    state.active = {};
    state.looks = {};
    for (const size of SIZES) {
      const a = state.schedule.find((p) => p.from <= now && now <= p.to && (p.size === 'both' || p.size === size)) || null;
      state.active[size] = a;
      state.looks[size] = a ? pick(a) : state.base[size];
    }
  }
  const downloads = P.downloads;
  if (downloads) {
    const saved = env.CV_SETTINGS ? await env.CV_SETTINGS.get('download:' + id) : null;
    state.download = downloads.includes(saved) ? saved : downloads[0];
    state.downloads = downloads;
  }
  if (P.sections) state.sections = await readSections(env, id);
  if (P.trace) state.trace = (env.CV_SETTINGS ? await env.CV_SETTINGS.get('trace:' + id) : null) === 'on';
  if (P.compose) {
    const c = env.CV_SETTINGS ? await env.CV_SETTINGS.get('compose:' + id) : null;
    state.compose = c === 'off' || c === 'bar' ? 'bar' : c === 'inline' ? 'inline' : 'box';
  }
  if (P.mnav) state.mnav = (env.CV_SETTINGS ? await env.CV_SETTINGS.get('mnav:' + id) : null) !== 'off';
  if (P.content) {
    const clean = CLEAN_CONTENT[P.content];
    state.content = clean(env.CV_SETTINGS ? await env.CV_SETTINGS.get('content:' + id, 'json') : null) || clean({});
  }
  if (P.toggle) state.visible = await isVisible(env, id);
  if (P.banner) state.banner = await readBanner(env, id);
  if (P.portrait) state.portrait = await readPortrait(env, id);
  if (P.heroMedia) state.heroMedia = await readHeroMedia(env, id);
  if (P.focus) {
    const saved = env.CV_SETTINGS ? await env.CV_SETTINGS.get('focus:' + id, 'json') : null;
    state.focus = cleanFocus(saved) || {};
  }
  return state;
}

// Pages with `toggle` can be hidden in the panel: those with `shown` (CV, My Projects, Blog, AI Twin) are public
// until switched off (KV "visible:<page>" = "off"), the others (Researcher, Image Gallery) hidden until switched on.
export async function isVisible(env, id) {
  if (!PAGES[id] || !PAGES[id].toggle) return true;
  const v = env.CV_SETTINGS ? await env.CV_SETTINGS.get('visible:' + id) : null;
  return PAGES[id].shown ? v !== 'off' : v === 'on';
}

export async function onRequestPages({ env }) {
  const ids = Object.keys(PAGES).filter((id) => PAGES[id].toggle);
  const out = {};
  await Promise.all(ids.map(async (id) => { out[id] = await isVisible(env, id); }));
  return json(out);
}

// { "<focus area>": { add: [part ids], remove: [part ids] } }: the CV's highlight changes made in the panel.
function cleanFocus(f) {
  if (!f || typeof f !== 'object' || Array.isArray(f)) return null;
  const keys = Object.keys(f);
  if (keys.length > 40) return null;
  const ids = (l) => Array.isArray(l) && l.length <= 300 && l.every((x) => typeof x === 'string' && /^[a-z0-9]{1,16}$/.test(x));
  const out = {};
  for (const k of keys) {
    const v = f[k];
    if (k.length > 60 || !v || typeof v !== 'object' || !ids(v.add || []) || !ids(v.remove || [])) return null;
    const add = [...new Set(v.add || [])], remove = [...new Set(v.remove || [])];
    if (add.length || remove.length) out[k] = { add, remove };
  }
  return out;
}

export async function onRequestGet({ env, page }) {
  if (!PAGES[page]) return json({ error: 'Unknown page.' }, 404);
  return json(await readState(env, page));
}

export async function onRequestPost({ request, env, page }) {
  if (!PAGES[page]) return json({ error: 'Unknown page.' }, 404);
  const P = PAGES[page];
  if (!env.CV_SETTINGS) return json({ error: 'Storage is not set up (KV binding CV_SETTINGS missing).' }, 503);
  if (!(await checkSession(request, env))) return json({ error: 'Not logged in (the panel locked itself).' }, 401);
  if (!(request.headers.get('content-type') || '').includes('application/json')) return json({ error: 'JSON expected.' }, 415);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad JSON.' }, 400); }
  if (!body || typeof body !== 'object') return json({ error: 'Bad request.' }, 400);

  if (!P.styles.length && ('look' in body || 'schedule' in body)) return json({ error: 'No style is built for this page yet.' }, 400);
  if ('focus' in body) {
    if (!P.focus) return json({ error: 'This page has no focus areas.' }, 400);
    const focus = cleanFocus(body.focus);
    if (!focus) return json({ error: 'Bad focus changes.' }, 400);
    await env.CV_SETTINGS.put('focus:' + page, JSON.stringify(focus));
  }
  if ('visible' in body) {
    if (!P.toggle) return json({ error: 'This page cannot be hidden.' }, 400);
    if (typeof body.visible !== 'boolean') return json({ error: 'visible must be true or false.' }, 400);
    await env.CV_SETTINGS.put('visible:' + page, body.visible ? 'on' : 'off');
  }
  if ('download' in body) {
    const downloads = P.downloads || [];
    if (!downloads.includes(body.download)) return json({ error: 'Unknown download choice.' }, 400);
    await env.CV_SETTINGS.put('download:' + page, body.download);
  }
  if ('content' in body) {
    if (!P.content) return json({ error: 'This page has no editable content.' }, 400);
    const c = CLEAN_CONTENT[P.content](body.content);
    if (!c) return json({ error: 'Bad content: unknown parts, or more than ' + MAX_TEXTS + ' texts, or a text over ' + MAX_TEXT + ' characters.' }, 400);
    await env.CV_SETTINGS.put('content:' + page, JSON.stringify(c));
  }
  if ('sections' in body) {
    if (!P.sections) return json({ error: 'This page has no section modes.' }, 400);
    const x = body.sections || {};
    const sizes = x.size === 'both' ? SIZES : SIZES.includes(x.size) ? [x.size] : null;
    if (!sizes || !SECTION_MODES.includes(x.mode)) return json({ error: 'sections needs a size (web, mobile or both) and a mode (scroll or pages).' }, 400);
    const cur = await readSections(env, page);
    for (const z of sizes) cur[z] = x.mode;
    await env.CV_SETTINGS.put('sections:' + page, JSON.stringify(cur));
  }
  if ('trace' in body) {
    if (!P.trace) return json({ error: 'This page has no Trajectory strip.' }, 400);
    if (typeof body.trace !== 'boolean') return json({ error: 'trace needs true or false.' }, 400);
    await env.CV_SETTINGS.put('trace:' + page, body.trace ? 'on' : 'off');
  }
  if ('compose' in body) {
    if (!P.compose) return json({ error: 'This page has no chat.' }, 400);
    const c = body.compose === true ? 'box' : body.compose === false ? 'bar' : body.compose;
    if (!['bar', 'box', 'inline'].includes(c)) return json({ error: 'compose needs bar, box or inline.' }, 400);
    await env.CV_SETTINGS.put('compose:' + page, c);
  }
  if ('mnav' in body) {
    if (!P.mnav) return json({ error: 'This page has no section menu.' }, 400);
    if (typeof body.mnav !== 'boolean') return json({ error: 'mnav needs true or false.' }, 400);
    await env.CV_SETTINGS.put('mnav:' + page, body.mnav ? 'on' : 'off');
  }
  if ('look' in body) {
    const l = body.look || {};
    const sizes = l.size === 'both' ? SIZES : SIZES.includes(l.size) ? [l.size] : null;
    if (!sizes) return json({ error: 'size must be web, mobile or both.' }, 400);
    if (!validLook(page, l)) return json({ error: 'That style or colour is not built for this page yet.' }, 400);
    const base = await readBase(env, page);
    for (const s of sizes) base[s] = pick(l);
    await env.CV_SETTINGS.put('look:' + page, JSON.stringify(base));
  }
  if ('heroMedia' in body) {
    if (!P.heroMedia) return json({ error: 'This page has no hero picture.' }, 400);
    const x = cleanHeroMedia(body.heroMedia);
    if (!x) return json({ error: 'heroMedia needs show (true or false) and skip (project ids).' }, 400);
    await env.CV_SETTINGS.put('heromedia:' + page, JSON.stringify(x));
  }
  if ('portrait' in body) {
    if (!P.portrait) return json({ error: 'This page has no portrait.' }, 400);
    const x = cleanPortrait(body.portrait);
    if (!x) return json({ error: 'portrait needs show (true or false) and src (an uploaded image, or null for the original).' }, 400);
    const before = await readPortrait(env, page);
    await env.CV_SETTINGS.put('portrait:' + page, JSON.stringify(x));
    // a replaced upload is deleted, unless the Image Gallery uses it too
    if (before.src && before.src !== x.src) {
      const list = (await env.CV_SETTINGS.get('gallery:list', 'json')) || [];
      if (!list.some((g) => g && g.src === before.src)) await env.CV_SETTINGS.delete('gimg:' + before.src.split('/').pop());
    }
  }
  if ('banner' in body) {
    if (!P.banner) return json({ error: 'This page has no banner.' }, 400);
    const b = cleanBanner(body.banner);
    if (!b) return json({ error: 'banner needs bar and autoplay (true or false) and at least one animation (flags, physics, dl).' }, 400);
    await env.CV_SETTINGS.put('banner:' + page, JSON.stringify(b));
  }
  if ('schedule' in body) {
    const schedule = cleanSchedule(page, body.schedule);
    if (!schedule) return json({ error: 'Bad schedule: each period needs a built style and colour, a size, and a start date on or before the end date (at most ' + MAX_PERIODS + ').' }, 400);
    await env.CV_SETTINGS.put('schedule:' + page, JSON.stringify(schedule));
  }
  if (!['look', 'schedule', 'download', 'focus', 'visible', 'sections', 'mnav', 'trace', 'compose', 'content', 'banner', 'portrait', 'heroMedia'].some((k) => k in body)) return json({ error: 'Nothing to save.' }, 400);
  return json({ ok: true, ...(await readState(env, page)) });
}

// Researcher portrait (KV "portrait:<page>"): show = shown to visitors, src = an image uploaded in the panel
// (/gallery-img/<id>, stored by worker/gallery.js) or null for the original assets/images/researcher-portrait.webp.
const PORTRAIT_SRC = /^\/gallery-img\/[a-f0-9]{24}$/;
function cleanPortrait(x) {
  if (!x || typeof x !== 'object' || typeof x.show !== 'boolean') return null;
  if (x.src !== null && x.src !== undefined && !(typeof x.src === 'string' && PORTRAIT_SRC.test(x.src))) return null;
  return { show: x.show, src: x.src || null };
}
async function readPortrait(env, id) {
  const saved = env.CV_SETTINGS ? await env.CV_SETTINGS.get('portrait:' + id, 'json') : null;
  return cleanPortrait(saved) || { show: true, src: null };
}

// My Projects hero picture (KV "heromedia:<page>"): show = the Cinema, Cinema 2 and Studio Masonry styles show a
// random project's card picture (image, GIF or video) in the hero (public/my-projects.js); skip = projects left out
// of that random pick (the card bar's "Top picture" button in the panel).
function cleanHeroMedia(x) {
  if (!x || typeof x !== 'object' || typeof x.show !== 'boolean') return null;
  const skip = Array.isArray(x.skip) ? [...new Set(x.skip)] : [];
  if (skip.length > 100 || !skip.every((id) => typeof id === 'string' && /^[a-z0-9-]{1,40}$/.test(id))) return null;
  return { show: x.show, skip };
}
async function readHeroMedia(env, id) {
  const saved = env.CV_SETTINGS ? await env.CV_SETTINGS.get('heromedia:' + id, 'json') : null;
  return cleanHeroMedia(saved) || { show: true, skip: [] };
}

// Blog banner (KV "banner:<page>"): bar = show the Flags / Physics / Deep learning / Play bar to visitors,
// autoplay = the animation plays by itself, topics = the animations a visitor can get (one picked at random).
const BANNER_TOPICS = ['flags', 'physics', 'dl'];
function cleanBanner(b) {
  if (!b || typeof b !== 'object' || typeof b.bar !== 'boolean' || typeof b.autoplay !== 'boolean' || !Array.isArray(b.topics)) return null;
  const topics = BANNER_TOPICS.filter((t) => b.topics.includes(t));
  if (!topics.length || b.topics.some((t) => !BANNER_TOPICS.includes(t))) return null;
  return { bar: b.bar, autoplay: b.autoplay, topics };
}
async function readBanner(env, id) {
  const saved = env.CV_SETTINGS ? await env.CV_SETTINGS.get('banner:' + id, 'json') : null;
  return cleanBanner(saved) || { bar: true, autoplay: true, topics: BANNER_TOPICS.slice() };
}

// CV: whether the sections scroll (one long page) or turn as pages, per size (KV "sections:<page>").
const SECTION_MODES = ['scroll', 'pages'];
async function readSections(env, id) {
  const saved = env.CV_SETTINGS ? await env.CV_SETTINGS.get('sections:' + id, 'json') : null;
  const out = {};
  for (const z of SIZES) out[z] = saved && SECTION_MODES.includes(saved[z]) ? saved[z] : 'scroll';
  return out;
}

// Researcher content edited in the panel (public/pf-content.js): { hidden: [hero|areas|research], text: like the CV,
// rows: { removed: [area row ids], added: [{ area, date, focus, work }] } } — the Main research areas table.
const RESEARCHER_SECTIONS = ['hero', 'areas', 'research'];
function cleanResearcherContent(c) {
  if (!c || typeof c !== 'object') return null;
  const base = cleanContent({ text: c.text });
  if (!base) return null;
  const hidden = Array.isArray(c.hidden) ? [...new Set(c.hidden)] : [];
  if (hidden.some((x) => !RESEARCHER_SECTIONS.includes(x))) return null;
  const r = c.rows && typeof c.rows === 'object' ? c.rows : {};
  const removed = Array.isArray(r.removed) ? [...new Set(r.removed)] : [];
  if (removed.length > 50 || removed.some((x) => typeof x !== 'string' || !/^[a-z0-9]{1,13}$/.test(x))) return null;
  const added = Array.isArray(r.added) ? r.added : [];
  if (added.length > 30) return null;
  const rows = [];
  for (const a of added) {
    if (!a || typeof a !== 'object') return null;
    const row = {};
    for (const k of ['area', 'date', 'focus', 'work']) {
      if (a[k] !== undefined && typeof a[k] !== 'string') return null;
      row[k] = (a[k] || '').trim().slice(0, k === 'date' ? 60 : 800);
    }
    if (!row.area) return null;
    rows.push(row);
  }
  return { hidden, text: base.text, rows: { removed, added: rows } };
}

// CV content edited in the panel: { hidden: [section ids], text: { <part id>: { <lang>|all: text } } }.
const CV_SECTION_IDS = ['about', 'contacts', 'experience', 'skills', 'languages', 'education', 'patents', 'publications', 'projects'];
const TEXT_KEYS = ['all', 'en', 'pt', 'nl', 'de', 'fr', 'it', 'es'];
const MAX_TEXTS = 2000, MAX_TEXT = 5000;
function cleanContent(c) {
  if (!c || typeof c !== 'object') return null;
  const hidden = Array.isArray(c.hidden) ? [...new Set(c.hidden)].filter((x) => CV_SECTION_IDS.includes(x)) : [];
  if (Array.isArray(c.hidden) && hidden.length !== new Set(c.hidden).size) return null;
  const text = {};
  const src = c.text && typeof c.text === 'object' ? c.text : {};
  const ids = Object.keys(src);
  if (ids.length > MAX_TEXTS) return null;
  for (const id of ids) {
    if (!/^[a-z0-9]{1,13}$/.test(id) || !src[id] || typeof src[id] !== 'object') return null;
    const one = {};
    for (const [k, v] of Object.entries(src[id])) {
      if (!TEXT_KEYS.includes(k) || typeof v !== 'string' || v.length > MAX_TEXT) return null;
      one[k] = v;
    }
    if (Object.keys(one).length) text[id] = one;
  }
  return { hidden, text };
}

// My Projects edited in the panel: { hidden: [project ids], edits: { <id>: { title, short, story: { <part>: { <lang>: text } },
// keywords: [text], links: [{ label, url }], pos: 'X% Y%', heroPos: 'X% Y%' } } }. Texts are shown with textContent; links only http(s) or
// site paths; pos / heroPos = CSS object-position of the card picture / of the top picture (✥ Move in the panel).
const STORY_PARTS = ['problem', 'complexity', 'ownership', 'approach', 'obstacles', 'persistence', 'outcome'];
const LANG_KEYS = ['en', 'pt', 'nl', 'de', 'fr', 'it', 'es'];
const PROJECT_ID = /^[a-z0-9-]{1,40}$/;
const str = (v, max = MAX_TEXT) => typeof v === 'string' && v.length <= max;
const okUrl = (u) => str(u, 500) && /^(https?:\/\/|\/|#|[a-z0-9][a-z0-9._~\/#?=&%-]*$)/i.test(u);
function cleanProjectsContent(c) {
  if (!c || typeof c !== 'object') return null;
  const hidden = Array.isArray(c.hidden) ? [...new Set(c.hidden)] : [];
  if (hidden.length > 100 || !hidden.every((x) => PROJECT_ID.test(x))) return null;
  const src = c.edits && typeof c.edits === 'object' ? c.edits : {};
  if (Object.keys(src).length > 100) return null;
  const edits = {};
  for (const [id, e] of Object.entries(src)) {
    if (!PROJECT_ID.test(id) || !e || typeof e !== 'object') return null;
    const out = {};
    if ('title' in e) { if (!str(e.title, 200)) return null; out.title = e.title; }
    if ('short' in e) { if (!str(e.short, 1000)) return null; out.short = e.short; }
    if ('story' in e) {
      if (!e.story || typeof e.story !== 'object') return null;
      const story = {};
      for (const [k, langs] of Object.entries(e.story)) {
        if (!STORY_PARTS.includes(k) || !langs || typeof langs !== 'object') return null;
        const one = {};
        for (const [l, t] of Object.entries(langs)) { if (!LANG_KEYS.includes(l) || !str(t)) return null; one[l] = t; }
        if (Object.keys(one).length) story[k] = one;
      }
      if (Object.keys(story).length) out.story = story;
    }
    if ('keywords' in e) {
      if (!Array.isArray(e.keywords) || e.keywords.length > 40 || !e.keywords.every((k) => str(k, 80))) return null;
      out.keywords = e.keywords;
    }
    if ('links' in e) {
      if (!Array.isArray(e.links) || e.links.length > 20) return null;
      if (!e.links.every((l) => l && str(l.label, 200) && okUrl(l.url))) return null;
      out.links = e.links.map((l) => ({ label: l.label, url: l.url }));
    }
    for (const k of ['pos', 'heroPos']) {
      if (!(k in e)) continue;
      const m = typeof e[k] === 'string' && /^(\d{1,3})% (\d{1,3})%$/.exec(e[k]);
      if (!m || +m[1] > 100 || +m[2] > 100) return null;
      out[k] = e[k];
    }
    if (Object.keys(out).length) edits[id] = out;
  }
  return { hidden, edits };
}
const CLEAN_CONTENT = { cv: (c) => cleanContent(c || {}), projects: cleanProjectsContent, researcher: (c) => cleanResearcherContent(c || {}) };
