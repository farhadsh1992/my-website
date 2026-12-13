// Control Panel: loaded only by /panel/<page> (worker/panel.js adds it to the live page after login and sets
// window.SITE_PANEL = { page, title, styles, colors, catalog: { styles, colors, ownColor }, pages, paths, … }).
// - Website | Mobile: computers and phones (640px and narrower) each have their own style + colour. Mobile shows the
//   page in a phone-sized frame (/panel/<page>?embed=1), so the phone layout is what you check.
// - Style and Colour list every style and colour of the site; the ones not built for this page are greyed out
//   (worker/pages.js says which are built). Click to preview; "Save" makes it what visitors of that size see.
// - Schedule: between two dates (both included, Lisbon time) visitors see another style + colour.
// - The card's width can be changed (drag its right edge, or ⇠ ⇢); it is remembered.
// Everything is stored on Cloudflare through /api/settings/<page> (worker/site_settings.js).
(function () {
  var CFG = window.SITE_PANEL || { page: 'cv', title: 'CV', styles: [], colors: [], pages: {}, catalog: { styles: [], colors: [], ownColor: [] } };
  var CAT = CFG.catalog || { styles: [], colors: [], ownColor: [] };
  var API = '/api/settings/' + CFG.page;
  var root = document.documentElement;
  var SL = window.SiteLook || { apply: function () {} };

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // Under /panel/<page> the page has <base href="/">: keep its in-page "#section" links on this page.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    var id = a.getAttribute('href').slice(1);
    var t = id && document.getElementById(id);
    e.preventDefault();
    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', location.pathname + location.search + (id ? '#' + id : ''));
  });

  // ---- Inside the phone preview frame: show the look the Control Panel sends, and stay on this page. ----
  if (CFG.embed) {
    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'site-look') return;
      SL.apply({ style: e.data.style, color: e.data.color, mode: e.data.mode });
    });
    window.addEventListener('message', function (e) {
      if (e.origin === location.origin && e.data && e.data.type === 'cv-sections' && window.cvPages) window.cvPages.set(e.data.sections);
    });
    window.addEventListener('message', function (e) {
      if (e.origin === location.origin && e.data && e.data.type === 'cv-mnav' && window.cvMnav) window.cvMnav.set(e.data.on);
    });
    window.addEventListener('message', function (e) {
      if (e.origin === location.origin && e.data && e.data.type === 'twin-compose' && window.twinCompose) window.twinCompose.set(e.data.on);
    });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (a && !/^#/.test(a.getAttribute('href'))) e.preventDefault();
    }, true);
    try { parent.postMessage({ type: 'site-embed-ready' }, location.origin); } catch (e) {}
    return;
  }

  // Links to another page that has a Control Panel (the menu: CV, My Projects, Blog, AI Twin, the logo) open that
  // page's panel instead, so the whole site can be browsed in the Control Panel. Other links leave it.
  var PANEL_OF = {};
  Object.keys(CFG.paths || {}).forEach(function (id) { PANEL_OF[CFG.paths[id]] = id; });
  function panelHref(a) {
    if (a.target && a.target !== '_self') return null;
    var u;
    try { u = new URL(a.getAttribute('href'), document.baseURI); } catch (err) { return null; }
    if (u.origin !== location.origin) return null;
    var p = u.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
    if (p.length > 1) p = p.replace(/\/+$/, '');
    var id = PANEL_OF[p];
    return id ? '/panel/' + id + u.search + u.hash : null;
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.classList.contains('lang-pick') || /^#/.test(a.getAttribute('href'))) return;
    var to = panelHref(a);
    if (!to) return;
    e.preventDefault();
    if (e.metaKey || e.ctrlKey || e.shiftKey) window.open(to, '_blank'); else location.href = to;
  });
  // Show the panel address on hover and for "open in new tab" too.
  function markLinks() {
    document.querySelectorAll('a[href]:not(.lang-pick):not([data-panel-href])').forEach(function (a) {
      if (/^#/.test(a.getAttribute('href'))) return;
      var to = panelHref(a);
      if (to) { a.setAttribute('data-panel-href', ''); a.setAttribute('href', to); }
    });
  }
  // A button in the site's top bar that opens this page as visitors see it, in a new tab.
  (function addPublicButton() {
    var nav = document.querySelector('.site-nav-links');
    if (!nav) return;
    var a = document.createElement('a');
    a.className = 'panel-public-btn';
    a.href = CFG.path || '/';
    a.target = '_blank';
    a.rel = 'noopener';
    a.setAttribute('data-panel-href', '');
    a.title = 'Open the public website in a new tab';
    a.innerHTML = '<span aria-hidden="true">↗</span><b>Public site</b>';
    a.addEventListener('click', function () { a.href = (CFG.path || '/') + location.hash; });
    var before = nav.querySelector('#theme-toggle');
    if (before) nav.insertBefore(a, before); else nav.appendChild(a);
  })();
  // Panel only: a "Data" button after AI Twin in the menu, styled like Public site so it reads as not public.
  (function addDataButton() {
    var twin = document.querySelector('.site-nav-links a[data-hide-gate="ai-twin"], .site-nav-links a[href$="ai-twin.html"], .site-nav-links a[href$="/ai-twin"]');
    if (!twin || document.querySelector('.panel-data-btn')) return;
    var a = document.createElement('a');
    a.className = 'panel-public-btn panel-data-btn' + (CFG.page === 'data' ? ' active' : '');
    a.href = '/panel/data';
    a.setAttribute('data-panel-href', '');
    a.title = 'Data: T-801 conversations and blog community (panel only, not on the public site)';
    a.innerHTML = '<span aria-hidden="true">🔒</span><b>Data</b>';
    twin.parentNode.insertBefore(a, twin.nextSibling);
  })();
  markLinks();
  new MutationObserver(markLinks).observe(document.body, { childList: true, subtree: true });

  // ---- Catalogue ----
  var BUILT_S = CFG.styles || [], BUILT_C = CFG.colors || [];
  var COLORS = (CAT.colors || []).filter(function (c) { return c.id !== 'own' || BUILT_C.indexOf('own') >= 0; });
  var SIZES = { web: 'Website', mobile: 'Mobile' };
  var ICON = { web: '🖥', mobile: '📱' };
  function find(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }
  function sName(id) { var s = find(CAT.styles, id); return s ? s.name : id; }
  function cName(id) { var c = find(CAT.colors, id); return c ? c.name : id; }
  function ownColor(style) { return (CAT.ownColor || []).indexOf(style) >= 0; }
  var MODE_NAMES = { auto: 'visitor’s light/dark', light: 'light', dark: 'dark' };
  function modeOf(l) { return SL && SL.modeOf ? SL.modeOf(l) : (l.mode || 'auto'); }
  function lookName(l) { return l ? sName(l.style) + (ownColor(l.style) ? '' : ' · ' + cName(l.color)) + ' · ' + MODE_NAMES[modeOf(l)] : '—'; }
  function same(a, b) { return !!a && !!b && a.style === b.style && (a.color === b.color || ownColor(a.style)) && modeOf(a) === modeOf(b); }
  function lookCopy(l) { var o = { style: l.style, color: l.color }; if (l.mode) o.mode = l.mode; return o; }
  function nice(d) {
    var p = d.split('-');
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
  function sw(x) { return '<span class="cvp-sw" style="--a:' + x.sw[0] + ';--b:' + x.sw[1] + '"></span>'; }

  var state = null;          // the saved settings (GET /api/settings/<page>)
  var size = 'web';          // the size being edited
  var picks = { web: null, mobile: null }; // what is being previewed for each size

  // ---- The card ----
  var box = document.createElement('aside');
  box.className = 'cvp';
  box.setAttribute('aria-label', 'Control Panel · ' + CFG.title);
  box.innerHTML =
    '<div class="cvp-head"><strong>Control Panel</strong><select class="cvp-pages" aria-label="Open the Control Panel of another page"></select>' +
    '<button type="button" class="cvp-w" data-d="-60" title="Narrower" aria-label="Make the panel narrower">⇠</button>' +
    '<button type="button" class="cvp-w" data-d="60" title="Wider" aria-label="Make the panel wider">⇢</button>' +
    '<button type="button" class="cvp-min" aria-expanded="true" title="Hide/show">–</button></div>' +
    '<div class="cvp-resize" title="Drag to change the width" aria-hidden="true"></div>' +
    '<div class="cvp-body">' +
    '<div class="cvp-size" role="tablist" aria-label="Screen size">' +
    '<button type="button" role="tab" data-size="web"><span aria-hidden="true">🖥</span> Website</button>' +
    '<button type="button" role="tab" data-size="mobile"><span aria-hidden="true">📱</span> Mobile</button></div>' +
    '<p class="cvp-live">Reading the live settings…</p>' +
    '<fieldset class="cvp-dl cvp-vis" hidden><legend>Public page</legend>' +
    '<label class="cvp-switch"><input type="checkbox" role="switch" class="cvp-vis-box"><span class="cvp-switch-track" aria-hidden="true"></span>' +
    '<span><b class="cvp-switch-state">Active</b><small>Active: visitors can open the page. Inactive: it answers “not found” and its menu links are hidden on every page. The Control Panel still shows it.</small></span></label>' +
    '</fieldset>' +
    '<h3 class="cvp-h">Style <small class="cvp-for"></small></h3>' +
    '<div class="cvp-grid cvp-styles" role="radiogroup" aria-label="Style"></div>' +
    '<h3 class="cvp-h">Colour <small class="cvp-for"></small></h3>' +
    '<p class="cvp-hint cvp-colnote" hidden></p>' +
    '<div class="cvp-grid cvp-colors" role="radiogroup" aria-label="Colour"></div>' +
    '<h3 class="cvp-h">Light / dark <small class="cvp-for"></small></h3>' +
    '<div class="cvp-modes" role="radiogroup" aria-label="Light or dark mode">' +
    '<button type="button" role="radio" data-mode="auto"><span aria-hidden="true">◐</span> Visitor’s choice<small>☀/🌙 button, dark by default</small></button>' +
    '<button type="button" role="radio" data-mode="light"><span aria-hidden="true">☀</span> Light<small>always; no ☀/🌙 button</small></button>' +
    '<button type="button" role="radio" data-mode="dark"><span aria-hidden="true">🌙</span> Dark<small>always; no ☀/🌙 button</small></button></div>' +
    '<div class="cvp-savebar"><button type="button" class="cvp-save" disabled>Saved</button>' +
    '<button type="button" class="cvp-both" disabled title="Save this style and colour for computers and phones">Save for both</button></div>' +
    '<p class="cvp-msg" role="status"></p>' +
    '<fieldset class="cvp-dl cvp-dlc" hidden><legend>Download CV button gives</legend>' +
    '<label><input type="radio" name="cvp-dl" value="page"> <span><b>PDF made from this page</b><small>Opens the print window (Save as PDF)</small></span></label>' +
    '<label><input type="radio" name="cvp-dl" value="pdf"> <span><b>Résumé file</b><small><a href="/assets/documents/farhad-shadmand-resume.pdf" target="_blank" rel="noopener">farhad-shadmand-resume.pdf</a></small></span></label>' +
    '</fieldset>' +
    '<fieldset class="cvp-dl cvp-secs" hidden><legend>Sections on <span class="cvp-secs-size">computers</span></legend>' +
    '<label><input type="radio" name="cvp-secs" value="scroll"> <span><b>Scroll</b><small>One long page, scroll down through every section</small></span></label>' +
    '<label><input type="radio" name="cvp-secs" value="pages"> <span><b>Pages</b><small>One section at a time, turned left and right (section bar, ← → buttons, arrow keys, swipe)</small></span></label>' +
    '</fieldset>' +
    '<fieldset class="cvp-dl cvp-mnav" hidden><legend>Section menu on phones</legend>' +
    '<label class="cvp-switch"><input type="checkbox" role="switch" class="cvp-mnav-box"><span class="cvp-switch-track" aria-hidden="true"></span>' +
    '<span><b class="cvp-mnav-state">Active</b><small>A bar over the CV sections on phones: ☰ lists every section, and the wheel in the middle shows the section you are in — drag it up or down to move to another one. Switch to Mobile to try it in the phone frame.</small></span></label>' +
    '</fieldset>' +
    '<fieldset class="cvp-dl cvp-compose" hidden><legend>Writing on phones</legend>' +
    '<label><input type="radio" name="cvp-compose" value="bar"> <span><b>Ask bar</b><small>The usual “Ask me” bar under the chat.</small></span></label>' +
    '<label><input type="radio" name="cvp-compose" value="box"> <span><b>Message box</b><small>A tap on “Ask me” opens a message box right in the chat; the question is written there and sent with its ➤. The bar hides while the keyboard is up.</small></span></label>' +
    '<label><input type="radio" name="cvp-compose" value="inline"> <span><b>In the chat</b><small>No bar under the chat: the “Ask me” box and Send sit in the chat, right after the last message. Switch to Mobile to try it in the phone frame.</small></span></label>' +
    '</fieldset>' +
    '<fieldset class="cvp-dl cvp-banner" hidden><legend>Banner (top of the blog)</legend>' +
    '<label><input type="checkbox" name="bar"> <span><b>Show the banner menu bar</b><small>Flags · Physics · Deep learning · Play animation. Off: visitors cannot switch or pause.</small></span></label>' +
    '<label><input type="checkbox" name="autoplay"> <span><b>Play the animation always</b><small>Plays by itself. Off: a still picture until the visitor presses Play.</small></span></label>' +
    '<p class="cvp-banner-k">Animations shown to visitors <small>(one picked at random each visit)</small></p>' +
    '<label class="cvp-banner-t"><input type="checkbox" name="topic" value="flags"> <span><b>Flags</b></span></label>' +
    '<label class="cvp-banner-t"><input type="checkbox" name="topic" value="physics"> <span><b>Physics</b></span></label>' +
    '<label class="cvp-banner-t"><input type="checkbox" name="topic" value="dl"> <span><b>Deep learning</b></span></label>' +
    '</fieldset>' +
    '<fieldset class="cvp-dl cvp-fx" hidden><legend>Focus area highlights</legend>' +
    '<p class="cvp-fx-text">Click a focus area on the CV. Then every part of the CV gets a small button: <b>−</b> removes a highlighted part from that area, <b>+</b> adds a part. Saved for all visitors.</p>' +
    '<p class="cvp-fx-now"></p>' +
    '<button type="button" class="cvp-fx-reset" hidden>Undo all changes of this area</button>' +
    '</fieldset>' +
    '<details class="cvp-sched" open><summary>Schedule a style</summary>' +
    '<form class="cvp-form">' +
    '<label class="cvp-field">Style<select name="style"></select></label>' +
    '<label class="cvp-field">Colour<select name="color"></select></label>' +
    '<label class="cvp-field cvp-field--wide">For<select name="size"><option value="both">Website and mobile</option><option value="web">Website (computers)</option><option value="mobile">Mobile (phones)</option></select></label>' +
    '<label class="cvp-field">From<input type="date" name="from" required></label>' +
    '<label class="cvp-field">To<input type="date" name="to" required></label>' +
    '<button type="submit" class="cvp-add">Add period</button>' +
    '</form>' +
    '<ul class="cvp-list"></ul>' +
    '<p class="cvp-hint">Both days are included (Lisbon time). Outside every period visitors see the saved style.</p>' +
    '</details>' +
    '<p class="cvp-foot"><a href="' + (CFG.path || '/') + '" class="cvp-public" target="_blank" rel="noopener">Open the public page</a> · <a href="/panel">All pages</a> · <a href="/panel?logout">Lock now</a></p>' +
    '<p class="cvp-foot cvp-lock"><label>Auto-lock after <select class="panel-lock-min" aria-label="Auto-lock after">' +
    (CFG.lockChoices || [1, 2, 5, 10, 15, 30, 60]).map(function (n) { return '<option value="' + n + '"' + (n === CFG.lockMinutes ? ' selected' : '') + '>' + n + ' min</option>'; }).join('') +
    '</select> idle</label> <span class="panel-lock-left"></span></p>' +
    '</div>';
  document.body.appendChild(box);

  var pagesSel = box.querySelector('.cvp-pages');
  Object.keys(CFG.pages || {}).forEach(function (id) {
    var o = document.createElement('option');
    o.value = id;
    o.textContent = CFG.pages[id];
    o.selected = id === CFG.page;
    pagesSel.appendChild(o);
  });
  pagesSel.addEventListener('change', function () { location.href = '/panel/' + pagesSel.value; });

  // ---- Width: drag the right edge, or ⇠ ⇢ (remembered in localStorage) ----
  var MIN_W = 280;
  function maxW() { return Math.max(MIN_W, Math.min(820, window.innerWidth - 32)); }
  function setWidth(w, keep) {
    w = Math.round(Math.max(MIN_W, Math.min(maxW(), w)));
    box.style.width = w + 'px';
    if (keep) try { localStorage.setItem('cvp-width', String(w)); } catch (e) {}
    placePhone();
  }
  var savedW = 0;
  try { savedW = parseInt(localStorage.getItem('cvp-width') || '0', 10); } catch (e) {}
  if (savedW) setWidth(savedW);
  box.querySelectorAll('.cvp-w').forEach(function (b) {
    b.addEventListener('click', function () { setWidth(box.getBoundingClientRect().width + parseInt(b.dataset.d, 10), true); });
  });
  (function () {
    var grip = box.querySelector('.cvp-resize');
    var startX = 0, startW = 0;
    function move(e) { setWidth(startW + e.clientX - startX, false); }
    function up(e) {
      grip.releasePointerCapture && grip.releasePointerCapture(e.pointerId);
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', up);
      box.classList.remove('is-resizing');
      setWidth(box.getBoundingClientRect().width, true);
    }
    grip.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      startX = e.clientX; startW = box.getBoundingClientRect().width;
      grip.setPointerCapture && grip.setPointerCapture(e.pointerId);
      box.classList.add('is-resizing');
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
    });
  })();
  window.addEventListener('resize', function () { if (box.style.width) setWidth(parseInt(box.style.width, 10)); else placePhone(); });

  // ---- Phone preview (Mobile): the page in a 390 × 844 frame ----
  var phone = null, frame = null, frameReady = false;
  function placePhone() {
    if (!phone || phone.hidden) return;
    var left = box.getBoundingClientRect().right + 24;
    var w = Math.max(240, window.innerWidth - left - 24);
    var k = Math.min(1, (window.innerHeight - 90) / 844, w / 390);
    phone.style.left = left + 'px';
    phone.style.setProperty('--k', k.toFixed(3));
  }
  function showPhone(on) {
    if (on && !phone) {
      phone = document.createElement('div');
      phone.className = 'cvp-phone';
      phone.innerHTML = '<div class="cvp-phone-frame"><iframe title="Phone preview of this page" src="/panel/' + CFG.page + '?embed=1"></iframe></div>' +
        '<p class="cvp-phone-cap">Phone preview · 390 × 844 · what visitors on phones see</p>';
      document.body.appendChild(phone);
      frame = phone.querySelector('iframe');
      window.addEventListener('message', function (e) {
        if (e.origin === location.origin && e.data && e.data.type === 'site-embed-ready' && e.source === frame.contentWindow) { frameReady = true; sendToPhone(); }
      });
    }
    if (!phone) return;
    phone.hidden = !on;
    document.body.classList.toggle('cvp-phone-on', on);
    placePhone();
  }
  function sendToPhone() {
    if (frameReady && frame && picks.mobile) frame.contentWindow.postMessage({ type: 'site-look', style: picks.mobile.style, color: picks.mobile.color, mode: modeOf(picks.mobile) }, location.origin);
    if (frameReady && frame && state && state.sections) frame.contentWindow.postMessage({ type: 'cv-sections', sections: state.sections }, location.origin);
    if (frameReady && frame && state && typeof state.mnav === 'boolean') frame.contentWindow.postMessage({ type: 'cv-mnav', on: state.mnav }, location.origin);
    if (frameReady && frame && state && state.compose != null) frame.contentWindow.postMessage({ type: 'twin-compose', on: state.compose }, location.origin);
  }

  // ---- Style and colour grids ----
  var sGrid = box.querySelector('.cvp-styles');
  var cGrid = box.querySelector('.cvp-colors');
  var colNote = box.querySelector('.cvp-colnote');
  var saveBtn = box.querySelector('.cvp-save');
  var bothBtn = box.querySelector('.cvp-both');
  var msg = box.querySelector('.cvp-msg');
  var liveEl = box.querySelector('.cvp-live');
  var form = box.querySelector('.cvp-form');
  var list = box.querySelector('.cvp-list');

  function option(x, kind, built) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'cvp-opt' + (built ? '' : ' is-off');
    b.dataset[kind] = x.id;
    b.setAttribute('role', 'radio');
    if (!built) { b.setAttribute('aria-disabled', 'true'); b.title = 'Not built for this page yet'; }
    b.innerHTML = sw(x) + '<span class="cvp-name">' + esc(x.name) + '</span><span class="cvp-note">' + esc(built ? x.note : 'Not built for this page yet') + '</span>';
    b.addEventListener('click', function () {
      if (b.classList.contains('is-off') || !picks[size]) return;
      var next = lookCopy(picks[size]);
      next[kind] = x.id;
      preview(next);
    });
    return b;
  }
  CAT.styles.forEach(function (s) { sGrid.appendChild(option(s, 'style', BUILT_S.indexOf(s.id) >= 0)); });
  COLORS.forEach(function (c) { cGrid.appendChild(option(c, 'color', BUILT_C.indexOf(c.id) >= 0)); });
  BUILT_S.forEach(function (id) { var o = document.createElement('option'); o.value = id; o.textContent = sName(id); form.elements.style.appendChild(o); });
  BUILT_C.forEach(function (id) { var o = document.createElement('option'); o.value = id; o.textContent = cName(id); form.elements.color.appendChild(o); });

  box.querySelectorAll('.cvp-size button').forEach(function (b) {
    b.addEventListener('click', function () { setSize(b.dataset.size); });
  });
  var mGrid = box.querySelector('.cvp-modes');
  mGrid.querySelectorAll('button').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!picks[size]) return;
      var next = lookCopy(picks[size]);
      next.mode = b.dataset.mode;
      preview(next);
    });
  });
  function setSize(s) {
    size = s;
    showPhone(s === 'mobile');
    if (s === 'mobile') sendToPhone();
    msg.textContent = '';
    showSections();
    refresh();
  }

  function preview(look) {
    picks[size] = look;
    if (size === 'web') SL.apply(look); else sendToPhone();
    msg.textContent = state && state.looks && !same(look, state.looks[size]) ? 'Preview only. Visitors on ' + (size === 'web' ? 'computers' : 'phones') + ' see ' + lookName(state.looks[size]) + '.' : '';
    refresh();
  }

  function refresh() {
    box.querySelectorAll('.cvp-size button').forEach(function (b) {
      var on = b.dataset.size === size;
      b.setAttribute('aria-selected', String(on));
      b.classList.toggle('is-on', on);
    });
    box.querySelectorAll('.cvp-for').forEach(function (el) { el.textContent = '· ' + SIZES[size]; });
    var p = picks[size];
    var live = state && state.looks ? state.looks[size] : null;
    var base = state && state.base ? state.base[size] : null;
    sGrid.querySelectorAll('.cvp-opt').forEach(function (b) {
      b.setAttribute('aria-checked', String(!!p && b.dataset.style === p.style));
      b.classList.toggle('is-live', !!live && b.dataset.style === live.style);
      b.classList.toggle('is-base', !!base && b.dataset.style === base.style);
    });
    mGrid.querySelectorAll('button').forEach(function (b) {
      var on = !!p && modeOf(p) === b.dataset.mode;
      b.setAttribute('aria-checked', String(on));
      b.classList.toggle('is-on', on);
      b.classList.toggle('is-live', !!live && modeOf(live) === b.dataset.mode);
    });
    var own = !!p && ownColor(p.style);
    colNote.hidden = !own;
    if (own) colNote.textContent = sName(p.style) + ' keeps its own colours: the colour choice does not change it.';
    cGrid.classList.toggle('is-muted', own);
    cGrid.querySelectorAll('.cvp-opt').forEach(function (b) {
      b.setAttribute('aria-checked', String(!!p && b.dataset.color === p.color));
      b.classList.toggle('is-live', !!live && !ownColor(live.style) && b.dataset.color === live.color);
      b.classList.toggle('is-base', !!base && !ownColor(base.style) && b.dataset.color === base.color);
    });
    if (!state) return;
    if (!BUILT_S.length) {
      liveEl.innerHTML = 'No style is built for <b>' + esc(CFG.title) + '</b> yet. All styles and colours are listed so you can see what is planned.';
      saveBtn.disabled = bothBtn.disabled = true;
      saveBtn.textContent = 'Nothing to save';
      return;
    }
    var line = function (s) {
      var a = state.active && state.active[s];
      return '<span class="cvp-line' + (s === size ? ' is-on' : '') + '"><span aria-hidden="true">' + ICON[s] + '</span> ' + SIZES[s] + ': <b>' + esc(lookName(state.looks[s])) + '</b>' +
        (a ? ' <span class="cvp-tag">scheduled until ' + esc(nice(a.to)) + '</span>' : '') + '</span>';
    };
    liveEl.innerHTML = ('visible' in state && !state.visible ? '<span class="cvp-tag cvp-tag--off">Hidden from the public</span><br>' : '') +
      'Visitors see now:<br>' + line('web') + '<br>' + line('mobile');
    var changed = !!p && !same(p, base);
    saveBtn.disabled = !changed;
    saveBtn.textContent = changed ? 'Save for ' + SIZES[size] : 'Saved for ' + SIZES[size];
    var other = size === 'web' ? 'mobile' : 'web';
    bothBtn.disabled = !p || (same(p, base) && same(p, state.base[other]));
    renderSchedule();
  }

  function renderSchedule() {
    list.innerHTML = '';
    if (!state.schedule.length) { list.innerHTML = '<li class="cvp-empty">No scheduled periods.</li>'; return; }
    state.schedule.forEach(function (p, i) {
      var li = document.createElement('li');
      var status = p.to < state.today ? 'past' : p.from > state.today ? 'upcoming' : 'now';
      var c = find(CAT.colors, p.color) || find(CAT.styles, p.style);
      li.className = 'cvp-period is-' + status;
      li.innerHTML = sw(ownColor(p.style) ? find(CAT.styles, p.style) : c).replace('cvp-sw', 'cvp-sw cvp-sw--sm') +
        '<span class="cvp-period-text"><b>' + esc(lookName(p)) + '</b> <span class="cvp-badge">' + status + '</span><br>' +
        esc(p.size === 'both' ? 'Website and mobile' : SIZES[p.size]) + ' · ' + esc(nice(p.from)) + ' → ' + esc(nice(p.to)) + '</span>' +
        '<button type="button" class="cvp-del" aria-label="Remove this period" title="Remove">✕</button>';
      li.querySelector('.cvp-period-text').addEventListener('click', function () {
        if (p.size !== 'both' && p.size !== size) setSize(p.size);
        preview(lookCopy(p));
      });
      li.querySelector('.cvp-del').addEventListener('click', function () {
        var next = state.schedule.slice();
        next.splice(i, 1);
        send({ schedule: next }, 'Period removed.');
      });
      list.appendChild(li);
    });
  }

  function send(body, okText) {
    msg.textContent = 'Saving…';
    return fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.d.error || 'Save failed');
        state = res.d;
        if (state.looks) try { localStorage.setItem('look:' + CFG.page, JSON.stringify(state.looks)); } catch (e) {}
        msg.textContent = okText;
        refresh();
        return true;
      })
      .catch(function (e) { msg.textContent = e.message.indexOf('Not logged in') === 0 ? 'Session ended: reload to log in again.' : e.message; refresh(); return false; });
  }

  saveBtn.addEventListener('click', function () {
    var p = picks[size];
    if (p) send({ look: { size: size, style: p.style, color: p.color, mode: modeOf(p) } }, SIZES[size] + ' visitors now get ' + lookName(p) + '.');
  });
  bothBtn.addEventListener('click', function () {
    var p = picks[size];
    if (!p) return;
    picks.web = lookCopy(p); picks.mobile = lookCopy(p);
    SL.apply(picks.web); sendToPhone();
    send({ look: { size: 'both', style: p.style, color: p.color, mode: modeOf(p) } }, 'Computers and phones now get ' + lookName(p) + '.');
  });

  // Pages with `toggle`: show or hide the public page.
  var vis = box.querySelector('.cvp-vis');
  var visBox = box.querySelector('.cvp-vis-box');
  function showVis() { box.querySelector('.cvp-switch-state').textContent = visBox.checked ? 'Active — shown to visitors' : 'Inactive — hidden from visitors'; }
  visBox.addEventListener('change', function () {
    var on = visBox.checked;
    showVis();
    send({ visible: on }, on ? 'The page is now public, and its menu links show on every page.' : 'The page is now hidden: visitors get “not found”.');
  });

  form.elements.from.addEventListener('change', function () {
    if (form.elements.to.value < form.elements.from.value) form.elements.to.value = form.elements.from.value;
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!state) return;
    var p = { style: form.elements.style.value, color: form.elements.color.value, size: form.elements.size.value, from: form.elements.from.value, to: form.elements.to.value };
    if (!p.from || !p.to || p.from > p.to) { msg.textContent = 'The start date must be on or before the end date.'; return; }
    var clash = state.schedule.filter(function (q) { return q.from <= p.to && p.from <= q.to && (q.size === 'both' || p.size === 'both' || q.size === p.size); })[0];
    send({ schedule: state.schedule.concat([p]) },
      lookName(p) + ' scheduled ' + nice(p.from) + ' → ' + nice(p.to) + '.' +
      (clash ? ' It overlaps ' + lookName(clash) + '; the period that starts first wins.' : ''));
  });

  refresh();
  fetch(API, { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      state = d;
      if (d.base) {
        picks.web = lookCopy(d.base.web);
        picks.mobile = lookCopy(d.base.mobile);
        SL.apply(picks.web);
      }
      form.elements.from.value = d.today;
      form.elements.to.value = d.today;
      box.querySelector('.cvp-sched').hidden = !BUILT_S.length;
      vis.hidden = !('visible' in d);
      if ('visible' in d) { visBox.checked = d.visible; showVis(); }
      showDownload();
      showSections();
      showMnav();
      showCompose();
      showBanner();
      setupPortraitBar();
      setupResearchBars();
      setupSecBars();
      setupProjectBars();
      setupHeroBar();
      setupFocus();
      refresh();
    })
    .catch(function () { msg.textContent = 'Could not read the live settings.'; });

  // CV only: what the Download CV button gives, for every visitor (state.download: 'page' or 'pdf').
  var dl = box.querySelector('.cvp-dlc');
  function showDownload() {
    if (!state || !state.downloads) return;
    dl.hidden = false;
    dl.querySelectorAll('input').forEach(function (r) { r.checked = r.value === state.download; });
    window.CV_DOWNLOAD = state.download;
  }
  dl.addEventListener('change', function (e) {
    var v = e.target.value;
    send({ download: v }, 'Download CV now gives ' + (v === 'pdf' ? 'the résumé file.' : 'a PDF made from the page.')).then(showDownload);
  });

  // Researcher only: a bar above the portrait — Shown/Hidden switch, upload a new photo from this computer
  // (shrunk to ≤ 1400 px WebP, stored by POST /api/gallery/upload) and Reset to the original.
  var portraitReady = false;
  function setupPortraitBar() {
    if (portraitReady || !state || !state.portrait || CFG.page !== 'researcher') return;
    var fig = document.querySelector('.research-hero .port-art.is-portrait');
    if (!fig) return;
    portraitReady = true;
    var hero = fig.closest('.research-hero');
    hero.classList.add('cvp-has-secbar');
    var bar = document.createElement('div');
    bar.className = 'cvp-secbar cvp-portrait-bar';
    bar.innerHTML = '<label class="cvp-secbar-sw" title="Show my photo to visitors"><input type="checkbox" role="switch"><span class="cvp-switch-track" aria-hidden="true"></span><span class="cvp-secbar-state"></span></label>' +
      '<label class="cvp-secbar-btn cvp-portrait-up" title="Upload a new photo from this computer">⬆︎ Change photo<input type="file" accept="image/*" hidden></label>' +
      '<button type="button" class="cvp-secbar-btn cvp-portrait-reset" title="Use the original photo again">Reset</button>';
    hero.appendChild(bar);
    // keep the bar just above the photo, centred on it (the photo moves between styles and sizes)
    function place() {
      var h = hero.getBoundingClientRect(), r = fig.getBoundingClientRect();
      if (!r.width) { bar.style.top = '8px'; bar.style.left = ''; bar.style.right = '8px'; return; }
      var top = Math.max(4, r.top - h.top - bar.offsetHeight - 6);
      var left = Math.min(Math.max(4, r.left - h.left + r.width / 2 - bar.offsetWidth / 2), h.width - bar.offsetWidth - 4);
      bar.style.top = top + 'px'; bar.style.left = left + 'px'; bar.style.right = 'auto';
    }
    window.addEventListener('resize', place);
    new MutationObserver(place).observe(document.documentElement, { attributes: true, attributeFilter: ['data-portfolio-style', 'data-portfolio-color', 'data-site-size'] });
    setTimeout(place, 50); setTimeout(place, 600);
    var sw = bar.querySelector('input[type="checkbox"]');
    function draw() {
      var p = state.portrait;
      sw.checked = p.show;
      bar.querySelector('.cvp-secbar-state').textContent = p.show ? 'Photo shown' : 'Photo hidden';
      bar.classList.toggle('is-hidden', !p.show);
      bar.querySelector('.cvp-portrait-reset').hidden = !p.src;
      if (window.pfPortrait) window.pfPortrait.apply(p);
      setTimeout(place, 30);
    }
    function save(p, text) { return send({ portrait: p }, text).then(draw); }
    sw.addEventListener('change', function () {
      save({ show: sw.checked, src: state.portrait.src }, sw.checked ? 'Your photo is shown to visitors.' : 'Your photo is hidden from visitors.');
    });
    bar.querySelector('.cvp-portrait-reset').addEventListener('click', function () {
      if (!confirm('Use the original photo again?')) return;
      save({ show: state.portrait.show, src: null }, 'The original photo is back.');
    });
    bar.querySelector('.cvp-portrait-up input').addEventListener('change', function (e) {
      var f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      msg.textContent = 'Uploading the photo…';
      shrinkImage(f, 1400).then(function (blob) {
        return fetch('/api/gallery/upload', { method: 'POST', headers: { 'content-type': blob.type || 'application/octet-stream' }, body: blob, credentials: 'same-origin' });
      }).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Upload failed.'); return d; }); })
        .then(function (d) { return save({ show: state.portrait.show, src: d.src }, 'New photo saved for all visitors.'); })
        .catch(function (err) { msg.textContent = err.message; });
    });
    draw();
  }
  // Researcher only: a bar on each section (top, Main research areas, Papers; public/pf-content.js): Public/Hidden
  // switch and ✎ Edit. While editing, texts are written in place and both tables get "+ Add row" and a ✕ on every
  // row. Texts and the areas table go to state.content (KV content:researcher); the Papers rows to /api/research.
  var resReady = false;
  function setupResearchBars() {
    var C = window.pfContent, R = window.pfResearch;
    if (resReady || !C || !state || !state.content || CFG.page !== 'researcher') return;
    resReady = true;
    C.apply(state.content, true);
    var NAMES = { hero: 'Top of the page', areas: 'Main research areas', research: 'Papers' };
    var LANG_NAME = { en: 'English', pt: 'Portuguese', nl: 'Dutch', de: 'German', fr: 'French', it: 'Italian', es: 'Spanish' };
    var FIELDS = ['title', 'meta', 'problem', 'method', 'role', 'outcome'];
    var allPapers = null; // the full /api/research list (other types are kept as they are)
    fetch('/api/research', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      allPapers = (d && d.rows) || [];
      if (R) R.show(allPapers);
    }).catch(function () {});
    function copy() { return JSON.parse(JSON.stringify(state.content)); }
    function save(c, text) { return send({ content: c }, text).then(function (ok) { if (ok) C.apply(state.content, true); paintAll(); return ok; }); }
    var bars = [];
    function paintAll() { bars.forEach(function (b) { b.paint(); }); }
    C.sections().forEach(function (s) {
      var sec = s.el, key = s.key, name = NAMES[key];
      var table = key === 'hero' ? null : sec.querySelector('.port-table tbody');
      var bar = document.createElement('div');
      bar.className = 'cvp-secbar cvp-res-secbar';
      bar.setAttribute('contenteditable', 'false');
      bar.innerHTML =
        '<label class="cvp-secbar-sw" title="Show this section to visitors"><input type="checkbox" role="switch"><span class="cvp-switch-track" aria-hidden="true"></span><span class="cvp-secbar-state"></span></label>' +
        '<button type="button" class="cvp-secbar-btn cvp-secbar-edit">✎ Edit</button>' +
        (table ? '<button type="button" class="cvp-secbar-btn cvp-secbar-add" hidden>+ Add row</button>' : '') +
        '<button type="button" class="cvp-secbar-btn cvp-secbar-save" hidden>Save</button>' +
        '<button type="button" class="cvp-secbar-btn cvp-secbar-cancel" hidden>Cancel</button>' +
        '<button type="button" class="cvp-secbar-btn cvp-secbar-reset" hidden title="Put this section back to researcher.html">Reset</button>' +
        '<span class="cvp-secbar-note" hidden></span>';
      sec.classList.add('cvp-has-secbar');
      sec.prepend(bar);
      if (key === 'hero') bar.classList.add('cvp-res-herobar');
      var sw = bar.querySelector('input'), stateEl = bar.querySelector('.cvp-secbar-state');
      var bEdit = bar.querySelector('.cvp-secbar-edit'), bAdd = bar.querySelector('.cvp-secbar-add'), bSave = bar.querySelector('.cvp-secbar-save'),
        bCancel = bar.querySelector('.cvp-secbar-cancel'), bReset = bar.querySelector('.cvp-secbar-reset'), note = bar.querySelector('.cvp-secbar-note');
      var editing = false, before = null;
      var edited = function () {
        var c = state.content;
        return C.parts(sec).some(function (el) { return c.text[C.idOf(el)]; }) ||
          (key === 'areas' && (c.rows.removed.length || c.rows.added.length));
      };
      bar.paint = function () {
        var on = state.content.hidden.indexOf(key) < 0;
        sw.checked = on;
        stateEl.textContent = on ? 'Public' : 'Hidden';
        bar.classList.toggle('is-hidden', !on);
        bReset.hidden = editing || !edited();
      };
      bars.push(bar);
      sw.addEventListener('change', function () {
        var c = copy();
        c.hidden = c.hidden.filter(function (x) { return x !== key; });
        if (!sw.checked) c.hidden.push(key);
        save(c, name + (sw.checked ? ' is shown to visitors again.' : ' is now hidden from visitors.'));
      });
      function rowEditables(tr) { return [].slice.call(tr.querySelectorAll('[data-f]')); }
      function rows() { return table ? [].slice.call(table.rows) : []; }
      function editables() {
        var list = C.parts(sec).slice();
        rows().forEach(function (tr) { if (key === 'research' || tr.hasAttribute('data-added')) list = list.concat(rowEditables(tr)); });
        return list;
      }
      function addX(tr) {
        if (tr.querySelector('.pf-row-x')) return;
        var x = document.createElement('button');
        x.type = 'button'; x.className = 'pf-row-x'; x.setAttribute('contenteditable', 'false');
        x.title = 'Remove this row (click again to keep it)'; x.textContent = '✕';
        x.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          if (tr.hasAttribute('data-new')) { tr.remove(); return; }
          tr.classList.toggle('pf-row-off');
        });
        (tr.querySelector('th') || tr.firstElementChild).prepend(x);
        if (key === 'research' && !tr.querySelector('.pf-url')) {
          var i = tr.getAttribute('data-i'), p = i !== null && R && R.rows ? R.rows[+i] : null;
          var u = document.createElement('span');
          u.className = 'pf-url'; u.setAttribute('data-f', 'url'); u.title = 'Link (https://… or a page of this site); empty = no link';
          u.textContent = p && p.url ? p.url : '';
          tr.querySelector('th').appendChild(u);
        }
      }
      function setEditing(on) {
        editing = on;
        sec.classList.toggle('cvp-editing', on);
        bEdit.hidden = on; bSave.hidden = !on; bCancel.hidden = !on;
        if (bAdd) bAdd.hidden = !on;
        note.hidden = !on;
        note.textContent = on ? 'Editing in ' + LANG_NAME[C.lang()] + '.' + (table ? ' ✕ removes a row.' : '') : '';
        if (on) rows().forEach(addX);
        else sec.querySelectorAll('.pf-row-x, .pf-url').forEach(function (x) { x.remove(); });
        editables().forEach(function (el) {
          if (on) { el.setAttribute('contenteditable', 'plaintext-only'); el.spellcheck = true; if (el.hidden) { el.hidden = false; el.setAttribute('data-was-hidden', ''); } }
          else { el.removeAttribute('contenteditable'); if (el.hasAttribute('data-was-hidden') && !el.textContent.trim()) el.hidden = true; el.removeAttribute('data-was-hidden'); }
        });
        bar.paint();
      }
      bEdit.addEventListener('click', function () {
        before = new Map();
        C.parts(sec).forEach(function (el) { before.set(el, el.textContent); });
        bSave.textContent = 'Save (' + C.lang().toUpperCase() + ')';
        setEditing(true);
      });
      function restore() {
        before.forEach(function (t, el) { el.textContent = t; });
        setEditing(false);
        C.apply(state.content, true);
        if (key === 'research' && R && allPapers) R.show(allPapers);
        paintAll();
      }
      bCancel.addEventListener('click', restore);
      if (bAdd) bAdd.addEventListener('click', function () {
        var tr;
        if (key === 'areas') {
          tr = C.addedRow({ area: 'New area', date: '', focus: 'What this area is about.', work: 'Papers and projects' });
          tr.setAttribute('data-new', '');
        } else {
          var labels = [].slice.call(sec.querySelectorAll('thead th span[data-en]')).slice(1).map(function (h) {
            var l = h.cloneNode(true); l.className = 'port-cell-label'; l.setAttribute('aria-hidden', 'true'); return l.outerHTML;
          });
          tr = document.createElement('tr');
          tr.setAttribute('data-new', ''); tr.setAttribute('data-research-type', 'Publications');
          tr.innerHTML = '<th scope="row"><strong data-f="title">New paper</strong><span class="port-research-meta" data-f="meta">Year · Venue</span></th>' +
            ['problem', 'method', 'role', 'outcome'].map(function (k, i) { return '<td>' + (labels[i] || '') + '<span data-f="' + k + '"></span></td>'; }).join('');
        }
        table.appendChild(tr);
        addX(tr);
        rowEditables(tr).forEach(function (el) { el.setAttribute('contenteditable', 'plaintext-only'); });
        var first = tr.querySelector('[data-f]');
        if (first) { first.focus(); try { document.getSelection().selectAllChildren(first); } catch (e) {} }
      });
      bSave.addEventListener('click', function () {
        var lang = C.lang(), c = copy(), n = 0;
        C.parts(sec).forEach(function (el) {
          var t = el.textContent;
          if (t === before.get(el)) return;
          var id = C.idOf(el), orig = C.original(el), k = orig.all !== undefined ? 'all' : lang;
          var entry = c.text[id] || {};
          if (t.trim() === '' || t === (k === 'all' ? orig.all : orig[lang])) delete entry[k]; else entry[k] = t;
          if (Object.keys(entry).length) c.text[id] = entry; else delete c.text[id];
          n++;
        });
        var field = function (tr, f) { var el = tr.querySelector('[data-f="' + f + '"]'); return el ? el.textContent.trim() : ''; };
        var jobs = [];
        if (key === 'areas') {
          c.rows.removed = rows().filter(function (tr) { return !tr.hasAttribute('data-added') && tr.classList.contains('pf-row-off'); }).map(C.rowId);
          c.rows.added = rows().filter(function (tr) { return tr.hasAttribute('data-added') && !tr.classList.contains('pf-row-off') && field(tr, 'area'); })
            .map(function (tr) { return { area: field(tr, 'area'), date: field(tr, 'date'), focus: field(tr, 'focus'), work: field(tr, 'work') }; });
          n++;
        }
        if (n) jobs.push(function () { return save(c, name + ' saved for visitors.'); });
        if (key === 'research') {
          var pubs = rows().filter(function (tr) { return !tr.classList.contains('pf-row-off') && field(tr, 'title'); }).map(function (tr) {
            var i = tr.getAttribute('data-i'), base = i !== null && R.rows ? JSON.parse(JSON.stringify(R.rows[+i])) : { type: 'Publications', label: '', url: '' };
            FIELDS.forEach(function (f) { base[f] = field(tr, f); });
            var url = field(tr, 'url');
            if (url !== (base.url || '')) { base.url = url; base.label = url ? base.label || 'Paper' : ''; }
            return base;
          });
          var others = (allPapers || []).filter(function (r) { return r.type !== 'Publications'; });
          var list = pubs.concat(others);
          jobs.push(function () {
            msg.textContent = 'Saving the papers…';
            return fetch('/api/research', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rows: list }), credentials: 'same-origin' })
              .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Could not save the papers.'); return d; }); })
              .then(function () { allPapers = list; msg.textContent = 'Papers saved for visitors.'; return true; }, function (err) { msg.textContent = err.message; return false; });
          });
        }
        if (!jobs.length) { setEditing(false); return; }
        jobs.reduce(function (p, job) { return p.then(function (ok) { return ok === false ? false : job(); }); }, Promise.resolve(true))
          .then(function (ok) { if (ok !== false) { setEditing(false); C.apply(state.content, true); if (key === 'research' && R) R.show(allPapers); paintAll(); } });
      });
      bReset.addEventListener('click', function () {
        if (!confirm('Put ' + name + ' back to researcher.html (texts in all languages' + (key === 'areas' ? ', and the table rows' : '') + ')?')) return;
        var c = copy();
        C.parts(sec).forEach(function (el) { delete c.text[C.idOf(el)]; });
        if (key === 'areas') c.rows = { removed: [], added: [] };
        save(c, name + ' is back to the original.');
      });
      sec.addEventListener('click', function (e) { if (editing && e.target.closest('a') && !e.target.closest('.cvp-secbar')) e.preventDefault(); }, true);
      sec.addEventListener('keydown', function (e) {
        if (!editing) return;
        if (e.key === 'Enter' && e.target.isContentEditable) e.preventDefault();
        if (e.key === 'Escape') restore();
      });
      bar.paint();
    });
  }
  function shrinkImage(file, MAX) {
    var original = function () {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('This browser cannot read that image; use JPEG, PNG or WebP (Safari can also read HEIC).');
      return file;
    };
    if (!window.createImageBitmap) return Promise.resolve().then(original);
    return createImageBitmap(file).then(function (bmp) {
      var k = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
      var c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      var blob = function (type, q) { return new Promise(function (res) { c.toBlob(res, type, q); }); };
      return blob('image/webp', 0.88).then(function (b) { return b && b.type === 'image/webp' ? b : blob('image/jpeg', 0.88); });
    }, original);
  }

  // Blog only: the banner bar, autoplay and which animations visitors get (state.banner; worker/site_settings.js).
  var bnr = box.querySelector('.cvp-banner');
  function showBanner() {
    if (!state || !state.banner) return;
    bnr.hidden = false;
    var b = state.banner;
    bnr.querySelector('[name="bar"]').checked = b.bar;
    bnr.querySelector('[name="autoplay"]').checked = b.autoplay;
    bnr.querySelectorAll('[name="topic"]').forEach(function (c) { c.checked = b.topics.indexOf(c.value) >= 0; });
    if (window.blogBanner) window.blogBanner.set(b);
  }
  bnr.addEventListener('change', function (e) {
    var topics = [].filter.call(bnr.querySelectorAll('[name="topic"]'), function (c) { return c.checked; }).map(function (c) { return c.value; });
    if (!topics.length) { e.target.checked = true; msg.textContent = 'Keep at least one animation.'; return; }
    var b = { bar: bnr.querySelector('[name="bar"]').checked, autoplay: bnr.querySelector('[name="autoplay"]').checked, topics: topics };
    send({ banner: b }, 'Banner saved for all visitors.').then(showBanner);
  });

  // CV only: Scroll or Pages for the size being edited (state.sections = {web, mobile}); the page in the panel and
  // the phone frame show it at once.
  var secs = box.querySelector('.cvp-secs');
  function showSections() {
    if (!state || !state.sections) return;
    secs.hidden = false;
    secs.querySelector('.cvp-secs-size').textContent = size === 'web' ? 'computers' : 'phones';
    secs.querySelectorAll('input').forEach(function (r) { r.checked = r.value === state.sections[size]; });
    if (window.cvPages) window.cvPages.set(state.sections);
    sendToPhone();
  }
  secs.addEventListener('change', function (e) {
    var v = e.target.value;
    send({ sections: { size: size, mode: v } }, 'The CV now ' + (v === 'pages' ? 'turns its sections as pages' : 'scrolls through its sections') + ' on ' + (size === 'web' ? 'computers.' : 'phones.')).then(showSections);
  });

  // CV only: the section menu on phones (cv-mnav.js) on or off for visitors (state.mnav); the page and the phone
  // frame show the choice at once.
  var mnav = box.querySelector('.cvp-mnav');
  var mnavBox = box.querySelector('.cvp-mnav-box');
  function showMnav() {
    if (!state || typeof state.mnav !== 'boolean') return;
    mnav.hidden = false;
    mnavBox.checked = state.mnav;
    box.querySelector('.cvp-mnav-state').textContent = state.mnav ? 'Active — shown to visitors' : 'Inactive — hidden from visitors';
    if (window.cvMnav) window.cvMnav.set(state.mnav);
    sendToPhone();
  }
  // AI Twin only: on phones the question is written right in the chat (state.compose, window.twinCompose in ai-twin.js).
  var composeSet = box.querySelector('.cvp-compose');
  function showCompose() {
    if (!state || state.compose == null) return;
    composeSet.hidden = false;
    var m = state.compose === false ? 'bar' : state.compose === true ? 'box' : state.compose;
    [].forEach.call(composeSet.querySelectorAll('input[name="cvp-compose"]'), function (r) { r.checked = r.value === m; });
    if (window.twinCompose) window.twinCompose.set(m);
    sendToPhone();
  }
  composeSet.addEventListener('change', function (e) {
    var m = e.target && e.target.value;
    if (!m) return;
    send({ compose: m }, 'Saved: phones now write ' + { bar: 'in the “Ask me” bar.', box: 'in a message box in the chat.', inline: 'in the “Ask me” box inside the chat.' }[m]).then(showCompose);
  });
  mnavBox.addEventListener('change', function () {
    var on = mnavBox.checked;
    send({ mnav: on }, on ? 'The section menu now shows on phones.' : 'The section menu is now hidden from visitors.').then(showMnav);
  });

  // CV only: a bar on each section (cv-content.js). The switch shows or hides the section for visitors; Edit makes
  // its texts editable right on the page, Save stores them for the language being shown (state.content).
  var secReady = false;
  function setupSecBars() {
    var C = window.cvContent;
    if (secReady || !C || !state || !state.content) return;
    secReady = true;
    C.apply(state.content, true);
    var NAMES = { about: 'About me', contacts: 'Contacts', experience: 'Experiences', skills: 'Skills', languages: 'Languages', education: 'Educations', patents: 'Patents', publications: 'Publications', projects: 'Projects' };
    var LANG_NAME = { en: 'English', pt: 'Portuguese', nl: 'Dutch', de: 'German', fr: 'French', it: 'Italian', es: 'Spanish' };
    function copy() { return JSON.parse(JSON.stringify(state.content)); }
    function save(c, text) {
      return send({ content: c }, text).then(function (ok) { if (ok) C.apply(state.content, true); paintAll(); return ok; });
    }
    var bars = [];
    function paintAll() { bars.forEach(function (b) { b.paint(); }); }
    C.sections().forEach(function (s) {
      var sec = s.el, key = s.key, name = NAMES[key] || key;
      var bar = document.createElement('div');
      bar.className = 'cvp-secbar';
      bar.setAttribute('contenteditable', 'false');
      bar.innerHTML =
        '<label class="cvp-secbar-sw" title="Show this section to visitors"><input type="checkbox" role="switch"><span class="cvp-switch-track" aria-hidden="true"></span><span class="cvp-secbar-state"></span></label>' +
        '<button type="button" class="cvp-secbar-btn cvp-secbar-edit">✎ Edit</button>' +
        '<button type="button" class="cvp-secbar-btn cvp-secbar-save" hidden>Save</button>' +
        '<button type="button" class="cvp-secbar-btn cvp-secbar-cancel" hidden>Cancel</button>' +
        '<button type="button" class="cvp-secbar-btn cvp-secbar-reset" hidden title="Put this section\'s texts back to the ones in cv.html">Reset texts</button>' +
        '<span class="cvp-secbar-note" hidden></span>';
      sec.classList.add('cvp-has-secbar');
      sec.prepend(bar);
      var sw = bar.querySelector('input'), stateEl = bar.querySelector('.cvp-secbar-state');
      var bEdit = bar.querySelector('.cvp-secbar-edit'), bSave = bar.querySelector('.cvp-secbar-save'),
        bCancel = bar.querySelector('.cvp-secbar-cancel'), bReset = bar.querySelector('.cvp-secbar-reset'), note = bar.querySelector('.cvp-secbar-note');
      var editing = false, before = null;
      var edited = function () { return C.parts(sec).some(function (el) { return state.content.text[C.idOf(el)]; }); };
      bar.paint = function () {
        var on = state.content.hidden.indexOf(key) < 0;
        sw.checked = on;
        stateEl.textContent = on ? 'Public' : 'Hidden';
        bar.classList.toggle('is-hidden', !on);
        bReset.hidden = editing || !edited();
      };
      sw.addEventListener('change', function () {
        var c = copy();
        c.hidden = c.hidden.filter(function (x) { return x !== key; });
        if (!sw.checked) c.hidden.push(key);
        save(c, name + (sw.checked ? ' is shown to visitors again.' : ' is now hidden from visitors.'));
      });
      function setEditing(on) {
        editing = on;
        sec.classList.toggle('cvp-editing', on);
        bEdit.hidden = on; bSave.hidden = !on; bCancel.hidden = !on;
        note.hidden = !on;
        note.textContent = on ? 'Editing in ' + LANG_NAME[C.lang()] + '. Other languages keep their text.' : '';
        C.parts(sec).forEach(function (el) {
          if (on) { el.setAttribute('contenteditable', 'plaintext-only'); el.spellcheck = true; }
          else el.removeAttribute('contenteditable');
        });
        bar.paint();
      }
      bEdit.addEventListener('click', function () {
        before = new Map();
        C.parts(sec).forEach(function (el) { before.set(el, el.textContent); });
        bSave.textContent = 'Save (' + C.lang().toUpperCase() + ')';
        setEditing(true);
        var firstPart = C.parts(sec)[0];
        if (firstPart) firstPart.focus();
      });
      bCancel.addEventListener('click', function () {
        before.forEach(function (t, el) { el.textContent = t; });
        setEditing(false);
      });
      bSave.addEventListener('click', function () {
        var lang = C.lang(), c = copy(), n = 0;
        C.parts(sec).forEach(function (el) {
          var t = el.textContent;
          if (t === before.get(el)) return;
          var id = C.idOf(el), orig = C.original(el), k = orig.all !== undefined ? 'all' : lang;
          var entry = c.text[id] || {};
          if (t.trim() === '' || t === (k === 'all' ? orig.all : orig[lang])) delete entry[k]; else entry[k] = t;
          if (Object.keys(entry).length) c.text[id] = entry; else delete c.text[id];
          n++;
        });
        if (!n) { setEditing(false); return; }
        save(c, name + ': ' + n + ' text' + (n > 1 ? 's' : '') + ' saved for visitors.').then(function (ok) { if (ok) setEditing(false); });
      });
      bReset.addEventListener('click', function () {
        if (!confirm('Put every text of ' + name + ' back to the original in cv.html, in all languages?')) return;
        var c = copy();
        C.parts(sec).forEach(function (el) { delete c.text[C.idOf(el)]; });
        save(c, name + ': texts are back to the originals.');
      });
      // while editing: links do not navigate, Enter does not add lines
      sec.addEventListener('click', function (e) { if (editing && e.target.closest('a') && !e.target.closest('.cvp-secbar')) e.preventDefault(); }, true);
      sec.addEventListener('keydown', function (e) {
        if (!editing) return;
        if (e.key === 'Enter' && e.target.isContentEditable) { e.preventDefault(); }
        if (e.key === 'Escape') bCancel.click();
      });
      bars.push(bar);
      bar.paint();
    });
  }

  // My Projects only: a bar on the hero for the Cinema, Cinema 2 and Studio Masonry styles, which show a random
  // project's card picture there (my-projects.js): Shown/Hidden switch (state.heroMedia, KV heromedia:my-projects)
  // and "Another", which picks another project for this preview (visitors get a random one on every visit).
  var heroReady = false;
  function setupHeroBar() {
    var M = window.myProjects, intro = document.querySelector('.pg-intro');
    if (heroReady || !M || !M.hero || !intro || !state || !state.heroMedia || CFG.page !== 'my-projects') return;
    heroReady = true;
    intro.classList.add('cvp-has-secbar');
    var bar = document.createElement('div');
    bar.className = 'cvp-secbar cvp-hero-bar';
    bar.innerHTML = '<label class="cvp-secbar-sw" title="Show a random project picture in the hero to visitors"><input type="checkbox" role="switch"><span class="cvp-switch-track" aria-hidden="true"></span><span class="cvp-secbar-state"></span></label>' +
      '<button type="button" class="cvp-secbar-btn cvp-hero-next" title="Show another project here (preview only: visitors get a random one)">↻ Another</button>' +
      '<button type="button" class="cvp-secbar-btn cvp-hm-move" title="Drag this project\'s picture to choose the part the top picture shows">✥ Move</button>' +
      '<button type="button" class="cvp-secbar-btn cvp-secbar-save cvp-hm-msave">Save</button>' +
      '<button type="button" class="cvp-secbar-btn cvp-hm-mcancel">Cancel</button>';
    intro.appendChild(bar);
    var sw = bar.querySelector('input');
    function layoutOk() { return ['cinema', 'cinema2', 'masonry'].indexOf(document.documentElement.getAttribute('data-projects-layout')) >= 0; }
    function draw() {
      var on = state.heroMedia.show;
      sw.checked = on;
      bar.querySelector('.cvp-secbar-state').textContent = on ? 'Project picture shown' : 'Project picture hidden';
      bar.classList.toggle('is-hidden', !on);
      bar.hidden = !layoutOk();
      M.hero(on, false, state.heroMedia.skip || []);
    }
    new MutationObserver(function () { bar.hidden = !layoutOk(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-projects-layout'] });
    sw.addEventListener('change', function () {
      send({ heroMedia: { show: sw.checked, skip: state.heroMedia.skip || [] } }, sw.checked ? 'Visitors see a random project picture in the hero.' : 'The hero picture is hidden from visitors.').then(draw);
    });
    bar.querySelector('.cvp-hero-next').addEventListener('click', function () { if (picMoving) picMoving.cancel(); M.hero(undefined, true); });
    // ✥ Move: the top picture's own position for the project it shows now (edits[id].heroPos in content:my-projects)
    bar.querySelector('.cvp-hm-move').addEventListener('click', function () {
      var fig = intro.querySelector('.pg-hero-media'), pic = fig && fig.querySelector('video, img');
      if (!pic || !state.content) return;
      var id = fig.getAttribute('data-project-id'), p = M.project(id);
      movePicture({ box: fig, area: fig, bar: bar, pic: pic, what: 'the top picture',
        onSave: function (pos) {
          var c = JSON.parse(JSON.stringify(state.content)), e = c.edits[id] || {};
          e.heroPos = pos; c.edits[id] = e;
          send({ content: c }, p.title + ': top picture position saved.').then(function (ok) { if (ok) M.apply(state.content); });
        } });
    });
    bar.querySelector('.cvp-hm-msave').addEventListener('click', function () { if (picMoving) picMoving.save(); });
    bar.querySelector('.cvp-hm-mcancel').addEventListener('click', function () { if (picMoving) picMoving.cancel(); });
    draw();
  }

  // My Projects only: a bar on every project card (my-projects.js, window.myProjects). The switch shows or hides the
  // project for visitors; Edit opens its popup in edit mode, where every text, the keywords and the links are typed
  // into directly. Only what differs from my-projects.js is saved (state.content.edits), story texts per language.
  var projReady = false;
  function setupProjectBars() {
    var M = window.myProjects;
    if (projReady || !M || !state || !state.content || CFG.page !== 'my-projects') return;
    projReady = true;
    M.apply(state.content);
    function copy() { return JSON.parse(JSON.stringify(state.content)); }
    function save(c, text) { return send({ content: c }, text).then(function (ok) { if (ok) M.apply(state.content); return ok; }); }
    function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
    M.onRender(function (grid) {
      grid.querySelectorAll('.pg-card').forEach(function (card) {
        if (card.querySelector('.cvp-secbar')) return;
        var id = card.getAttribute('data-project-id'), p = M.project(id);
        card.classList.add('cvp-has-secbar'); // some styles (Cinema) leave the card static
        var bar = document.createElement('div');
        bar.className = 'cvp-secbar';
        bar.innerHTML = '<label class="cvp-secbar-sw" title="Show this project to visitors"><input type="checkbox" role="switch"><span class="cvp-switch-track" aria-hidden="true"></span><span class="cvp-secbar-state"></span></label>' +
          '<button type="button" class="cvp-secbar-btn cvp-secbar-edit">✎ Edit</button>' +
          '<button type="button" class="cvp-secbar-btn cvp-pg-top" aria-pressed="true"></button>' +
          '<button type="button" class="cvp-secbar-btn cvp-pg-move" title="Drag the picture to choose the part the card shows">✥ Move</button>' +
          '<button type="button" class="cvp-secbar-btn cvp-secbar-reset" title="Put this project back to the texts in my-projects.js">Reset</button>' +
          '<button type="button" class="cvp-secbar-btn cvp-secbar-save cvp-pg-msave">Save</button>' +
          '<button type="button" class="cvp-secbar-btn cvp-pg-mcancel">Cancel</button>';
        ['click', 'pointerdown', 'keydown'].forEach(function (t) { bar.addEventListener(t, function (e) { e.stopPropagation(); }); });
        var sw = bar.querySelector('input'), on = state.content.hidden.indexOf(id) < 0;
        sw.checked = on;
        bar.querySelector('.cvp-secbar-state').textContent = on ? 'Public' : 'Hidden';
        bar.classList.toggle('is-hidden', !on);
        bar.querySelector('.cvp-secbar-reset').hidden = !state.content.edits[id];
        sw.addEventListener('change', function () {
          var c = copy();
          c.hidden = c.hidden.filter(function (x) { return x !== id; });
          if (!sw.checked) c.hidden.push(id);
          save(c, p.title + (sw.checked ? ' is shown to visitors again.' : ' is now hidden from visitors.'));
        });
        bar.querySelector('.cvp-secbar-reset').addEventListener('click', function () {
          if (!confirm('Put ' + p.title + ' back to the texts, keywords and links in my-projects.js (all languages)?')) return;
          var c = copy(); delete c.edits[id];
          save(c, p.title + ' is back to the original.');
        });
        var pic = card.querySelector('.pg-art video, .pg-art img.pg-still');
        // Top picture: whether this project can be the random picture at the top of the page (Cinema, Cinema 2,
        // Studio Masonry); off = its id in state.heroMedia.skip (KV heromedia:my-projects)
        var top = bar.querySelector('.cvp-pg-top');
        top.hidden = !pic || !state.heroMedia;
        if (state.heroMedia) {
          var inTop = (state.heroMedia.skip || []).indexOf(id) < 0;
          top.setAttribute('aria-pressed', String(inTop));
          top.textContent = inTop ? '★ Top picture: on' : '☆ Top picture: off';
          top.title = inTop ? 'This project can be the random picture at the top of the page. Click to leave it out.' : 'Left out of the random picture at the top of the page. Click to put it back.';
          top.addEventListener('click', function () {
            var skip = (state.heroMedia.skip || []).filter(function (x) { return x !== id; });
            if (inTop) skip.push(id);
            send({ heroMedia: { show: state.heroMedia.show, skip: skip } }, p.title + (inTop ? ' is left out of the top picture.' : ' can be the top picture again.')).then(function (ok) {
              if (!ok) return;
              M.hero(undefined, false, state.heroMedia.skip || []);
              M.apply(state.content); // redraws the cards and their bars
            });
          });
        }
        bar.querySelector('.cvp-pg-move').hidden = !pic;
        bar.querySelector('.cvp-pg-move').addEventListener('click', function () { if (pic) moveCard(card, bar, pic, id, p); });
        bar.querySelector('.cvp-pg-msave').addEventListener('click', function () { if (picMoving) picMoving.save(); });
        bar.querySelector('.cvp-pg-mcancel').addEventListener('click', function () { if (picMoving) picMoving.cancel(); });
        bar.querySelector('.cvp-secbar-edit').addEventListener('click', function () {
          M.edit(id, function (v) {
            var base = M.base(id), c = copy(), e = c.edits[id] || {};
            if (v.title && v.title !== base.title) e.title = v.title; else delete e.title;
            if (v.short && v.short !== (base.shortDescription || '')) e.short = v.short; else delete e.short;
            M.parts.forEach(function (k) {
              if (!(k in v.story)) return;
              var t = v.story[k], orig = base.story && base.story[k] ? (base.story[k][v.lang] || base.story[k].en) : '';
              e.story = e.story || {};
              var one = e.story[k] || {};
              if (!t || t === orig) delete one[v.lang]; else one[v.lang] = t;
              if (Object.keys(one).length) e.story[k] = one; else delete e.story[k];
            });
            if (e.story && !Object.keys(e.story).length) delete e.story;
            if (v.keywords && !same(v.keywords, base.tech || [])) e.keywords = v.keywords; else delete e.keywords;
            var baseLinks = (base.links || []).map(function (l) { return { label: l.label, url: l.url }; });
            if (v.links && !same(v.links, baseLinks)) e.links = v.links; else delete e.links;
            if (Object.keys(e).length) c.edits[id] = e; else delete c.edits[id];
            save(c, p.title + ': saved for visitors (' + v.lang.toUpperCase() + ').').then(function (ok) { if (ok) M.close(); });
          });
        });
        card.appendChild(bar);
      });
    });

    // ✥ Move on a card: its picture's position is saved as edits[id].pos (CSS object-position), used by the card and,
    // unless the top picture has its own (heroPos), by the top picture too.
    function moveCard(card, bar, pic, id, p) {
      movePicture({ box: card, area: card.querySelector('.pg-art'), bar: bar, pic: pic, what: 'the card',
        onSave: function (pos) {
          var c = copy(), e = c.edits[id] || {};
          e.pos = pos; c.edits[id] = e;
          save(c, p.title + ': picture position saved.');
        } });
    }
  }

  // ✥ Move (My Projects): drag a picture (image, GIF or video) to choose the part its frame shows. box = the element
  // whose clicks are blocked meanwhile (it would open the project), area = where the drag starts, bar = the bar
  // whose Save / Cancel stay shown (class is-moving), onSave(pos) gets 'X% Y%'.
  var picMoving = null;
  function movePicture(o) {
    if (picMoving) picMoving.cancel();
    var start = (getComputedStyle(o.pic).objectPosition || '50% 50%').split(' ').map(function (v) { return parseFloat(v); });
    var pos = [isNaN(start[0]) ? 50 : start[0], isNaN(start[1]) ? 50 : start[1]];
    var before = o.pic.style.objectPosition, drag = null, area = o.area;
    o.box.classList.add('pf-moving');
    o.bar.classList.add('is-moving');
    function down(e) { if (o.bar.contains(e.target)) return; e.preventDefault(); e.stopPropagation(); drag = { x: e.clientX, y: e.clientY, p: pos.slice() }; area.setPointerCapture(e.pointerId); }
    function move(e) {
      if (!drag) return;
      var r = area.getBoundingClientRect();
      // dragging right shows more of the left side: the position goes down
      pos[0] = Math.round(Math.max(0, Math.min(100, drag.p[0] - (e.clientX - drag.x) / r.width * 150)));
      pos[1] = Math.round(Math.max(0, Math.min(100, drag.p[1] - (e.clientY - drag.y) / r.height * 150)));
      o.pic.style.objectPosition = pos[0] + '% ' + pos[1] + '%';
    }
    function up() { drag = null; }
    function block(e) { if (o.bar.contains(e.target)) return; e.preventDefault(); e.stopImmediatePropagation(); }
    area.addEventListener('pointerdown', down);
    area.addEventListener('pointermove', move);
    area.addEventListener('pointerup', up);
    o.box.addEventListener('click', block, true);
    o.box.addEventListener('keydown', block, true);
    function end() {
      area.removeEventListener('pointerdown', down); area.removeEventListener('pointermove', move); area.removeEventListener('pointerup', up);
      o.box.removeEventListener('click', block, true); o.box.removeEventListener('keydown', block, true);
      o.box.classList.remove('pf-moving'); o.bar.classList.remove('is-moving');
      picMoving = null;
    }
    picMoving = {
      save: function () { end(); o.onSave(pos[0] + '% ' + pos[1] + '%'); },
      cancel: function () { o.pic.style.objectPosition = before; end(); },
    };
    msg.textContent = 'Drag the picture to choose the part ' + o.what + ' shows, then Save.';
  }

  // CV only: add parts to, or remove parts from, a focus area's highlight (cv.html exposes window.cvFocus).
  var fx = box.querySelector('.cvp-fx');
  var fxReady = false;
  function focusChanges(key) {
    var all = state.focus || {};
    var c = all[key] || { add: [], remove: [] };
    return { add: (c.add || []).slice(), remove: (c.remove || []).slice() };
  }
  function drawFocus() {
    var F = window.cvFocus;
    var key = F.current();
    document.querySelectorAll('.cv-hl-toggle').forEach(function (b) { b.remove(); });
    document.querySelectorAll('.cv-hl-editable').forEach(function (el) { el.classList.remove('cv-hl-editable'); });
    var now = fx.querySelector('.cvp-fx-now');
    var reset = fx.querySelector('.cvp-fx-reset');
    if (!key) { now.textContent = 'No focus area selected.'; reset.hidden = true; return; }
    var c = focusChanges(key);
    var n = c.add.length + c.remove.length;
    now.innerHTML = 'Editing <b>' + esc(key) + '</b>' + (n ? ' · ' + c.add.length + ' added, ' + c.remove.length + ' removed by you' : ' · automatic parts only');
    reset.hidden = !n;
    F.units().forEach(function (el) {
      var on = F.isHit(el);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cv-hl-toggle' + (on ? ' is-on' : '');
      b.textContent = on ? '−' : '+';
      b.title = on ? 'Remove from ' + key : 'Add to ' + key;
      b.setAttribute('aria-label', b.title);
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        toggleFocus(key, el, on);
      });
      el.classList.add('cv-hl-editable');
      (el.tagName === 'TR' ? el.firstElementChild : el).appendChild(b); // a table row: inside its first cell
    });
  }
  function saveFocus(key, c, text) {
    var all = JSON.parse(JSON.stringify(state.focus || {}));
    if (c.add.length || c.remove.length) all[key] = c; else delete all[key];
    window.CV_FOCUS_OVERRIDES = all; // show it at once; send() confirms it
    window.cvFocus.refresh();
    return send({ focus: all }, text).then(function () {
      window.CV_FOCUS_OVERRIDES = state.focus || {};
      window.cvFocus.refresh();
    });
  }
  function toggleFocus(key, el, on) {
    var id = el.dataset.hlId;
    var c = focusChanges(key);
    var byTerms = window.cvFocus.byTerms(key, el);
    c.add = c.add.filter(function (x) { return x !== id; });
    c.remove = c.remove.filter(function (x) { return x !== id; });
    if (on && byTerms) c.remove.push(id);      // found automatically: hide it
    if (!on && !byTerms) c.add.push(id);       // not found automatically: add it
    saveFocus(key, c, (on ? 'Removed from ' : 'Added to ') + key + '.');
  }
  function setupFocus() {
    if (fxReady || !state || !('focus' in state) || !window.cvFocus) return;
    fxReady = true;
    fx.hidden = false;
    window.CV_FOCUS_OVERRIDES = state.focus || {};
    document.addEventListener('cv-focus-change', drawFocus);
    fx.querySelector('.cvp-fx-reset').addEventListener('click', function () {
      var key = window.cvFocus.current();
      if (key) saveFocus(key, { add: [], remove: [] }, 'Back to the automatic parts for ' + key + '.');
    });
    drawFocus();
  }


  // Image Gallery only (CFG.gallery): replace, add and remove photos and edit their text (worker/gallery.js).
  // Images are made at most 1800 px and WebP (JPEG where the browser cannot write WebP) before upload.
  if (CFG.gallery) (function () {
    var photos = [];
    var dirty = false;
    var sec = document.createElement('details');
    sec.className = 'cvp-sched cvp-gal';
    sec.open = true;
    sec.innerHTML = '<summary>Photos</summary>' +
      '<p class="cvp-hint">Replace a photo, change its album, caption or year, or add new ones. Saved for all visitors; the top image changes at random between these photos.</p>' +
      '<ul class="cvp-gal-list"><li class="cvp-empty">Loading…</li></ul>' +
      '<div class="cvp-gal-actions"><label class="cvp-add cvp-gal-addbtn">Add photos<input type="file" accept="image/*" multiple hidden></label>' +
      '<button type="button" class="cvp-add cvp-gal-save" disabled>Save text</button></div>' +
      '<p class="cvp-msg cvp-gal-msg" role="status"></p>';
    var foot = box.querySelector('.cvp-foot');
    foot.parentNode.insertBefore(sec, foot);
    var ul = sec.querySelector('.cvp-gal-list');
    var gmsg = sec.querySelector('.cvp-gal-msg');
    var saveBtn = sec.querySelector('.cvp-gal-save');

    function say(t) { gmsg.textContent = t; var pm = document.querySelector('.cvp-gal-topmsg'); if (pm) pm.textContent = t; }
    function setDirty(on) { dirty = on; saveBtn.disabled = !on; }
    function showOnPage() { if (window.pfGallery) window.pfGallery.show(photos); }

    function draw() {
      ul.innerHTML = '';
      if (!photos.length) { ul.innerHTML = '<li class="cvp-empty">No photos yet.</li>'; return; }
      photos.forEach(function (p, i) {
        var li = document.createElement('li');
        li.className = 'cvp-gal-item';
        li.innerHTML = '<img src="' + esc(p.src) + '" alt="">' +
          '<div class="cvp-gal-fields">' +
          '<input name="album" maxlength="100" placeholder="Album" value="' + esc(p.album || '') + '" aria-label="Album">' +
          '<input name="caption" maxlength="200" placeholder="Caption" value="' + esc(p.caption || '') + '" aria-label="Caption">' +
          '<input name="year" maxlength="4" inputmode="numeric" placeholder="Year" value="' + esc(p.year || '') + '" aria-label="Year">' +
          (p.sample ? '<span class="cvp-badge">sample</span>' : '') +
          (p.video ? '<span class="cvp-badge">video</span>' : '') +
          '</div>' +
          '<div class="cvp-gal-btns"><label class="cvp-gal-rep" title="Replace this photo">Replace<input type="file" accept="image/*" hidden></label>' +
          '<button type="button" class="cvp-del" aria-label="Remove this photo" title="Remove">✕</button></div>';
        li.querySelectorAll('input[name]').forEach(function (inp) {
          inp.addEventListener('input', function () { photos[i][inp.name] = inp.value; setDirty(true); });
        });
        li.querySelector('.cvp-gal-rep input').addEventListener('change', function (e) {
          var f = e.target.files[0];
          if (!f) return;
          say('Uploading…');
          upload(f).then(function (src) {
            var next = photos.slice();
            next[i] = { src: src, album: p.album, caption: p.caption, year: p.year, alt: p.sample ? '' : p.alt };
            return save(next, 'Photo replaced.');
          }).catch(function (err) { say(err.message); });
        });
        li.querySelector('.cvp-del').addEventListener('click', function () {
          if (!confirm('Remove this photo from the gallery?')) return;
          var next = photos.slice();
          next.splice(i, 1);
          save(next, 'Photo removed.');
        });
        ul.appendChild(li);
      });
    }

    function shrink(file) {
      var MAX = 1800;
      var original = function () {
        if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('This browser cannot read that image; use JPEG, PNG or WebP.');
        return file;
      };
      if (!window.createImageBitmap) return Promise.resolve().then(original);
      return createImageBitmap(file).then(function (bmp) {
        var k = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
        var c = document.createElement('canvas');
        c.width = Math.round(bmp.width * k);
        c.height = Math.round(bmp.height * k);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        var blob = function (type, q) { return new Promise(function (res) { c.toBlob(res, type, q); }); };
        return blob('image/webp', 0.85).then(function (b) { return b && b.type === 'image/webp' ? b : blob('image/jpeg', 0.86); });
      }, original);
    }

    function upload(file) {
      return shrink(file).then(function (blob) {
        if (blob.size > 6 * 1024 * 1024) throw new Error('The image is still larger than 6 MB.');
        return fetch('/api/gallery/upload', { method: 'POST', headers: { 'content-type': blob.type || 'application/octet-stream' }, body: blob, credentials: 'same-origin' });
      }).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Upload failed'); return d.src; }); });
    }

    function save(list, okText) {
      say('Saving…');
      return fetch('/api/gallery', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ photos: list }), credentials: 'same-origin' })
        .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Save failed'); return d; }); })
        .then(function (d) { photos = d.photos; setDirty(false); draw(); showOnPage(); say(okText); })
        .catch(function (e) { say(e.message.indexOf('Not logged in') === 0 ? 'Session ended: reload to log in again.' : e.message); });
    }

    sec.querySelector('.cvp-gal-addbtn input').addEventListener('change', function (e) {
      var files = [].slice.call(e.target.files);
      e.target.value = '';
      addFiles(files);
    });
    function addFiles(files) {
      if (!files.length) return;
      var added = [], n = 0;
      var chain = Promise.resolve();
      files.forEach(function (f) {
        chain = chain.then(function () {
          say('Uploading ' + (++n) + ' of ' + files.length + '…');
          return upload(f).then(function (src) { added.push({ src: src, album: 'Photos', caption: '', year: '' }); });
        });
      });
      chain.then(function () { return save(photos.concat(added), added.length + (added.length === 1 ? ' photo added' : ' photos added') + '. Give them a title and info with ✎ Edit.'); })
        .catch(function (err) { if (added.length) save(photos.concat(added), err.message); else say(err.message); });
    }
    saveBtn.addEventListener('click', function () {
      var bad = photos.filter(function (p) { return p.year && !/^\d{4}$/.test(p.year); })[0];
      if (bad) { say('A year must have 4 digits.'); return; }
      save(photos, 'Saved.');
    });

    // On the page: a bar at the top of the photo collection (⬆ Upload photos, several at once) and a bar on every
    // photo: ⬆ Replace, ✎ Edit (title = album, info = caption, date = year), ✥ Move (drag the photo to choose the
    // part the card shows: pos, CSS object-position) and ✕ Remove. The tiles are rebuilt by portfolio.js
    // (pfGallery.show), so the bars are added again whenever the grid changes.
    var fileIn = document.createElement('input');
    fileIn.type = 'file'; fileIn.accept = 'image/*'; fileIn.hidden = true;
    document.body.appendChild(fileIn);
    var onPick = null;
    function choose(multiple, cb) { fileIn.multiple = multiple; onPick = cb; fileIn.value = ''; fileIn.click(); }
    fileIn.addEventListener('change', function () { var fs = [].slice.call(fileIn.files); fileIn.value = ''; if (fs.length && onPick) onPick(fs); });
    function replaceAt(i, f) {
      var p = photos[i];
      say('Uploading…');
      upload(f).then(function (src) {
        var next = photos.slice();
        next[i] = { src: src, album: p.album, caption: p.caption, year: p.year, alt: p.sample ? '' : p.alt };
        return save(next, 'Photo replaced.');
      }).catch(function (err) { say(err.message); });
    }
    function stop(el) { ['click', 'pointerdown', 'keydown', 'mousedown'].forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); }); }); }

    var pop = null;
    function closePop() { if (pop) { pop.remove(); pop = null; } }
    function editAt(i, tile) {
      closePop();
      var p = photos[i];
      pop = document.createElement('form');
      pop.className = 'cvp-gal-pop';
      pop.innerHTML = '<p class="cvp-gal-pop-h">Edit photo</p>' +
        '<label>Title (album)<input name="album" maxlength="100" required></label>' +
        '<label>Info (caption)<textarea name="caption" maxlength="200" rows="3"></textarea></label>' +
        '<label>Date (year)<input name="year" maxlength="4" inputmode="numeric" pattern="\\d{4}" placeholder="e.g. 2025"></label>' +
        '<div class="cvp-gal-pop-btns"><button type="button" class="cvp-secbar-btn" data-x>Cancel</button><button type="submit" class="cvp-secbar-btn cvp-secbar-save">Save</button></div>';
      pop.elements.album.value = p.album || '';
      pop.elements.caption.value = p.caption || '';
      pop.elements.year.value = p.year || '';
      document.body.appendChild(pop);
      var r = tile.getBoundingClientRect();
      var w = pop.offsetWidth;
      pop.style.left = Math.max(8, Math.min(window.scrollX + r.left + r.width / 2 - w / 2, window.scrollX + document.documentElement.clientWidth - w - 8)) + 'px';
      pop.style.top = (window.scrollY + r.top + 48) + 'px';
      pop.elements.album.focus();
      pop.querySelector('[data-x]').addEventListener('click', closePop);
      pop.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePop(); });
      pop.addEventListener('submit', function (e) {
        e.preventDefault();
        var year = pop.elements.year.value.trim();
        if (year && !/^\d{4}$/.test(year)) { say('A year must have 4 digits.'); return; }
        var next = photos.slice();
        next[i] = Object.assign({}, p, { album: pop.elements.album.value.trim() || 'Photos', caption: pop.elements.caption.value.trim(), year: year });
        closePop();
        save(next, 'Photo saved.');
      });
    }

    var moving = null;
    function moveAt(i, tile, bar) {
      if (moving) moving.cancel();
      var img = tile.querySelector('img');
      var start = (photos[i].pos || getComputedStyle(img).objectPosition || '50% 50%').split(' ').map(function (v) { return parseFloat(v); });
      var pos = [isNaN(start[0]) ? 50 : start[0], isNaN(start[1]) ? 50 : start[1]];
      var before = img.style.objectPosition;
      tile.classList.add('pf-moving');
      bar.classList.add('is-moving');
      var drag = null;
      function down(e) { e.preventDefault(); e.stopPropagation(); drag = { x: e.clientX, y: e.clientY, p: pos.slice() }; img.setPointerCapture(e.pointerId); }
      function move(e) {
        if (!drag) return;
        var r = img.getBoundingClientRect();
        // dragging right shows more of the left side: the position goes down
        pos[0] = Math.round(Math.max(0, Math.min(100, drag.p[0] - (e.clientX - drag.x) / r.width * 150)));
        pos[1] = Math.round(Math.max(0, Math.min(100, drag.p[1] - (e.clientY - drag.y) / r.height * 150)));
        img.style.objectPosition = pos[0] + '% ' + pos[1] + '%';
      }
      function up() { drag = null; }
      function block(e) { if (bar.contains(e.target)) return; e.preventDefault(); e.stopImmediatePropagation(); } // the bar's Save/Cancel still work
      img.addEventListener('pointerdown', down);
      img.addEventListener('pointermove', move);
      img.addEventListener('pointerup', up);
      tile.addEventListener('click', block, true);
      function end() {
        img.removeEventListener('pointerdown', down); img.removeEventListener('pointermove', move); img.removeEventListener('pointerup', up);
        tile.removeEventListener('click', block, true);
        tile.classList.remove('pf-moving'); bar.classList.remove('is-moving');
        moving = null;
      }
      moving = {
        save: function () {
          end();
          var next = photos.slice();
          next[i] = Object.assign({}, photos[i], { pos: pos[0] + '% ' + pos[1] + '%' });
          save(next, 'Photo position saved.');
        },
        cancel: function () { img.style.objectPosition = before; end(); },
      };
      say('Drag the photo to choose the part the card shows, then Save.');
    }

    function decorate() {
      var grid = document.querySelector('[data-photo-grid]');
      if (!grid) return;
      var section = grid.closest('.port-section');
      if (section && !section.querySelector('.cvp-gal-topbar')) {
        section.classList.add('cvp-has-secbar');
        var top = document.createElement('div');
        top.className = 'cvp-secbar cvp-gal-topbar';
        top.innerHTML = '<span class="cvp-secbar-state cvp-gal-count"></span>' +
          '<button type="button" class="cvp-secbar-btn cvp-secbar-save cvp-gal-up">⬆︎ Upload photos</button>' +
          '<span class="cvp-secbar-note cvp-gal-topmsg" role="status"></span>';
        section.insertBefore(top, section.firstChild);
        top.querySelector('.cvp-gal-up').addEventListener('click', function () { choose(true, addFiles); });
      }
      var count = section && section.querySelector('.cvp-gal-count');
      if (count) count.textContent = photos.length + (photos.length === 1 ? ' photo' : ' photos');
      grid.querySelectorAll('.port-tile').forEach(function (tile) {
        if (tile.querySelector('.cvp-tile-bar')) return;
        var i = Number(tile.getAttribute('data-image'));
        if (!photos[i]) return;
        tile.classList.add('cvp-has-secbar');
        var bar = document.createElement('div');
        bar.className = 'cvp-secbar cvp-tile-bar';
        bar.innerHTML = '<button type="button" class="cvp-secbar-btn" data-a="rep" title="Upload a new image in place of this one">⬆︎ Replace</button>' +
          '<button type="button" class="cvp-secbar-btn" data-a="edit" title="Title, info and date">✎ Edit</button>' +
          '<button type="button" class="cvp-secbar-btn" data-a="move" title="Drag the photo to choose the part the card shows">✥ Move</button>' +
          '<button type="button" class="cvp-secbar-btn cvp-tile-del" data-a="del" title="Remove this photo" aria-label="Remove this photo">✕</button>' +
          '<button type="button" class="cvp-secbar-btn cvp-secbar-save" data-a="msave">Save</button>' +
          '<button type="button" class="cvp-secbar-btn" data-a="mcancel">Cancel</button>';
        stop(bar);
        bar.addEventListener('click', function (e) {
          var b = e.target.closest('[data-a]');
          if (!b) return;
          var a = b.getAttribute('data-a');
          if (a === 'rep') choose(false, function (fs) { replaceAt(i, fs[0]); });
          else if (a === 'edit') editAt(i, tile);
          else if (a === 'move') moveAt(i, tile, bar);
          else if (a === 'msave' && moving) moving.save();
          else if (a === 'mcancel' && moving) moving.cancel();
          else if (a === 'del') {
            if (!confirm('Remove this photo from the gallery?')) return;
            var next = photos.slice(); next.splice(i, 1); save(next, 'Photo removed.');
          }
        });
        tile.appendChild(bar);
      });
    }
    var gridEl = document.querySelector('[data-photo-grid]');
    if (gridEl) new MutationObserver(function () { closePop(); decorate(); }).observe(gridEl, { childList: true });
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

    fetch('/api/gallery', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) { photos = d.photos || []; draw(); showOnPage(); decorate(); })
      .catch(function () { ul.innerHTML = '<li class="cvp-empty">Could not read the photos.</li>'; });
  })();

  // Researcher only (CFG.research): add, edit, remove and reorder the rows of the research table (worker/research.js).
  if (CFG.research) (function () {
    var TYPES = ['Publications', 'Collaborations', 'Thesis'];
    var FIELDS = [
      ['title', 'Title', 'input', 'e.g. DocSafe'],
      ['meta', 'Details', 'input', 'e.g. 2026 · IEEE Access'],
      ['type', 'Type', 'select'],
      ['problem', 'Problem', 'textarea'],
      ['method', 'Method', 'textarea'],
      ['role', 'My contribution', 'textarea'],
      ['outcome', 'Outcome', 'textarea'],
      ['label', 'Link text', 'input', 'e.g. Paper'],
      ['url', 'Link', 'input', 'https://… or cv.html'],
    ];
    var rows = [];
    var editing = -2; // row being edited; -1 = a new row; -2 = none
    var sec = document.createElement('details');
    sec.className = 'cvp-sched cvp-res';
    sec.open = true;
    sec.innerHTML = '<summary>Table rows</summary>' +
      '<p class="cvp-hint">Add, edit, remove or move the papers. Saved for all visitors. Only rows of type Publications are shown on the page; the four research areas above the papers are written in researcher.html.</p>' +
      '<button type="button" class="cvp-add cvp-res-new">Add row</button>' +
      '<ul class="cvp-res-list"><li class="cvp-empty">Loading…</li></ul>' +
      '<p class="cvp-msg cvp-res-msg" role="status"></p>';
    var foot = box.querySelector('.cvp-foot');
    foot.parentNode.insertBefore(sec, foot);
    var ul = sec.querySelector('.cvp-res-list');
    var rmsg = sec.querySelector('.cvp-res-msg');
    function say(t) { rmsg.textContent = t; }

    function form(r, i) {
      var f = document.createElement('form');
      f.className = 'cvp-res-form';
      f.innerHTML = FIELDS.map(function (fd) {
        var v = esc(r[fd[0]] || '');
        var ctl = fd[2] === 'select'
          ? '<select name="type">' + TYPES.map(function (t) { return '<option' + (t === (r.type || 'Publications') ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>'
          : fd[2] === 'textarea' ? '<textarea name="' + fd[0] + '" rows="3" maxlength="1200">' + v + '</textarea>'
          : '<input name="' + fd[0] + '" value="' + v + '" placeholder="' + esc(fd[3] || '') + '"' + (fd[0] === 'title' ? ' required maxlength="120"' : ' maxlength="500"') + '>';
        return '<label class="cvp-field' + (fd[2] === 'textarea' ? ' cvp-field--wide' : '') + '">' + fd[1] + ctl + '</label>';
      }).join('') +
        '<div class="cvp-res-formbtns"><button type="submit" class="cvp-add">' + (i < 0 ? 'Add this row' : 'Save row') + '</button>' +
        '<button type="button" class="cvp-res-cancel">Cancel</button></div>';
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var row = {};
        FIELDS.forEach(function (fd) { row[fd[0]] = f.elements[fd[0]].value.trim(); });
        if (row.url && !row.label) row.label = 'Link';
        var next = rows.slice();
        if (i < 0) next.unshift(row); else next[i] = row;
        save(next, i < 0 ? 'Row added at the top.' : 'Row saved.');
      });
      f.querySelector('.cvp-res-cancel').addEventListener('click', function () { editing = -2; draw(); say(''); });
      return f;
    }

    function draw() {
      ul.innerHTML = '';
      if (editing === -1) { var li0 = document.createElement('li'); li0.className = 'cvp-res-item is-edit'; li0.appendChild(form({}, -1)); ul.appendChild(li0); }
      if (!rows.length && editing !== -1) { ul.innerHTML = '<li class="cvp-empty">No rows yet.</li>'; return; }
      rows.forEach(function (r, i) {
        var li = document.createElement('li');
        li.className = 'cvp-res-item';
        if (editing === i) { li.classList.add('is-edit'); li.appendChild(form(r, i)); ul.appendChild(li); return; }
        li.innerHTML = '<span class="cvp-res-text"><b>' + esc(r.title) + '</b> <span class="cvp-badge">' + esc(r.type) + '</span><br><small>' + esc(r.meta || '') + '</small></span>' +
          '<span class="cvp-res-btns">' +
          '<button type="button" data-act="up" title="Move up" aria-label="Move up"' + (i ? '' : ' disabled') + '>↑</button>' +
          '<button type="button" data-act="down" title="Move down" aria-label="Move down"' + (i < rows.length - 1 ? '' : ' disabled') + '>↓</button>' +
          '<button type="button" data-act="edit">Edit</button>' +
          '<button type="button" class="cvp-del" data-act="del" title="Remove" aria-label="Remove this row">✕</button></span>';
        li.addEventListener('click', function (e) {
          var b = e.target.closest('button[data-act]');
          if (!b) return;
          var act = b.dataset.act, next = rows.slice();
          if (act === 'edit') { editing = i; draw(); return; }
          if (act === 'del') {
            if (!confirm('Remove “' + r.title + '” from the table?')) return;
            next.splice(i, 1);
            save(next, 'Row removed.');
            return;
          }
          var j = act === 'up' ? i - 1 : i + 1;
          next[i] = rows[j]; next[j] = rows[i];
          save(next, 'Row moved.');
        });
        ul.appendChild(li);
      });
    }

    function save(list, okText) {
      say('Saving…');
      return fetch('/api/research', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ rows: list }), credentials: 'same-origin' })
        .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Save failed'); return d; }); })
        .then(function (d) {
          rows = d.rows; editing = -2; draw(); say(okText);
          if (window.pfResearch) window.pfResearch.show(rows);
        })
        .catch(function (e) { say(e.message.indexOf('Not logged in') === 0 ? 'Session ended: reload to log in again.' : e.message); });
    }

    sec.querySelector('.cvp-res-new').addEventListener('click', function () { editing = -1; draw(); ul.querySelector('input[name="title"]').focus(); });
    fetch('/api/research', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) { rows = d.rows || []; draw(); })
      .catch(function () { ul.innerHTML = '<li class="cvp-empty">Could not read the rows.</li>'; });
  })();

  var min = box.querySelector('.cvp-min');
  min.addEventListener('click', function () {
    var closed = box.classList.toggle('is-min');
    min.setAttribute('aria-expanded', String(!closed));
    min.textContent = closed ? '+' : '–';
  });
  // The Data page has no styles to choose: its Control Panel card starts closed (– / + still opens it).
  if (CFG.page === 'data') { box.classList.add('is-min'); min.setAttribute('aria-expanded', 'false'); min.textContent = '+'; }
})();
