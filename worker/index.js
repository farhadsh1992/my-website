// Cloudflare Worker for farhadshad.com. Static files in public/ are served as assets;
// only these routes run code (wrangler.toml: run_worker_first):
//   /cv_panel          private CV settings page (worker/cv_panel.js)
//   /api/cv-settings   colour style of the CV (worker/cv_settings.js)
import * as panel from './cv_panel.js';
import * as settings from './cv_settings.js';

const routes = { '/cv_panel': panel, '/api/cv-settings': settings };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '').replace(/\.html$/, '') || '/';
    const mod = routes[path];
    if (mod) {
      const handler = request.method === 'GET' || request.method === 'HEAD' ? mod.onRequestGet
        : request.method === 'POST' ? mod.onRequestPost : null;
      if (!handler) return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, POST' } });
      return handler({ request, env, ctx });
    }
    return env.ASSETS.fetch(request);
  },
};
