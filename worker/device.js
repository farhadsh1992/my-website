// Second login step for the panels: approval in the webiste_panel Mac app (source outside this repo: ../webiste_panel).
//
// On when the Worker secret PANEL_DEVICE_KEY is set: the app's Ed25519 public key, base64 of the 32 raw bytes
// (several devices: separate them with commas). Without it the password alone opens the panel.
// To switch it off again (e.g. the Mac is lost): `npx wrangler secret delete PANEL_DEVICE_KEY`.
//
// 1. Right password (worker/panel.js) -> startApproval(): KV "approve:<id>" = the request, "approve:pending" = <id>
//    (one request at a time, 2 minutes), cookie cvp_pending=<id>.<secret> in the browser, which shows a 2-digit code.
// 2. The app asks GET /api/panel/device/pending every few seconds (signed), shows the request with the same code,
//    and answers POST /api/panel/device/decide {id, decision: approve|deny} (signed).
// 3. The browser asks GET /api/panel/approve/status every 2 s; once approved it gets the normal session cookie.
//
// Signatures: Ed25519 over "pending|<time>" and "decide|<id>|<decision>|<time>", time in ms, at most 2 min off.
// Header x-panel-time + x-panel-sig (pending) or fields time + sig in the JSON body (decide). Polling only reads KV.
import { startSession } from './session.js';

const WAIT_MS = 2 * 60 * 1000;   // a request can be approved for 2 minutes
const KV_TTL = 180;              // seconds; KV keeps it a little longer so the browser can learn "expired"
const SKEW_MS = 2 * 60 * 1000;
const COOKIE_AGE = 60 * 60 * 24 * 7;

const noStore = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' };
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...noStore, ...headers } });

const hex = (bytes) => [...bytes].map((x) => x.toString(16).padStart(2, '0')).join('');
function randomHex(n) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return hex(b);
}
async function sha256hex(text) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}
function fromB64(s) {
  const bin = atob(String(s).trim());
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export const deviceOn = (env) => !!(env.PANEL_DEVICE_KEY && String(env.PANEL_DEVICE_KEY).trim());

async function verify(env, message, sigB64) {
  let sig;
  try { sig = fromB64(sigB64); } catch { return false; }
  if (sig.length !== 64) return false;
  const data = new TextEncoder().encode(message);
  for (const k of String(env.PANEL_DEVICE_KEY).split(',').map((s) => s.trim()).filter(Boolean)) {
    try {
      const raw = fromB64(k);
      if (raw.length !== 32) continue;
      const key = await crypto.subtle.importKey('raw', raw, { name: 'Ed25519' }, false, ['verify']);
      if (await crypto.subtle.verify({ name: 'Ed25519' }, key, sig, data)) return true;
    } catch {}
  }
  return false;
}

const freshTime = (t) => Number.isFinite(Number(t)) && Math.abs(Date.now() - Number(t)) <= SKEW_MS;

// ---- Browser side ------------------------------------------------------------------------------------------

export function pendingCookie(request) {
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)cvp_pending=([a-f0-9]{32})\.([a-f0-9]{64})/);
  return m ? { id: m[1], secret: m[2] } : null;
}
export const clearPendingCookie = 'cvp_pending=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict';

// After the right password: store the request, return the cookie that ties this browser to it.
export async function startApproval(request, env, page) {
  const id = randomHex(16), secret = randomHex(32);
  const r = new Uint8Array(1);
  crypto.getRandomValues(r);
  const cf = request.cf || {};
  const rec = {
    id, code: String(10 + (r[0] % 90)), page: page || 'panel',
    ip: request.headers.get('cf-connecting-ip') || '', ua: (request.headers.get('user-agent') || '').slice(0, 300),
    city: cf.city || '', country: cf.country || '', t: Date.now(), state: 'pending', b: await sha256hex(secret),
  };
  await env.CV_SETTINGS.put('approve:' + id, JSON.stringify(rec), { expirationTtl: KV_TTL });
  await env.CV_SETTINGS.put('approve:pending', id, { expirationTtl: KV_TTL });
  return { code: rec.code, cookie: `cvp_pending=${id}.${secret}; Path=/; Max-Age=${KV_TTL}; HttpOnly; Secure; SameSite=Strict` };
}

