// /panel/<page>: Farhad's private Control Panel (cv, blog, home, my-projects, ai-twin). Not linked anywhere.
//
// GET  without a session -> password screen
// POST password          -> checks it against the PANEL_PASSWORD secret, starts a session (cookie + KV), valid for
//                           every panel; it locks after 10 idle minutes (changeable in the panel, worker/session.js)
// GET  with a session    -> the live page with the panel (public/site-panel.js + .css) added, so the panel always
//                           shows the same content as the public page (each page exists only once)
// GET  /panel            -> list of panels;  ?logout ends the session;  /cv_panel redirects to /panel/cv
//
// Needs on the Cloudflare Worker: KV binding CV_SETTINGS (wrangler.toml) and the secret PANEL_PASSWORD.
// Wrong passwords are limited to 8 per hour per IP address.
// Second step (when the secret PANEL_DEVICE_KEY is set): after the right password the browser waits until the login is
// approved in the webiste_panel Mac app (worker/device.js; app source outside this repo, ../webiste_panel); ?cancel gives up waiting.
import { PAGES, STYLES, COLORS, OWN_COLOR_STYLES } from './pages.js';
import { checkSession, startSession, endSession, LOCK_CHOICES } from './session.js';
import { deviceOn, startApproval, ownRequest, cancelApproval, clearPendingCookie } from './device.js';

const COOKIE_AGE = 60 * 60 * 24 * 7; // the cookie may live long: the KV session behind it locks when idle
const MAX_FAILS = 8;

