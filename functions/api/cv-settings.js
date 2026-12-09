// GET  /api/cv-settings  -> { style }  (public: cv.html reads the colour style from here)
// POST /api/cv-settings  { style }     (needs a /cv_panel login session; saves the style for every visitor)
//
// Bindings (Cloudflare Pages): KV namespace CV_SETTINGS (in wrangler.toml).
// The style lives under the KV key "style"; login sessions are "session:<token>" (see functions/cv_panel.js).

const STYLES = ['blue', 'red', 'dune', 'avengers', 'christmas', 'newyear'];
const DEFAULT_STYLE = 'blue';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

function sessionToken(request) {
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)cvp_session=([a-f0-9]{64})/);
  return m ? m[1] : null;
}

export async function onRequestGet({ env }) {
  let style = DEFAULT_STYLE;
  if (env.CV_SETTINGS) {
    const saved = await env.CV_SETTINGS.get('style');
    if (STYLES.includes(saved)) style = saved;
  }
  return json({ style, styles: STYLES });
}

export async function onRequestPost({ request, env }) {
  if (!env.CV_SETTINGS) return json({ error: 'Storage is not set up (KV binding CV_SETTINGS missing).' }, 503);
  const token = sessionToken(request);
  if (!token || !(await env.CV_SETTINGS.get('session:' + token))) return json({ error: 'Not logged in.' }, 401);
  if (!(request.headers.get('content-type') || '').includes('application/json')) return json({ error: 'JSON expected.' }, 415);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad JSON.' }, 400); }
  if (!STYLES.includes(body && body.style)) return json({ error: 'Unknown style.' }, 400);

  await env.CV_SETTINGS.put('style', body.style);
  return json({ ok: true, style: body.style });
}
