// GET  /api/cv-settings  -> { style, base, schedule, active, today }   (public: cv.html reads `style`)
// POST /api/cv-settings  { style }      sets the default style            (needs a /cv_panel login session)
//                        { schedule }   replaces the scheduled periods    (needs a /cv_panel login session)
//
// `style` is what visitors see today: the style of the first scheduled period that contains today
// (periods sorted by start date, both days included, Lisbon time), otherwise the default `base`.
//
// Bindings (Cloudflare Worker, wrangler.toml): KV namespace CV_SETTINGS.
// KV keys: "style" (default), "schedule" (JSON list of { style, from, to } with YYYY-MM-DD dates);
// login sessions are "session:<token>" (see worker/cv_panel.js).

const STYLES = ['blue', 'red', 'dune', 'avengers', 'christmas', 'newyear'];
const DEFAULT_STYLE = 'blue';
const MAX_PERIODS = 30;
const TIME_ZONE = 'Europe/Lisbon';
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

function sessionToken(request) {
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)cvp_session=([a-f0-9]{64})/);
  return m ? m[1] : null;
}

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date()); // YYYY-MM-DD

function validDate(s) {
  if (!DATE.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

function cleanSchedule(list) {
  if (!Array.isArray(list) || list.length > MAX_PERIODS) return null;
  const out = [];
  for (const p of list) {
    if (!p || !STYLES.includes(p.style) || !validDate(p.from) || !validDate(p.to) || p.from > p.to) return null;
    out.push({ style: p.style, from: p.from, to: p.to });
  }
  return out.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

async function readState(env) {
  let base = DEFAULT_STYLE;
  let schedule = [];
  if (env.CV_SETTINGS) {
    const [saved, sched] = await Promise.all([env.CV_SETTINGS.get('style'), env.CV_SETTINGS.get('schedule', 'json')]);
    if (STYLES.includes(saved)) base = saved;
    schedule = cleanSchedule(sched) || [];
  }
  const now = today();
  const active = schedule.find((p) => p.from <= now && now <= p.to) || null;
  return { style: active ? active.style : base, base, schedule, active, today: now, styles: STYLES };
}

export async function onRequestGet({ env }) {
  return json(await readState(env));
}

export async function onRequestPost({ request, env }) {
  if (!env.CV_SETTINGS) return json({ error: 'Storage is not set up (KV binding CV_SETTINGS missing).' }, 503);
  const token = sessionToken(request);
  if (!token || !(await env.CV_SETTINGS.get('session:' + token))) return json({ error: 'Not logged in.' }, 401);
  if (!(request.headers.get('content-type') || '').includes('application/json')) return json({ error: 'JSON expected.' }, 415);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad JSON.' }, 400); }
  if (!body || typeof body !== 'object') return json({ error: 'Bad request.' }, 400);

  if ('style' in body) {
    if (!STYLES.includes(body.style)) return json({ error: 'Unknown style.' }, 400);
    await env.CV_SETTINGS.put('style', body.style);
  }
  if ('schedule' in body) {
    const schedule = cleanSchedule(body.schedule);
    if (!schedule) return json({ error: 'Bad schedule: each period needs a style and a start date on or before the end date (at most ' + MAX_PERIODS + ').' }, 400);
    await env.CV_SETTINGS.put('schedule', JSON.stringify(schedule));
  }
  if (!('style' in body) && !('schedule' in body)) return json({ error: 'Nothing to save.' }, 400);
  return json({ ok: true, ...(await readState(env)) });
}
