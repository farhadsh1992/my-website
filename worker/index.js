// Cloudflare Worker for farhadshad.com. Static files in public/ are served as assets;
// only these routes run code (wrangler.toml: run_worker_first):
//   /panel, /panel/<page>       private settings panels (worker/panel.js; pages in worker/pages.js)
//   /api/settings/<page>        colour style of a page (worker/site_settings.js)
//   /cv_panel                   old address, redirects to /panel/cv
//   /api/cv-settings            old name of /api/settings/cv
import { PAGES } from './pages.js';
import * as panel from './panel.js';
import * as settings from './site_settings.js';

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

    let m = path.match(/^\/panel(?:\/([a-z0-9-]+))?$/);
    if (m) {
      const id = m[1] || '';
      if (id && !PAGES[id]) return notFound();
      const handler = pick(panel, request.method);
      return handler ? handler({ request, env, ctx, id }) : notAllowed();
    }

    m = path.match(/^\/api\/settings\/([a-z0-9-]+)$/) || (path === '/api/cv-settings' && [path, 'cv']);
    if (m) {
      const handler = pick(settings, request.method);
      return handler ? handler({ request, env, ctx, page: m[1] }) : notAllowed();
    }

    return env.ASSETS.fetch(request);
  },
};
