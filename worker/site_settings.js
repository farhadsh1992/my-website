// GET  /api/settings/<page>  -> { style, base, schedule, active, today, styles }   (public: the page reads `style`)
// POST /api/settings/<page>  { style }     sets the page's default style        (needs a /panel login session)
//                            { schedule }  replaces the scheduled periods       (needs a /panel login session)
//                            { focus }     CV only: parts added to/removed from focus-area highlights (KV "focus:<page>")
//                            { visible }   pages with `toggle`: true shows the page to the public (KV "visible:<page>" = "on")
//                            { color }     pages with `colors`: the colour palette (KV "color:<page>")
//                            { download }  CV only: 'page' or 'pdf', what the Download CV button gives (KV "download:<page>")
// GET  /api/pages            -> { "<page>": true|false } for the pages with `toggle` (public: site.js hides menu links)
// /api/cv-settings is kept as another name for /api/settings/cv.
//
// `style` is what visitors see today: the style of the first scheduled period that contains today
// (periods sorted by start date, both days included, Lisbon time), otherwise the default `base`.
//
// KV namespace CV_SETTINGS (wrangler.toml), keys per page: "style:<page>" and "schedule:<page>"
// (JSON list of { style, from, to }, YYYY-MM-DD). Login sessions: "session:<token>" (worker/session.js).
import { PAGES } from './pages.js';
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

function cleanSchedule(list, styles) {
  if (!Array.isArray(list) || list.length > MAX_PERIODS) return null;
  const out = [];
  for (const p of list) {
    if (!p || !styles.includes(p.style) || !validDate(p.from) || !validDate(p.to) || p.from > p.to) return null;
    out.push({ style: p.style, from: p.from, to: p.to });
  }
  return out.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

async function readState(env, id) {
  const styles = PAGES[id].styles;
  let base = styles[0] || null;
  let schedule = [];
  if (env.CV_SETTINGS && styles.length) {
    const [saved, sched] = await Promise.all([env.CV_SETTINGS.get('style:' + id), env.CV_SETTINGS.get('schedule:' + id, 'json')]);
    if (styles.includes(saved)) base = saved;
    schedule = cleanSchedule(sched, styles) || [];
  }
  const now = today();
  const active = schedule.find((p) => p.from <= now && now <= p.to) || null;
  const state = { page: id, style: active ? active.style : base, base, schedule, active, today: now, styles };
  const downloads = PAGES[id].downloads;
  if (downloads) {
    const saved = env.CV_SETTINGS ? await env.CV_SETTINGS.get('download:' + id) : null;
    state.download = downloads.includes(saved) ? saved : downloads[0];
    state.downloads = downloads;
  }
  if (PAGES[id].toggle) state.visible = await isVisible(env, id);
  const colors = PAGES[id].colors;
  if (colors) {
    const saved = env.CV_SETTINGS ? await env.CV_SETTINGS.get('color:' + id) : null;
    state.color = colors.includes(saved) ? saved : colors[0];
    state.colors = colors;
  }
  if (PAGES[id].focus) {
    const saved = env.CV_SETTINGS ? await env.CV_SETTINGS.get('focus:' + id, 'json') : null;
    state.focus = cleanFocus(saved) || {};
  }
  return state;
}

// Pages with `toggle` are hidden until switched on in the panel.
export async function isVisible(env, id) {
  if (!PAGES[id] || !PAGES[id].toggle) return true;
  return !!env.CV_SETTINGS && (await env.CV_SETTINGS.get('visible:' + id)) === 'on';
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
  const styles = PAGES[page].styles;
  if (!env.CV_SETTINGS) return json({ error: 'Storage is not set up (KV binding CV_SETTINGS missing).' }, 503);
  if (!(await checkSession(request, env))) return json({ error: 'Not logged in (the panel locked itself).' }, 401);
  if (!(request.headers.get('content-type') || '').includes('application/json')) return json({ error: 'JSON expected.' }, 415);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad JSON.' }, 400); }
  if (!body || typeof body !== 'object') return json({ error: 'Bad request.' }, 400);

  if (!styles.length && ('style' in body || 'schedule' in body)) return json({ error: 'This page has no colour styles.' }, 400);
  if ('focus' in body) {
    if (!PAGES[page].focus) return json({ error: 'This page has no focus areas.' }, 400);
    const focus = cleanFocus(body.focus);
    if (!focus) return json({ error: 'Bad focus changes.' }, 400);
    await env.CV_SETTINGS.put('focus:' + page, JSON.stringify(focus));
  }
  if ('visible' in body) {
    if (!PAGES[page].toggle) return json({ error: 'This page cannot be hidden.' }, 400);
    if (typeof body.visible !== 'boolean') return json({ error: 'visible must be true or false.' }, 400);
    await env.CV_SETTINGS.put('visible:' + page, body.visible ? 'on' : 'off');
  }
  if ('color' in body) {
    const colors = PAGES[page].colors || [];
    if (!colors.includes(body.color)) return json({ error: 'Unknown colour.' }, 400);
    await env.CV_SETTINGS.put('color:' + page, body.color);
  }
  if ('download' in body) {
    const downloads = PAGES[page].downloads || [];
    if (!downloads.includes(body.download)) return json({ error: 'Unknown download choice.' }, 400);
    await env.CV_SETTINGS.put('download:' + page, body.download);
  }
  if ('style' in body) {
    if (!styles.includes(body.style)) return json({ error: 'Unknown style.' }, 400);
    await env.CV_SETTINGS.put('style:' + page, body.style);
  }
  if ('schedule' in body) {
    const schedule = cleanSchedule(body.schedule, styles);
    if (!schedule) return json({ error: 'Bad schedule: each period needs a style and a start date on or before the end date (at most ' + MAX_PERIODS + ').' }, 400);
    await env.CV_SETTINGS.put('schedule:' + page, JSON.stringify(schedule));
  }
  if (!['style', 'schedule', 'download', 'focus', 'visible', 'color'].some((k) => k in body)) return json({ error: 'Nothing to save.' }, 400);
  return json({ ok: true, ...(await readState(env, page)) });
}
