// T-801 conversation log and taught answers (Data page, /panel/data; public/data.js).
//
//   POST /api/log/t801       one finished conversation, sent by the chats in the browser (public/t801.js,
//                            public/ai-twin.js) after the answer: question, answer, path, model, the whole trajectory.
//                            The Worker adds time, IP, country and browser. Same-origin only, a few per minute per IP.
//                            With the Worker secret LOG_TOKEN set, it is sent by the T-801 backend instead
//                            (farhad_digital_twin/rag/turn_log.py, Bearer LOG_TOKEN, IP and browser in the body)
//                            and browser posts are refused, so visitors cannot add fake rows.
//                            Stored in KV CV_SETTINGS as t801log:<newest-first key>, kept 90 days (KV expiry).
//   GET  /api/data/t801      the log, newest first (panel login)            → { items: [Conversation] }
//   POST /api/data/t801      { action: 'delete', ids } | { action: 'delete-ip', ip }  (panel login)
//   GET  /api/data/taught    taught answers, all of them (panel login)      → { items: [Taught] }
//   POST /api/data/taught    { items } replaces the list (panel login)
//   GET  /api/t801/taught    the switched-on taught answers, public: read by the T-801 backend
//                            (farhad_digital_twin/rag/taught.py), which answers them before searching.
//
// Taught { id, questions: [text], answer, on, note, from (log id), updated (ISO) }
import { checkSession } from './session.js';

const LOG_PREFIX = 't801log:';
const TAUGHT_KEY = 't801:taught';
const KEEP_DAYS = 90;
const MAX_ROWS = 1000;
const MAX_TAUGHT = 500;

const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
});
const cut = (v, n) => (v == null ? '' : String(v)).replace(/\u0000/g, '').slice(0, n);
const num = (v) => (typeof v === 'number' && isFinite(v) ? Math.round(v * 10) / 10 : null);

// Best-effort flood guard, per Worker instance (no KV writes): 12 logs a minute per IP.
const recent = new Map();
function tooMany(ip) {
  const now = Date.now(), list = (recent.get(ip) || []).filter((t) => now - t < 60000);
  list.push(now);
  recent.set(ip, list);
  if (recent.size > 5000) recent.clear();
  return list.length > 12;
}

function cleanSteps(steps) {
  if (!Array.isArray(steps)) return [];
  return steps.slice(0, 40).map((s) => ({
    label: cut(s && s.label, 120), detail: cut(s && s.detail, 600), ms: num(s && s.ms), state: cut(s && s.state, 12),
    items: Array.isArray(s && s.items) ? s.items.slice(0, 5).map((it) => ({
      rank: num(it && it.rank), title: cut(it && it.title, 160), kept: !!(it && it.kept), rrf: num(it && it.rrf), cosine: num(it && it.cosine),
    })) : undefined,
  })).filter((s) => s.label);
}
function cleanSources(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 8).map((s) => {
    const path = cut(s && (s.path || s.url), 300);
    return { title: cut(s && s.title, 200), path: /^(\/|https?:\/\/)/.test(path) ? path : '' };
  }).filter((s) => s.title);
}

