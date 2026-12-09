// Researcher page table rows, edited in /panel/researcher (public/site-panel.js).
//
// GET  /api/research               -> { rows: [...], source: 'kv' | 'static' }   (public: portfolio.js reads it)
// POST /api/research { rows }      replaces the list                             (needs a /panel login session)
//
// A row: { title, meta, type: Publications | Collaborations | Thesis, problem, method, role, outcome, label, url }.
// Until the list is first saved in the panel it comes from public/assets/data/research.json, which matches the
// rows written in public/researcher.html (the page keeps those while the source is 'static').
// KV namespace CV_SETTINGS: "research:list".
import { checkSession } from './session.js';

const MAX_ROWS = 100;
const LIST_KEY = 'research:list';
const STATIC_LIST = '/assets/data/research.json';
export const TYPES = ['Publications', 'Collaborations', 'Thesis'];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const text = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

// A link is a web address or a page of this site (cv.html, blog/…).
function cleanUrl(u) {
  const s = text(u, 500);
  if (!s) return '';
  if (/^https?:\/\/[^\s"<>]+$/i.test(s)) return s;
  if (/^[a-z0-9][a-z0-9/_.#-]*$/i.test(s) && !s.includes('..')) return s;
  return null;
}

function cleanRows(list) {
  if (!Array.isArray(list) || list.length > MAX_ROWS) return null;
  const out = [];
  for (const r of list) {
    if (!r || typeof r !== 'object') return null;
    const title = text(r.title, 120);
    const url = cleanUrl(r.url);
    if (!title || url === null || !TYPES.includes(r.type)) return null;
    out.push({
      title, meta: text(r.meta, 160), type: r.type,
      problem: text(r.problem, 1200), method: text(r.method, 1200), role: text(r.role, 1200), outcome: text(r.outcome, 1200),
      label: url ? text(r.label, 40) || 'Link' : '', url,
    });
  }
  return out;
}

export async function onRequestGet({ request, env }) {
  const saved = env.CV_SETTINGS ? await env.CV_SETTINGS.get(LIST_KEY, 'json') : null;
  const rows = cleanRows(saved);
  if (rows) return json({ rows, source: 'kv' });
  let fallback = [];
  try { fallback = cleanRows(await (await env.ASSETS.fetch(new Request(new URL(STATIC_LIST, request.url)))).json()) || []; } catch { fallback = []; }
  return json({ rows: fallback, source: 'static' });
}

export async function onRequestPost({ request, env }) {
  if (!env.CV_SETTINGS) return json({ error: 'Storage is not set up (KV binding CV_SETTINGS missing).' }, 503);
  if (!(await checkSession(request, env))) return json({ error: 'Not logged in (the panel locked itself).' }, 401);
  if (!(request.headers.get('content-type') || '').includes('application/json')) return json({ error: 'JSON expected.' }, 415);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad JSON.' }, 400); }
  const rows = cleanRows(body && body.rows);
  if (!rows) return json({ error: 'Each row needs a title and a type; a link must be a web address (https://…) or a page of this site.' }, 400);
  await env.CV_SETTINGS.put(LIST_KEY, JSON.stringify(rows));
  return json({ ok: true, rows, source: 'kv' });
}
