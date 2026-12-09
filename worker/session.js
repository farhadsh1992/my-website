// Panel login sessions with auto-lock.
//
// A session ends after `lock minutes` without activity (default 10, set in the panel, KV key "lock-minutes").
// KV "session:<token>" holds { t: last activity in ms }, with a TTL of the lock time, so an idle session is
// gone from KV even when no page is open. The panel pages (public/panel-lock.js) report activity at most every
// two minutes through GET /api/panel/session, and lock themselves (?logout) when the user has been idle that long.
//
// GET  /api/panel/session                -> { minutes, left }  and counts as activity   (401 if locked)
// POST /api/panel/session { minutes }    -> saves the auto-lock time                     (needs a session)
export const LOCK_CHOICES = [1, 2, 5, 10, 15, 30, 60];
export const DEFAULT_LOCK = 10;
const TOUCH_EVERY = 60 * 1000; // rewrite the KV entry at most once a minute (KV free plan: 1000 writes a day)

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export function sessionToken(request) {
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)cvp_session=([a-f0-9]{64})/);
  return m ? m[1] : null;
}

export async function lockMinutes(env) {
  const n = parseInt((await env.CV_SETTINGS.get('lock-minutes')) || '', 10);
  return LOCK_CHOICES.includes(n) ? n : DEFAULT_LOCK;
}

async function write(env, token, minutes) {
  await env.CV_SETTINGS.put('session:' + token, JSON.stringify({ t: Date.now() }), { expirationTtl: Math.max(60, minutes * 60) });
}

export async function startSession(env, token) {
  await write(env, token, await lockMinutes(env));
}

// The session's lock time if it is still open (and marks activity), otherwise 0.
export async function checkSession(request, env) {
  const token = sessionToken(request);
  if (!token) return 0;
  const [raw, minutes] = await Promise.all([env.CV_SETTINGS.get('session:' + token, 'json'), lockMinutes(env)]);
  if (!raw) return 0;
  const idle = Date.now() - (Number(raw.t) || 0);
  if (idle > minutes * 60 * 1000) { await env.CV_SETTINGS.delete('session:' + token); return 0; }
  if (idle > TOUCH_EVERY) await write(env, token, minutes);
  return minutes;
}

export async function endSession(request, env) {
  const token = sessionToken(request);
  if (token) await env.CV_SETTINGS.delete('session:' + token);
}

export async function onRequestGet({ request, env }) {
  if (!env.CV_SETTINGS) return json({ error: 'Storage is not set up.' }, 503);
  const minutes = await checkSession(request, env);
  if (!minutes) return json({ error: 'Locked.' }, 401);
  return json({ minutes, choices: LOCK_CHOICES });
}

export async function onRequestPost({ request, env }) {
  if (!env.CV_SETTINGS) return json({ error: 'Storage is not set up.' }, 503);
  if (!(await checkSession(request, env))) return json({ error: 'Locked.' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad JSON.' }, 400); }
  const n = Number(body && body.minutes);
  if (!LOCK_CHOICES.includes(n)) return json({ error: 'Choose one of ' + LOCK_CHOICES.join(', ') + ' minutes.' }, 400);
  await env.CV_SETTINGS.put('lock-minutes', String(n));
  const token = sessionToken(request);
  await write(env, token, n); // the open session follows the new time at once
  return json({ ok: true, minutes: n, choices: LOCK_CHOICES });
}