const noStore = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' };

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

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function page(title, inner, status = 200, extraHeaders = {}, cls = '') {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${esc(title)}</title>
<link rel="icon" type="image/png" href="/assets/images/favicon.png">
<style>
  :root { color-scheme: dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: radial-gradient(circle at 30% 20%, #1d3554, #0b1019 60%); font: 16px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; color: #eef4fb; }
  .card { width: min(92vw, 360px); padding: 32px 28px; border-radius: 24px; background: #121c2bcc; border: 1px solid #ffffff1f; box-shadow: 0 30px 60px #0008, inset 0 1px 0 #ffffff1a; text-align: center; }
  h1 { margin: 0 0 6px; font-size: 1.35rem; } p { margin: 0 0 20px; color: #b7c6d9; font-size: .92rem; }
  input { width: 100%; box-sizing: border-box; padding: 12px 14px; border-radius: 14px; border: 1px solid #ffffff2e; background: #0b1220; color: inherit; font: inherit; font-size: 1.2rem; letter-spacing: .3em; text-align: center; }
  input:focus { outline: 2px solid #7fb4ff; outline-offset: 1px; }
  button { margin-top: 14px; width: 100%; padding: 12px; border: 0; border-radius: 999px; background: #3d7ddb; color: #fff; font: inherit; font-weight: 650; cursor: pointer; box-shadow: 0 6px 16px #3d7ddb55; }
  .code { margin: 6px 0 14px; font: 700 3.2rem/1 ui-monospace, Menlo, monospace; letter-spacing: .12em; color: #fff; }
  .wait { display: inline-block; width: 14px; height: 14px; margin-right: 8px; vertical-align: -2px; border-radius: 50%; border: 2px solid #7fb4ff55; border-top-color: #7fb4ff; animation: spin 1s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  a.btn { display: block; margin-top: 14px; padding: 11px; border-radius: 999px; border: 1px solid #ffffff2e; color: #c4d2e3; text-decoration: none; }
  .err { margin: 14px 0 0; color: #ff9d9d; font-size: .9rem; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; text-align: left; }
  .card.wide { width: min(94vw, 720px); }
  ul.boxes { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
  a.box { display: flex; flex-direction: column; gap: 4px; height: 100%; box-sizing: border-box; padding: 18px 18px 16px; border-radius: 18px; background: #ffffff0d; border: 1px solid #ffffff1f; color: inherit; text-decoration: none; box-shadow: inset 0 1px 0 #ffffff14, 0 8px 18px #0005; transition: transform .15s, background .15s, border-color .15s; }
  a.box:hover, a.box:focus-visible { background: #3d7ddb26; border-color: #7fb4ff88; transform: translateY(-2px); }
  a.box b { font-size: 1.1rem; } a.box span { color: #c4d2e3; font-size: .88rem; }
  a.box small { color: #9fb0c6; font-size: .8rem; } a.box em { margin-top: auto; padding-top: 8px; color: #7fb4ff; font: 12px/1 ui-monospace, Menlo, monospace; }
  a.box.site { background: #3d7ddb1f; border-style: dashed; }
  .mcp { margin: 18px 0 0; padding: 16px 18px; border-radius: 18px; background: #ffffff0a; border: 1px solid #ffffff1f; text-align: left; }
  .mcp h2 { margin: 0 0 4px; font-size: 1.05rem; } .mcp p { margin: 0 0 10px; font-size: .86rem; }
  .mcp-url { display: flex; gap: 8px; align-items: center; } .mcp-url code { flex: 1; min-width: 0; overflow-x: auto; padding: 8px 10px; border-radius: 10px; background: #0b1220; border: 1px solid #ffffff2e; font: 13px/1.4 ui-monospace, Menlo, monospace; white-space: nowrap; }
  .mcp-url button { width: auto; margin: 0; padding: 8px 16px; }
  .mcp ul { gap: 10px; }
  .mcp li { display: grid; gap: 6px; padding: 12px 14px; border-radius: 14px; background: #ffffff08; border: 1px solid #ffffff14; font-size: .84rem; color: #c4d2e3; }
  .mcp li b { color: #eef4fb; font-size: .95rem; } .mcp-tools code { color: #a7d0ff; font: 12px/1.6 ui-monospace, Menlo, monospace; }
  .foot { margin: 16px 0 0; font-size: .85rem; color: #9fb0c6; } .foot a { color: #a7d0ff; }
  .foot select { margin: 0 4px; padding: 3px 6px; border-radius: 8px; border: 1px solid #ffffff2e; background: #0b1220; color: inherit; font: inherit; }
</style></head><body><main class="card ${cls}">${inner}</main></body></html>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', ...noStore, ...extraHeaders } });
}

function loginPage(action, label, error = '', status = 200) {
  return page('Panel',
    `<h1>Control Panel</h1><p>${esc(label)} · enter the password to open the settings.</p>
     <form method="post" action="${esc(action)}"><input type="password" name="password" inputmode="numeric" autocomplete="current-password" aria-label="Password" autofocus required>
     <button type="submit">Open</button></form>${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}`, status);
}

function waitPage(action, label, rec) {
  const left = Math.max(0, Math.ceil((120000 - (Date.now() - rec.t)) / 1000));
  return page('Approve on your Mac',
    `<h1>Control Panel</h1><p>${esc(label)} · password accepted. Approve this login in the <b>webiste_panel</b> app on your Mac. Check that it shows the same number:</p>
     <div class="code" aria-label="Code">${esc(rec.code)}</div>
     <p id="st" role="status"><span class="wait" aria-hidden="true"></span>Waiting for approval… <span id="left">${left}</span> s</p>
     <a class="btn" href="${esc(action)}?cancel">Cancel</a>
     <noscript><p class="err">Reload this page after approving.</p></noscript>
     <script>
     (() => {
       const st = document.getElementById('st');
       const tick = async () => {
         let d;
         try { d = await (await fetch('/api/panel/approve/status', { cache: 'no-store', credentials: 'same-origin' })).json(); } catch { return setTimeout(tick, 3000); }
         if (d.state === 'pending') { document.getElementById('left').textContent = d.left; return setTimeout(tick, 2000); }
         if (d.state === 'approved') { st.textContent = 'Approved. Opening…'; return location.replace(location.pathname); }
         st.className = 'err';
         st.textContent = d.state === 'denied' ? 'The login was denied on your Mac.' : 'The request expired. Enter the password again.';
         document.querySelector('a.btn').textContent = 'Back to the password';
       };
       setTimeout(tick, 1500);
     })();
     </script>`);
}

function notSetUp() {
  return page('Control Panel', '<h1>Control Panel</h1><p>The Control Panel is not set up yet: the KV binding CV_SETTINGS or the secret PANEL_PASSWORD is missing on the Cloudflare Worker.</p>', 503);
}

// MCP servers (farhad_digital_twin/rag/mcp_server.py): one for the blog, one for the other pages
const MCP_BASE = 'https://my-website-1pap.onrender.com';
const MCP_SERVERS = [
  ['Blog', '/mcp', 'Posts and lessons', ['search_blog', 'list_blog_posts']],
  ['CV and projects', '/mcp/site', 'The CV page and My Projects', ['search_profile', 'search_cv', 'search_projects', 'list_projects']],
];

function mcpBox() {
  return `<section class="mcp" aria-labelledby="mcp-title"><h2 id="mcp-title">MCP servers</h2>` +
    `<p>For AI tools (Claude, apps): Streamable HTTP, read-only, no key. The Render server sleeps when idle, so the first request can take up to a minute.</p>` +
    `<ul>${MCP_SERVERS.map(([name, path, what, tools]) => `<li><b>${esc(name)}</b><span>${esc(what)}</span>` +
      `<div class="mcp-url"><code>${esc(MCP_BASE + path)}</code><button type="button" class="mcp-copy">Copy</button></div>` +
      `<div class="mcp-tools">${tools.map((t) => `<code>${esc(t)}</code>`).join(' · ')}</div></li>`).join('')}</ul></section>` +
    `<script>document.querySelectorAll('.mcp-copy').forEach((btn) => btn.addEventListener('click', () => { navigator.clipboard.writeText(btn.previousElementSibling.textContent).then(() => { btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = 'Copy'; }, 1500); }); }));</script>`;
}

function indexPage(minutes) {
  const blurb = { cv: 'Colour style and schedule', blog: 'Colour style and schedule', home: 'The start page', 'my-projects': 'Project cards', 'ai-twin': 'T-801 chat', researcher: 'Research table', 'image-gallery': 'Photo gallery' };
  const items = Object.entries(PAGES).filter(([, p]) => !p.widget).map(([id, p]) =>
    `<li><a class="box" href="/panel/${id}"><b>${esc(p.title)}</b><span>${esc(blurb[id] || '')}</span>` +
    `<small>${p.styles.length ? p.styles.length + ' of ' + STYLES.length + ' styles · ' + p.colors.filter((c) => c !== 'own').length + ' of ' + (COLORS.length - 1) + ' colours' : 'no styles built yet'}</small><em>/panel/${id}</em></a></li>`).join('');
  return page('Control Panel', `<h1>Control Panel</h1><p>Choose a page. Its menu links stay in the Control Panel. Each page has a style and a colour for computers and one for phones.</p><ul class="boxes">${items}` +
    `<li><a class="box site" href="/"><b>Public website</b><span>farhadshad.com, as visitors see it</span><small>leaves panel mode</small><em>/</em></a></li></ul>` +
    mcpBox() +
    `<p class="foot"><label>Auto-lock after <select class="panel-lock-min" aria-label="Auto-lock after">` +
    LOCK_CHOICES.map((n) => `<option value="${n}"${n === minutes ? ' selected' : ''}>${n} min</option>`).join('') +
    `</select> idle</label> <span class="panel-lock-left"></span> · <a href="/panel?logout">Lock now</a></p>` +
    `<script>window.SITE_PANEL = { lockMinutes: ${minutes} };</script><script src="/panel-lock.js" defer></script>`, 200, {}, 'wide');
}

// id: a key of PAGES, or '' for the /panel index
export async function onRequestGet({ request, env, id }) {
  if (!env.CV_SETTINGS || !env.PANEL_PASSWORD) return notSetUp();
  const url = new URL(request.url);

  if (url.searchParams.has('logout')) {
    await endSession(request, env);
    const h = new Headers({ location: url.pathname + (url.searchParams.get('locked') ? '?locked=' + encodeURIComponent(url.searchParams.get('locked').slice(0, 3)) : ''), ...noStore });
    h.append('set-cookie', 'cvp_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict');
    h.append('set-cookie', clearPendingCookie);
    return new Response(null, { status: 303, headers: h });
  }
  if (url.searchParams.has('cancel')) {
    await cancelApproval(request, env);
    return new Response(null, { status: 303, headers: { location: url.pathname, 'set-cookie': clearPendingCookie, ...noStore } });
  }

  const label = id ? PAGES[id].title : 'All pages';
  const minutes = await checkSession(request, env);
  if (!minutes && deviceOn(env)) {
    const rec = await ownRequest(request, env);
    if (rec && rec.state === 'pending') return waitPage(url.pathname, label, rec);
  }
  if (!minutes) return loginPage(url.pathname, label, url.searchParams.has('locked') ? 'Locked after ' + parseInt(url.searchParams.get('locked'), 10) + (url.searchParams.get('locked') === '1' ? ' idle minute.' : ' idle minutes.') : '');
  if (!id) return indexPage(minutes);

  // Serve the real page and add the panel to it. <base href="/"> keeps the page's relative links working.
  const cfg = PAGES[id];
  const live = await env.ASSETS.fetch(new Request(new URL(cfg.path, url), { headers: { accept: 'text/html' } }));
  // ?embed=1: the page inside the Control Panel's phone preview (no panel card; the parent page sends the look)
  const embed = url.searchParams.has('embed');
  const boot = { page: id, path: cfg.path, title: cfg.title, embed, gallery: !!cfg.gallery, research: !!cfg.research, styles: cfg.styles, colors: cfg.colors, catalog: { styles: STYLES, colors: COLORS, ownColor: OWN_COLOR_STYLES.filter((x) => !(cfg.colored || []).includes(x)) }, pages: Object.fromEntries(Object.entries(PAGES).filter(([, p]) => !p.widget).map(([k, p]) => [k, p.title])), paths: Object.fromEntries(Object.entries(PAGES).filter(([, p]) => !p.widget).map(([k, p]) => [k, p.path])), lockMinutes: minutes, lockChoices: LOCK_CHOICES };
  const out = new HTMLRewriter()
    .on('head', {
      element(el) {
        el.prepend(`<base href="/"><meta name="robots" content="noindex, nofollow"><script>window.SITE_PANEL_PREVIEW = true; window.SITE_PANEL = ${JSON.stringify(boot)};</script>`, { html: true });
        el.append('<link rel="stylesheet" href="/site-panel.css">', { html: true });
      },
    })
    .on('title', { element(el) { el.setInnerContent(`${cfg.title} · Control Panel | Farhad Shadmand`); } })
    .on('body', { element(el) { el.append('<script src="/site-panel.js" defer></script>' + (embed ? '' : '<script src="/panel-lock.js" defer></script>'), { html: true }); } })
    .transform(live);
  const headers = new Headers(out.headers);
  Object.entries(noStore).forEach(([k, v]) => headers.set(k, v));
  headers.delete('etag');
  return new Response(out.body, { status: 200, headers });
}

export async function onRequestPost({ request, env, id }) {
  if (!env.CV_SETTINGS || !env.PANEL_PASSWORD) return notSetUp();
  const url = new URL(request.url);
  const label = id ? PAGES[id].title : 'All pages';
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const failKey = 'fail:' + ip;
  const fails = parseInt((await env.CV_SETTINGS.get(failKey)) || '0', 10);
  if (fails >= MAX_FAILS) return loginPage(url.pathname, label, 'Too many wrong passwords. Try again in an hour.', 429);

  let password = '';
  try { password = String((await request.formData()).get('password') || ''); } catch {}

  if (!(await samePassword(password, String(env.PANEL_PASSWORD)))) {
    await env.CV_SETTINGS.put(failKey, String(fails + 1), { expirationTtl: 3600 });
    return loginPage(url.pathname, label, 'Wrong password.', 401);
  }

  if (deviceOn(env)) {
    const { cookie } = await startApproval(request, env, id || 'panel');
    return new Response(null, { status: 303, headers: { location: url.pathname, 'set-cookie': cookie, ...noStore } });
  }

  const token = randomToken();
  await startSession(env, token);
  return new Response(null, {
    status: 303,
    headers: {
      location: url.pathname,
      'set-cookie': `cvp_session=${token}; Path=/; Max-Age=${COOKIE_AGE}; HttpOnly; Secure; SameSite=Strict`,
      ...noStore,
    },
  });
}