// The request this browser is waiting for, or null.
export async function ownRequest(request, env) {
  const c = pendingCookie(request);
  if (!c) return null;
  const rec = await env.CV_SETTINGS.get('approve:' + c.id, 'json');
  if (!rec || rec.b !== (await sha256hex(c.secret))) return null;
  if (rec.state === 'pending' && Date.now() - rec.t > WAIT_MS) rec.state = 'expired';
  return rec;
}

// GET /api/panel/approve/status (browser, cookie cvp_pending) -> { state: pending|approved|denied|expired|none }
export async function onStatus({ request, env }) {
  if (!env.CV_SETTINGS) return json({ error: 'Storage is not set up.' }, 503);
  const rec = await ownRequest(request, env);
  if (!rec) return json({ state: 'none' }, 200, { 'set-cookie': clearPendingCookie });
  if (rec.state === 'pending') return json({ state: 'pending', code: rec.code, left: Math.max(0, Math.ceil((WAIT_MS - (Date.now() - rec.t)) / 1000)) });

  await env.CV_SETTINGS.delete('approve:' + rec.id);
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', ...noStore });
  headers.append('set-cookie', clearPendingCookie);
  if (rec.state === 'approved') {
    const token = randomHex(32);
    await startSession(env, token);
    headers.append('set-cookie', `cvp_session=${token}; Path=/; Max-Age=${COOKIE_AGE}; HttpOnly; Secure; SameSite=Strict`);
  }
  return new Response(JSON.stringify({ state: rec.state }), { status: 200, headers });
}

// The browser gives up (Cancel on the waiting page).
export async function cancelApproval(request, env) {
  const rec = await ownRequest(request, env);
  if (!rec) return;
  await env.CV_SETTINGS.delete('approve:' + rec.id);
  if ((await env.CV_SETTINGS.get('approve:pending')) === rec.id) await env.CV_SETTINGS.delete('approve:pending');
}

// ---- Mac app side ------------------------------------------------------------------------------------------

// GET /api/panel/device/pending -> { request: {id, code, page, ip, ua, city, country, t} | null, now }
export async function onDevicePending({ request, env }) {
  if (!env.CV_SETTINGS || !deviceOn(env)) return json({ error: 'The Mac app is not set up on the Worker (PANEL_DEVICE_KEY).' }, 503);
  const time = request.headers.get('x-panel-time');
  if (!freshTime(time)) return json({ error: 'Clock is off or the request is old.', now: Date.now() }, 401);
  if (!(await verify(env, `pending|${time}`, request.headers.get('x-panel-sig') || ''))) return json({ error: 'Unknown device key.' }, 401);

  const id = await env.CV_SETTINGS.get('approve:pending');
  let rec = id ? await env.CV_SETTINGS.get('approve:' + id, 'json') : null;
  if (rec && (rec.state !== 'pending' || Date.now() - rec.t > WAIT_MS)) rec = null;
  if (rec) delete rec.b;
  return json({ request: rec, now: Date.now() });
}

// POST /api/panel/device/decide { id, decision: "approve"|"deny", time, sig }
export async function onDeviceDecide({ request, env }) {
  if (!env.CV_SETTINGS || !deviceOn(env)) return json({ error: 'The Mac app is not set up on the Worker (PANEL_DEVICE_KEY).' }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad JSON.' }, 400); }
  const { id, decision, time, sig } = body || {};
  if (!/^[a-f0-9]{32}$/.test(String(id)) || !['approve', 'deny'].includes(decision)) return json({ error: 'Bad request.' }, 400);
  if (!freshTime(time)) return json({ error: 'Clock is off or the request is old.', now: Date.now() }, 401);
  if (!(await verify(env, `decide|${id}|${decision}|${time}`, sig || ''))) return json({ error: 'Unknown device key.' }, 401);

  const rec = await env.CV_SETTINGS.get('approve:' + id, 'json');
  if (!rec) return json({ error: 'This login request is gone.' }, 404);
  if (rec.state !== 'pending' || Date.now() - rec.t > WAIT_MS) return json({ error: 'This login request has expired or was already answered.' }, 409);
  rec.state = decision === 'approve' ? 'approved' : 'denied';
  await env.CV_SETTINGS.put('approve:' + id, JSON.stringify(rec), { expirationTtl: KV_TTL });
  if ((await env.CV_SETTINGS.get('approve:pending')) === id) await env.CV_SETTINGS.delete('approve:pending');
  return json({ ok: true, state: rec.state });
}