// Same length and every character compared, so the time taken does not leak the token.
function sameToken(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function onLog({ request, env }) {
  if (!env.CV_SETTINGS) return json({ error: 'no storage' }, 503);
  const url = new URL(request.url);
  const auth = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  // With the Worker secret LOG_TOKEN set, only the T-801 backend (same token in Render) may log: it sends the
  // visitor's IP and browser in the body. Without it, the chats log from the browser (same-origin, rate-limited).
  const fromBackend = !!env.LOG_TOKEN && sameToken(auth, env.LOG_TOKEN);
  if (env.LOG_TOKEN && !fromBackend) return json({ error: 'logged by the backend' }, auth ? 401 : 403);
  let ip;
  if (!fromBackend) {
    const origin = request.headers.get('origin');
    if (origin && new URL(origin).host !== url.host) return json({ error: 'wrong origin' }, 403);
    ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || '';
    if (tooMany(ip || 'unknown')) return json({ error: 'slow down' }, 429);
  }
  const text = await request.text();
  if (text.length > 64000) return json({ error: 'too large' }, 413);
  let b;
  try { b = JSON.parse(text); } catch { return json({ error: 'bad json' }, 400); }
  if (fromBackend) ip = cut(b.ip, 64);
  const question = cut(b.question, 500).trim();
  if (!question) return json({ error: 'no question' }, 400);
  const now = Date.now();
  const id = String(9999999999999 - now).padStart(13, '0') + '-' + Math.random().toString(36).slice(2, 8);
  const row = {
    id, ts: new Date(now).toISOString(), ip, country: fromBackend ? cut(b.country, 4) : cut(request.cf && request.cf.country, 4),
    ua: cut(fromBackend ? b.ua : request.headers.get('user-agent'), 200), lang: cut(b.lang, 5), session: cut(b.session, 40),
    page: cut(b.page, 120), client: b.client === 'ai-twin' ? 'ai-twin' : 'chat', panel: !!b.panel,
    question, answer: cut(b.answer, 4000) || null, mode: cut(b.mode, 20) || 'error', intent: cut(b.intent, 40),
    model: cut(b.model, 40), found: !!b.found, reply_ms: num(b.reply_ms), taught: cut(b.taught, 40) || undefined,
    sources: cleanSources(b.sources), steps: cleanSteps(b.steps),
  };
  await env.CV_SETTINGS.put(LOG_PREFIX + id, JSON.stringify(row), {
    expirationTtl: KEEP_DAYS * 86400, metadata: { ip: ip.slice(0, 64) },
  });
  return new Response(null, { status: 204 });
}

async function listKeys(env, limit) {
  const keys = [];
  let cursor;
  do {
    const page = await env.CV_SETTINGS.list({ prefix: LOG_PREFIX, cursor, limit: Math.min(1000, limit - keys.length) });
    keys.push(...page.keys);
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor && keys.length < limit);
  return keys;
}

export async function onDataGet({ request, env }) {
  if (!env.CV_SETTINGS) return json({ error: 'no storage' }, 503);
  if (!(await checkSession(request, env))) return json({ error: 'Not logged in.' }, 401);
  const limit = Math.max(1, Math.min(MAX_ROWS, Number(new URL(request.url).searchParams.get('limit')) || 500));
  const keys = await listKeys(env, limit);
  const items = [];
  for (let i = 0; i < keys.length; i += 50) {
    const part = await Promise.all(keys.slice(i, i + 50).map((k) => env.CV_SETTINGS.get(k.name, 'json')));
    part.forEach((r) => { if (r) items.push(r); });
  }
  return json({ items, keep_days: KEEP_DAYS });
}

export async function onDataPost({ request, env }) {
  if (!env.CV_SETTINGS) return json({ error: 'no storage' }, 503);
  if (!(await checkSession(request, env))) return json({ error: 'Not logged in.' }, 401);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'Bad JSON.' }, 400); }
  let names = [];
  if (b && b.action === 'delete' && Array.isArray(b.ids)) {
    names = b.ids.slice(0, 1000).map((id) => String(id)).filter((id) => /^\d{13}-[a-z0-9]+$/.test(id)).map((id) => LOG_PREFIX + id);
  } else if (b && b.action === 'delete-ip' && b.ip) {
    const ip = String(b.ip).slice(0, 64);
    names = (await listKeys(env, 10000)).filter((k) => k.metadata && k.metadata.ip === ip).map((k) => k.name);
  } else {
    return json({ error: 'Unknown action.' }, 400);
  }
  await Promise.all(names.map((n) => env.CV_SETTINGS.delete(n)));
  return json({ ok: true, deleted: names.length });
}

// ---------- taught answers ----------
function cleanTaught(items) {
  if (!Array.isArray(items)) return null;
  const seen = new Set();
  const out = [];
  for (const it of items.slice(0, MAX_TAUGHT)) {
    const questions = (Array.isArray(it && it.questions) ? it.questions : [])
      .map((q) => cut(q, 300).trim()).filter(Boolean).slice(0, 12);
    const answer = cut(it && it.answer, 4000).trim();
    if (!questions.length || !answer) continue;
    let id = cut(it.id, 24).replace(/[^a-z0-9-]/gi, '') || 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    while (seen.has(id)) id += 'x';
    seen.add(id);
    const updated = Date.parse(it.updated) ? new Date(Date.parse(it.updated)).toISOString() : new Date().toISOString();
    out.push({ id, questions, answer, on: it.on !== false, note: cut(it.note, 300), from: cut(it.from, 24), updated });
  }
  return out;
}
async function readTaught(env) { return cleanTaught(await env.CV_SETTINGS.get(TAUGHT_KEY, 'json')) || []; }

export async function onTaughtGet({ request, env }) {
  if (!env.CV_SETTINGS) return json({ error: 'no storage' }, 503);
  if (!(await checkSession(request, env))) return json({ error: 'Not logged in.' }, 401);
  return json({ items: await readTaught(env) });
}
export async function onTaughtPost({ request, env }) {
  if (!env.CV_SETTINGS) return json({ error: 'no storage' }, 503);
  if (!(await checkSession(request, env))) return json({ error: 'Not logged in.' }, 401);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'Bad JSON.' }, 400); }
  const items = cleanTaught(b && b.items);
  if (!items) return json({ error: 'items must be a list.' }, 400);
  await env.CV_SETTINGS.put(TAUGHT_KEY, JSON.stringify(items));
  return json({ ok: true, items });
}
export async function onTaughtPublic({ env }) {
  const items = env.CV_SETTINGS ? (await readTaught(env)).filter((it) => it.on) : [];
  return json({ items: items.map(({ id, questions, answer, updated }) => ({ id, questions, answer, updated })) }, 200,
    { 'cache-control': 'public, max-age=60', 'access-control-allow-origin': '*' });
}
