// GET  /api/settings/<page>  -> { style, base, schedule, active, today, styles }   (public: the page reads `style`)
// POST /api/settings/<page>  { style }     sets the page's default style        (needs a /panel login session)
//                            { schedule }  replaces the scheduled periods       (needs a /panel login session)
// /api/cv-settings is kept as another name for /api/settings/cv.
//
// `style` is what visitors see today: the style of the first scheduled period that contains today
// (periods sorted by start date, both days included, Lisbon time), otherwise the default `base`.
//
// KV namespace CV_SETTINGS (wrangler.toml), keys per page: "style:<page>" and "schedule:<page>"
// (JSON list of { style, from, to }, YYYY-MM-DD). Login sessions: "session:<token>" (worker/panel.js).
import { PAGES } from './pages.js';

const MAX_PERIODS = 30;
const TIME_ZONE = 'Europe/Lisbon';
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

export function sessionToken(request) {
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)cvp_session=([a-f0-9]{64})/);
  return m ? m[1] : null;
}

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
  return { page: id, style: active ? active.style : base, base, schedule, active, today: now, styles };
}

export async function onRequestGet({ env, page }) {
  if (!PAGES[page]) return json({ error: 'Unknown page.' }, 404);
  return json(await readState(env, page));
}

export async function onRequestPost({ request, env, page }) {
  if (!PAGES[page]) return json({ error: 'Unknown page.' }, 404);
  const styles = PAGES[page].styles;
  if (!env.CV_SETTINGS) return json({ error: 'Storage is not set up (KV binding CV_SETTINGS missing).' }, 503);
  const token = sessionToken(request);
  if (!token || !(await env.CV_SETTINGS.get('session:' + token))) return json({ error: 'Not logged in.' }, 401);
  if (!(request.headers.get('content-type') || '').includes('application/json')) return json({ error: 'JSON expected.' }, 415);
  if (!styles.length) return json({ error: 'This page has no colour styles.' }, 400);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad JSON.' }, 400); }
  if (!body || typeof body !== 'object') return json({ error: 'Bad request.' }, 400);

  if ('style' in body) {
    if (!styles.includes(body.style)) return json({ error: 'Unknown style.' }, 400);
    await env.CV_SETTINGS.put('style:' + page, body.style);
  }
  if ('schedule' in body) {
    const schedule = cleanSchedule(body.schedule, styles);
    if (!schedule) return json({ error: 'Bad schedule: each period needs a style and a start date on or before the end date (at most ' + MAX_PERIODS + ').' }, 400);
    await env.CV_SETTINGS.put('schedule:' + page, JSON.stringify(schedule));
  }
  if (!('style' in body) && !('schedule' in body)) return json({ error: 'Nothing to save.' }, 400);
  return json({ ok: true, ...(await readState(env, page)) });
}
