// Image Gallery photos, edited in /panel/image-gallery (public/site-panel.js).
//
// GET  /api/gallery                -> { photos: [...], source: 'kv' | 'static' }   (public: portfolio.js reads it)
// POST /api/gallery { photos }     replaces the list                               (needs a /panel login session)
// POST /api/gallery/upload         body = one image (JPEG, PNG or WebP, ≤ 6 MB)     (needs a /panel login session)
//                                  -> { src: '/gallery-img/<id>' }
// GET  /gallery-img/<id>           the uploaded image (cached for a year: an id is never reused)
//
// Until the list is first saved in the panel, it comes from public/assets/images/gallery/photos.json.
// KV namespace CV_SETTINGS: "gallery:list" = JSON list of { src, album, caption, alt, year, sample, video, pos },
// "gimg:<id>" = image bytes with metadata { type }. Images no longer in the list are deleted when it is saved.
import { checkSession } from './session.js';

const MAX_PHOTOS = 200;
const MAX_BYTES = 6 * 1024 * 1024;
const LIST_KEY = 'gallery:list';
const STATIC_LIST = '/assets/images/gallery/photos.json';
const IMG = /^\/gallery-img\/([a-f0-9]{24})$/;
const STATIC_IMG = /^assets\/images\/gallery\/[A-Za-z0-9._-]+\.(?:webp|jpe?g|png|avif)$/;
// A video entry: src = its poster image, video = an MP4 in public/assets/videos/gallery/ (HLS copy in hls/<name>/).
const STATIC_VID = /^assets\/videos\/gallery\/[A-Za-z0-9._-]+\.mp4$/;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const text = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

function cleanList(list) {
  if (!Array.isArray(list) || list.length > MAX_PHOTOS) return null;
  const out = [];
  for (const p of list) {
    if (!p || typeof p.src !== 'string' || !(IMG.test(p.src) || STATIC_IMG.test(p.src))) return null;
    const year = text(p.year, 4);
    if (year && !/^\d{4}$/.test(year)) return null;
    const item = { src: p.src, album: text(p.album, 100) || 'Photos', caption: text(p.caption, 200), alt: text(p.alt, 200), year };
    if (p.sample === true) item.sample = true;
    if (typeof p.video === 'string' && STATIC_VID.test(p.video)) item.video = p.video;
    // pos = which part of the photo the cards show (CSS object-position, set by dragging in the panel)
    if (typeof p.pos === 'string' && /^(100|\d{1,2})% (100|\d{1,2})%$/.test(p.pos)) item.pos = p.pos;
    out.push(item);
  }
  return out;
}

async function readList(env, request) {
  const saved = env.CV_SETTINGS ? await env.CV_SETTINGS.get(LIST_KEY, 'json') : null;
  const list = cleanList(saved);
  if (list) return { photos: list, source: 'kv' };
  const res = await env.ASSETS.fetch(new Request(new URL(STATIC_LIST, request.url)));
  let photos = [];
  try { photos = cleanList(await res.json()) || []; } catch { photos = []; }
  return { photos, source: 'static' };
}

// The first bytes say what the file really is.
function imageType(b) {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}

function newId() {
  const b = crypto.getRandomValues(new Uint8Array(12));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function onRequestGet({ request, env }) {
  return json(await readList(env, request));
}

export async function onRequestPost({ request, env, upload }) {
  if (!env.CV_SETTINGS) return json({ error: 'Storage is not set up (KV binding CV_SETTINGS missing).' }, 503);
  if (!(await checkSession(request, env))) return json({ error: 'Not logged in (the panel locked itself).' }, 401);

  if (upload) {
    const len = parseInt(request.headers.get('content-length') || '0', 10);
    if (len > MAX_BYTES) return json({ error: 'The image is larger than 6 MB.' }, 413);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_BYTES) return json({ error: 'Empty image or larger than 6 MB.' }, 413);
    const type = imageType(bytes);
    if (!type) return json({ error: 'Only JPEG, PNG or WebP images.' }, 415);
    const id = newId();
    await env.CV_SETTINGS.put('gimg:' + id, bytes, { metadata: { type } });
    return json({ ok: true, src: '/gallery-img/' + id });
  }

  if (!(request.headers.get('content-type') || '').includes('application/json')) return json({ error: 'JSON expected.' }, 415);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad JSON.' }, 400); }
  const photos = cleanList(body && body.photos);
  if (!photos) return json({ error: 'Bad photo list (at most ' + MAX_PHOTOS + ' photos; year = 4 digits).' }, 400);
  for (const p of photos) {
    const m = p.src.match(IMG);
    if (m && !(await env.CV_SETTINGS.get('gimg:' + m[1], 'stream'))) return json({ error: 'An uploaded image is missing; upload it again.' }, 400);
  }
  const before = await readList(env, request);
  await env.CV_SETTINGS.put(LIST_KEY, JSON.stringify(photos));
  // Delete uploads that are no longer used.
  const keep = new Set(photos.map((p) => p.src));
  await Promise.all(before.photos.filter((p) => IMG.test(p.src) && !keep.has(p.src))
    .map((p) => env.CV_SETTINGS.delete('gimg:' + p.src.match(IMG)[1])));
  return json({ ok: true, photos, source: 'kv' });
}

export async function serveImage({ env, id }) {
  if (!/^[a-f0-9]{24}$/.test(id) || !env.CV_SETTINGS) return new Response('Not found', { status: 404 });
  const { value, metadata } = await env.CV_SETTINGS.getWithMetadata('gimg:' + id, 'arrayBuffer');
  if (!value) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  return new Response(value, {
    headers: { 'content-type': (metadata && metadata.type) || 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' },
  });
}
