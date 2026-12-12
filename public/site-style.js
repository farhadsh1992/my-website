// Style + colour of a page, chosen in the Control Panel (/panel/<page>, worker/site_settings.js).
// Load it in <head>, not deferred, so the page is drawn in its look at once:
//   <script src="/site-style.js" data-page="cv"></script>
// Phones (640px and narrower) and computers each have their own style + colour. The last values seen are kept in
// localStorage['look:<page>'] so the page does not flash the default first.
// Sets on <html>: data-site-style, data-site-color, data-site-size, and the attributes the page's own CSS reads
// (MAP below). window.SiteLook.ready gives the full settings (cv.html reads its focus and download choice from it).
// In the Control Panel (window.SITE_PANEL_PREVIEW) the panel decides the look; this only applies the first one.
(function () {
  var script = document.currentScript;
  var page = script && script.getAttribute('data-page');
  var root = document.documentElement;

  // style + colour -> the page's own attributes
  var MAP = {
    // CV: the colour (and the cinema header) in data-cv-accent (cv-exec.css), the other styles in data-cv-layout
    // (public/cv-styles/<style>.css). Old, Copper and Cinema 2 keep their own colours.
    cv: function (s, c) {
      // Midnight/Pearl take the colour from data-site-color (cv-styles/liquid.css), not from cv-exec.css
      var own = !!OWN[s] || s === 'midnight' || s === 'pearl';
      return { 'data-cv-accent': (own ? 'blue' : c === 'doomsday' ? 'avengers' : c) + (s === 'cinema' ? '-cinema' : ''), 'data-cv-layout': s };
    },
    // My Projects, Blog, AI Twin: the first-built styles keep their attributes; every other style sits on that
    // base (colours included) and adds data-<page>-layout, read by public/<projects|blog|twin>-styles/<style>.css.
    // Old, Copper and Cinema 2 keep their own colours.
    // (Copper and Midnight / Pearl Glass take the colour here: projects-styles/copper.css, liquid.css)
    'my-projects': function (s, c) {
      return { 'data-projects-style': (ownOn(s) ? 'blue' : c) + '-' + (s === 'spotlight' ? 'spotlight' : 'glass'), 'data-projects-layout': s };
    },
    researcher: portfolio,
    'image-gallery': portfolio,
    blog: function (s, c) {
      return { 'data-blog-style': s === 'copper' ? 'copper' : OWN[s] || c === 'blue' ? 'navy' : c, 'data-blog-layout': s };
    },
    'ai-twin': function (s, c) {
      return { 'data-twin-style': s === 'old' ? 'old' : 'glass', 'data-twin-color': OWN[s] ? 'blue' : c, 'data-twin-layout': s };
    },
  };
  var OWN = { old: 1, copper: 1 };
  // styles a page builds in every colour although they keep their own elsewhere (worker/pages.js `colored`)
  var COLORED = { 'my-projects': { copper: 1 } };
  function ownOn(s) { return !!OWN[s] && !(COLORED[page] && COLORED[page][s]); }
  // Old and Copper keep their own colours (Researcher: public/portfolio-styles.css).
  function portfolio(s, c) { return { 'data-portfolio-style': s === 'research' ? 'atlas' : s, 'data-portfolio-color': OWN[s] ? 'own' : c }; }

  var DEFAULTS = {
    cv: { style: 'classic', color: 'blue' },
    'my-projects': { style: 'glass', color: 'blue' },
    researcher: { style: 'arctic', color: 'own' },
    'image-gallery': { style: 'cinema', color: 'own' },
    blog: { style: 'classic', color: 'blue' },
    'ai-twin': { style: 'glass', color: 'blue' },
  };

  var phone = window.matchMedia ? window.matchMedia('(max-width: 640px)') : { matches: false };
  function size() { return phone.matches ? 'mobile' : 'web'; }

  function apply(look) {
    if (!look || !MAP[page]) return;
    // Cinema 2 Curve = Cinema 2 (same files, colours and attributes) plus data-site-curve="on", read by the
    // "Cinema 2 Curve" block at the end of each page's Cinema 2 CSS (rounder boxes, sections and buttons).
    var curve = look.style === 'cinema2curve';
    setMode(modeOf(look));
    if (curve) look = { style: 'cinema2', color: look.color };
    var attrs = MAP[page](look.style, look.color);
    root.setAttribute('data-site-style', look.style);
    if (curve) root.setAttribute('data-site-curve', 'on'); else root.removeAttribute('data-site-curve');
    // styles with their own palette ignore the chosen colour, so house-colors.css must not decorate them either
    root.setAttribute('data-site-color', ownOn(look.style) ? 'own' : look.color);
    root.setAttribute('data-site-size', size());
    for (var k in attrs) root.setAttribute(k, attrs[k]);
  }

  // Light/dark: a look's mode is 'auto' (the visitor's ☀/🌙 choice, localStorage 'theme', dark by default), 'light'
  // or 'dark' (always; data-theme-lock hides the ☀/🌙 button, see style.css). Not chosen yet: the looks that were
  // light before modes existed stay light (Pearl Glass; Cinema 2 / Curve in White or Light blue), the others follow
  // the visitor.
  function modeOf(look) {
    if (look.mode) return look.mode;
    var lightC2 = /^cinema2/.test(look.style) && (look.color === 'white' || look.color === 'lightblue');
    return look.style === 'pearl' || lightC2 ? 'light' : 'auto';
  }
  function setMode(mode) {
    var t = mode;
    if (mode !== 'light' && mode !== 'dark') { try { t = localStorage.getItem('theme'); } catch (e) { t = null; } t = t === 'light' ? 'light' : 'dark'; }
    root.setAttribute('data-theme', t);
    if (mode === 'light' || mode === 'dark') root.setAttribute('data-theme-lock', mode); else root.removeAttribute('data-theme-lock');
    var btn = document.getElementById('theme-toggle');
    if (btn) { btn.textContent = t === 'dark' ? '☀️' : '🌙'; btn.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'); }
  }

  var looks = null;
  try { looks = JSON.parse(localStorage.getItem('look:' + page) || 'null'); } catch (e) {}
  if (!looks || !looks.web || !looks.mobile) looks = { web: DEFAULTS[page], mobile: DEFAULTS[page] };
  apply(looks[size()]);

  var ready = page && window.fetch
    ? fetch('/api/settings/' + page, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.looks) {
          looks = d.looks;
          try { localStorage.setItem('look:' + page, JSON.stringify(looks)); } catch (e) {}
          if (!window.SITE_PANEL_PREVIEW) apply(looks[size()]);
        }
        return d;
      })
      .catch(function () { return null; })
    : Promise.resolve(null);

  // Turning a tablet or resizing the window across 640px switches between the two looks.
  function onSize() { if (!window.SITE_PANEL_PREVIEW) apply(looks[size()]); }
  if (phone.addEventListener) phone.addEventListener('change', onSize); else if (phone.addListener) phone.addListener(onSize);

  window.SiteLook = { page: page, map: MAP[page], apply: apply, modeOf: modeOf, size: size, ready: ready, looks: function () { return looks; } };
})();
