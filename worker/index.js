// Cloudflare Worker for farhadshad.com. Static files in public/ are served as assets;
// only these routes run code (wrangler.toml: run_worker_first):
//   /panel, /panel/<page>       private settings panels (worker/panel.js; pages in worker/pages.js)
//   /api/settings/<page>        colour style of a page (worker/site_settings.js)
//   /api/panel/session          keeps a panel login open / sets the auto-lock time (worker/session.js)
//   /cv_panel                   old address, redirects to /panel/cv
//   /api/cv-settings            old name of /api/settings/cv
//   /api/pages                  which hideable pages are public (site.js hides menu links to the others)
//   /researcher, /image-gallery pages the panel can hide: 404 until switched on in their panel
//   /api/gallery, /api/gallery/upload, /gallery-img/<id>   Image Gallery photos edited in the panel (worker/gallery.js)
//   /api/research               Researcher table rows edited in the panel (worker/research.js)
//   /api/panel/approve/status   browser waiting for the Mac app to approve a panel login (worker/device.js)
//   /api/panel/device/pending, /api/panel/device/decide   the webiste_panel Mac app (worker/device.js)
//   /api/log/t801, /api/data/t801, /api/data/taught, /api/t801/taught   T-801 log and taught answers (worker/t801_log.js)
import { pageId, TOGGLED, PANEL_ONLY } from './pages.js';
import * as gallery from './gallery.js';
import * as research from './research.js';
import * as panel from './panel.js';
import * as settings from './site_settings.js';
import * as session from './session.js';
import * as device from './device.js';
import * as t801log from './t801_log.js';
export { Approvals } from './approvals.js';   // Durable Object for the panel login approvals (worker/device.js)

function pick(mod, method) {
  if (method === 'GET' || method === 'HEAD') return mod.onRequestGet;
  if (method === 'POST') return mod.onRequestPost;
  return null;
}
const notAllowed = () => new Response('Method not allowed', { status: 405, headers: { allow: 'GET, POST' } });
// The site has no 404.html: a small page in the site's colours with a link home.
function hiddenPage(request, env) {
  const body = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="robots" content="noindex"><title>Page not found — Farhad Shadmand</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;' +
    'background:#0c111a;color:#f0f5fc;font:16px/1.5 system-ui,sans-serif;text-align:center}a{color:#a7d0ff}</style></head><body><main>' +
    '<h1>Page not found</h1><p>This page is not available.</p><p><a href="/">farhadshad.com</a></p></main></body></html>';
  return new Response(request.method === 'HEAD' ? null : body, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
const notFound = () => new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });

// Local test over plain http (wrangler dev on localhost): Safari and other browsers drop cookies marked Secure there,
// so the panel login would never stick. Strip Secure from the cookies only in that case; the live site is https.
function localCookies(res) {
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  if (!cookies.some((c) => /;\s*Secure/i.test(c))) return res;
  const out = new Response(res.body, res);
  out.headers.delete('set-cookie');
  cookies.forEach((c) => out.headers.append('set-cookie', c.replace(/;\s*Secure/ig, '')));
  return out;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname)) {
      return localCookies(await handle(request, env, ctx));
    }
    return handle(request, env, ctx);
  },
};

async function handle(request, env, ctx) {
  {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '').replace(/\.html$/, '') || '/';

    if (path === '/cv_panel') return Response.redirect(new URL('/panel/cv', url), 301);

    let m = path.match(/^\/panel(?:\/([^/]+))?$/);
    if (m) {
      const id = m[1] ? pageId(m[1]) : '';
      if (m[1] && !id) return notFound();
      // /panel/my%20project, /panel/aitwin … → the canonical address
      if (m[1] && m[1] !== id) return Response.redirect(new URL('/panel/' + id + url.search + url.hash, url), 302);
      const handler = pick(panel, request.method);
      return handler ? handler({ request, env, ctx, id }) : notAllowed();
    }

    if (path === '/api/panel/session') {
      const handler = pick(session, request.method);
      return handler ? handler({ request, env, ctx }) : notAllowed();
    }

    if (path === '/api/panel/approve/status') return request.method === 'GET' ? device.onStatus({ request, env }) : notAllowed();
    if (path === '/api/panel/device/pending') return request.method === 'GET' ? device.onDevicePending({ request, env }) : notAllowed();
    if (path === '/api/panel/device/decide') return request.method === 'POST' ? device.onDeviceDecide({ request, env }) : notAllowed();

    if (path === '/api/log/t801') return request.method === 'POST' ? t801log.onLog({ request, env }) : notAllowed();
    if (path === '/api/data/t801') return request.method === 'GET' ? t801log.onDataGet({ request, env }) : request.method === 'POST' ? t801log.onDataPost({ request, env }) : notAllowed();
    if (path === '/api/data/taught') return request.method === 'GET' ? t801log.onTaughtGet({ request, env }) : request.method === 'POST' ? t801log.onTaughtPost({ request, env }) : notAllowed();
    if (path === '/api/t801/taught') return request.method === 'GET' || request.method === 'HEAD' ? t801log.onTaughtPublic({ env }) : notAllowed();

    if (path === '/api/pages') return settings.onRequestPages({ env });

    if (path === '/api/research') {
      const handler = pick(research, request.method);
      return handler ? handler({ request, env, ctx }) : notAllowed();
    }

    if (path === '/api/gallery' || path === '/api/gallery/upload') {
      const upload = path.endsWith('/upload');
      if (request.method === 'POST') return gallery.onRequestPost({ request, env, upload });
      if (!upload && (request.method === 'GET' || request.method === 'HEAD')) return gallery.onRequestGet({ request, env });
      return notAllowed();
    }
    m = path.match(/^\/gallery-img\/([^/]+)$/);
    if (m) return request.method === 'GET' || request.method === 'HEAD' ? gallery.serveImage({ env, id: m[1] }) : notAllowed();

    // Panel-only pages (Data): never shown to visitors; the panel reads the file straight from the assets.
    if (PANEL_ONLY[url.pathname.replace(/\/+$/, '')] || PANEL_ONLY[path]) return hiddenPage(request, env);

    // A page the panel can hide: not found while hidden; when shown, never cached long, so hiding it works at once.
    if (TOGGLED[path]) {
      if (!(await settings.isVisible(env, TOGGLED[path]))) return hiddenPage(request, env);
      const res = await env.ASSETS.fetch(request);
      const out = new Response(res.body, res);
      out.headers.set('cache-control', 'no-cache');
      return out;
    }

    m = path.match(/^\/api\/settings\/([a-z0-9-]+)$/) || (path === '/api/cv-settings' && [path, 'cv']);
    if (m) {
      const handler = pick(settings, request.method);
      return handler ? handler({ request, env, ctx, page: m[1] }) : notAllowed();
    }

    return env.ASSETS.fetch(request);
  }
}
