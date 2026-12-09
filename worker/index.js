// Cloudflare Worker for farhadshad.com. Static files in public/ are served as assets;
// only these routes run code (wrangler.toml: run_worker_first):
//   /panel, /panel/<page>       private settings panels (worker/panel.js; pages in worker/pages.js)
//   /api/settings/<page>        colour style of a page (worker/site_settings.js)
//   /api/panel/session          keeps a panel login open / sets the auto-lock time (worker/session.js)
//   /cv_panel                   old address, redirects to /panel/cv
//   /api/cv-settings            old name of /api/settings/cv
import { pageId } from './pages.js';
import * as panel from './panel.js';
import * as settings from './site_settings.js';
import * as session from './session.js';

function pick(mod, method) {
  if (method === 'GET' || method === 'HEAD') return mod.onRequestGet;
  if (method === 'POST') return mod.onRequestPost;
  return null;
}
const notAllowed = () => new Response('Method not allowed', { status: 405, headers: { allow: 'GET, POST' } });
const notFound = () => new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });

export default {
  async fetch(request, env, ctx) {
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

    m = path.match(/^\/api\/settings\/([a-z0-9-]+)$/) || (path === '/api/cv-settings' && [path, 'cv']);
    if (m) {
      const handler = pick(settings, request.method);
      return handler ? handler({ request, env, ctx, page: m[1] }) : notAllowed();
    }

    return env.ASSETS.fetch(request);
  },
};
