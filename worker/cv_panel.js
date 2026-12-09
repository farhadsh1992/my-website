// /cv_panel: Farhad's private settings page for the CV. Not linked from anywhere.
//
// GET  without a session -> password screen
// POST password          -> checks it against the PANEL_PASSWORD secret, starts a 7-day session (cookie + KV)
// GET  with a session    -> the live /cv page with the panel (public/cv-panel.js + .css) added, so the
//                           panel always shows the same content as the CV (there is only one cv.html)
// GET  ?logout           -> ends the session
//
// Needs on the Cloudflare Worker: KV binding CV_SETTINGS (wrangler.toml) and the secret PANEL_PASSWORD.
// Wrong passwords are limited to 8 per hour per IP address.

const SESSION_TTL = 60 * 60 * 24 * 7;
const MAX_FAILS = 8;

const noStore = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' };

function sessionToken(request) {
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)cvp_session=([a-f0-9]{64})/);
  return m ? m[1] : null;
}

function randomToken() {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

async function samePassword(a, b) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return crypto.subtle.timingSafeEqual(ha, hb);
}

function page(title, inner, status = 200, extraHeaders = {}) {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${title}</title>
<link rel="icon" type="image/png" href="/assets/images/favicon.png">
<style>
  :root { color-scheme: dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: radial-gradient(circle at 30% 20%, #1d3554, #0b1019 60%); font: 16px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; color: #eef4fb; }
  .card { width: min(92vw, 360px); padding: 32px 28px; border-radius: 24px; background: #121c2bcc; border: 1px solid #ffffff1f; box-shadow: 0 30px 60px #0008, inset 0 1px 0 #ffffff1a; text-align: center; }
  h1 { margin: 0 0 6px; font-size: 1.35rem; } p { margin: 0 0 20px; color: #b7c6d9; font-size: .92rem; }
  input { width: 100%; box-sizing: border-box; padding: 12px 14px; border-radius: 14px; border: 1px solid #ffffff2e; background: #0b1220; color: inherit; font: inherit; font-size: 1.2rem; letter-spacing: .3em; text-align: center; }
  input:focus { outline: 2px solid #7fb4ff; outline-offset: 1px; }
  button { margin-top: 14px; width: 100%; padding: 12px; border: 0; border-radius: 999px; background: #3d7ddb; color: #fff; font: inherit; font-weight: 650; cursor: pointer; box-shadow: 0 6px 16px #3d7ddb55; }
  .err { margin: 14px 0 0; color: #ff9d9d; font-size: .9rem; }
</style></head><body><main class="card">${inner}</main></body></html>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', ...noStore, ...extraHeaders } });
}

function loginPage(error = '', status = 200) {
  return page('CV panel',
    `<h1>CV panel</h1><p>Enter the password to open the CV settings.</p>
     <form method="post" action="/cv_panel"><input type="password" name="password" inputmode="numeric" autocomplete="current-password" aria-label="Password" autofocus required>
     <button type="submit">Open</button></form>${error ? `<p class="err" role="alert">${error}</p>` : ''}`, status);
}

function notSetUp() {
  return page('CV panel', '<h1>CV panel</h1><p>The panel is not set up yet: the KV binding CV_SETTINGS or the secret PANEL_PASSWORD is missing on the Cloudflare Worker.</p>', 503);
}

export async function onRequestGet({ request, env }) {
  if (!env.CV_SETTINGS || !env.PANEL_PASSWORD) return notSetUp();
  const url = new URL(request.url);
  const token = sessionToken(request);

  if (url.searchParams.has('logout')) {
    if (token) await env.CV_SETTINGS.delete('session:' + token);
    return new Response(null, { status: 303, headers: { location: '/cv_panel', 'set-cookie': 'cvp_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict', ...noStore } });
  }

  if (!token || !(await env.CV_SETTINGS.get('session:' + token))) return loginPage();

  // Serve the real CV page and add the panel to it.
  const cv = await env.ASSETS.fetch(new Request(new URL('/cv', url), { headers: { accept: 'text/html' } }));
  const out = new HTMLRewriter()
    .on('head', {
      element(el) {
        el.prepend('<meta name="robots" content="noindex, nofollow"><script>window.CV_PANEL_PREVIEW = true;</script>', { html: true });
        el.append('<link rel="stylesheet" href="/cv-panel.css">', { html: true });
      },
    })
    .on('title', { element(el) { el.setInnerContent('CV panel | Farhad Shadmand'); } })
    .on('body', { element(el) { el.append('<script src="/cv-panel.js" defer></script>', { html: true }); } })
    .transform(cv);
  const headers = new Headers(out.headers);
  Object.entries(noStore).forEach(([k, v]) => headers.set(k, v));
  headers.delete('etag');
  return new Response(out.body, { status: 200, headers });
}

export async function onRequestPost({ request, env }) {
  if (!env.CV_SETTINGS || !env.PANEL_PASSWORD) return notSetUp();
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const failKey = 'fail:' + ip;
  const fails = parseInt((await env.CV_SETTINGS.get(failKey)) || '0', 10);
  if (fails >= MAX_FAILS) return loginPage('Too many wrong passwords. Try again in an hour.', 429);

  let password = '';
  try { password = String((await request.formData()).get('password') || ''); } catch {}

  if (!(await samePassword(password, String(env.PANEL_PASSWORD)))) {
    await env.CV_SETTINGS.put(failKey, String(fails + 1), { expirationTtl: 3600 });
    return loginPage('Wrong password.', 401);
  }

  const token = randomToken();
  await env.CV_SETTINGS.put('session:' + token, '1', { expirationTtl: SESSION_TTL });
  return new Response(null, {
    status: 303,
    headers: {
      location: '/cv_panel',
      'set-cookie': `cvp_session=${token}; Path=/; Max-Age=${SESSION_TTL}; HttpOnly; Secure; SameSite=Strict`,
      ...noStore,
    },
  });
}
