// Site panel: loaded only by /panel/<page> (worker/panel.js adds it to the live page after login and sets
// window.SITE_PANEL = { page, title, attr, styles, pages }).
// - Click a style to preview it here; "Set as default" makes it the style visitors see.
// - Schedule: between two dates (both included, Lisbon time) visitors see another style instead.
// Everything is stored on Cloudflare through /api/settings/<page> (worker/site_settings.js).
(function () {
  var CATALOG = {
    cv: [
      { id: 'blue', name: 'Blue', note: 'Default', sw: ['#18395f', '#a7d0ff'] },
      { id: 'red', name: 'Red', note: '#701705', sw: ['#701705', '#ffad99'] },
      { id: 'dune', name: 'Dune', note: 'Dune: Part Three', sw: ['#5b3519', '#f2b766'] },
      { id: 'avengers', name: 'Doomsday', note: 'Avengers: Doomsday', sw: ['#16231d', '#8ef0b0'] },
      { id: 'christmas', name: 'Christmas', note: 'Snow and candy cane', sw: ['#8b1515', '#1f7a45'] },
      { id: 'newyear', name: 'New Year', note: 'Midnight and gold', sw: ['#0b1233', '#f5c451'] },
      { id: 'blue-cinema', name: 'Cinema · Blue', note: 'Large portrait header', sw: ['#0b1524', '#a7d0ff'] },
      { id: 'red-cinema', name: 'Cinema · Red', note: 'Large portrait header', sw: ['#1c0703', '#ffad99'] },
      { id: 'dune-cinema', name: 'Cinema · Dune', note: 'Large portrait header', sw: ['#170d06', '#f2b766'] },
      { id: 'avengers-cinema', name: 'Cinema · Doomsday', note: 'Large portrait header', sw: ['#070d0a', '#8ef0b0'] },
      { id: 'christmas-cinema', name: 'Cinema · Christmas', note: 'Large portrait header', sw: ['#1f0505', '#ffb0a6'] },
      { id: 'newyear-cinema', name: 'Cinema · New Year', note: 'Large portrait header', sw: ['#05081c', '#f5c451'] },
    ],
    blog: [
      { id: 'navy', name: 'Navy', note: 'Blue, default', sw: ['#1a2841', '#a9cbff'] },
      { id: 'wine', name: 'Wine', note: 'Plum and rose', sw: ['#2a1b27', '#ffadc9'] },
      { id: 'copper', name: 'Copper', note: 'Warm rust #9c2007', sw: ['#211b1b', '#ffa98e'] },
    ],
    'my-projects': [
      { id: 'blue-glass', name: 'Blue · Glass', note: 'Default, 3-column gallery', sw: ['#172338', '#b6d8ff'] },
      { id: 'blue-spotlight', name: 'Blue · Spotlight', note: '2 columns, Edge Shore wide', sw: ['#0c1424', '#b6d8ff'] },
      { id: 'wine-glass', name: 'Wine · Glass', note: '3-column gallery', sw: ['#2b1d2b', '#ffc0d8'] },
      { id: 'wine-spotlight', name: 'Wine · Spotlight', note: '2 columns, Edge Shore wide', sw: ['#1b1019', '#ffc0d8'] },
    ],
    researcher: [
      { id: 'arctic', name: 'Arctic Minimal', note: 'Default · cool tones and space', sw: ['#e6f0f8', '#4a85ac'] },
      { id: 'signature', name: 'Site Signature', note: 'Charcoal and red', sw: ['#1e1b21', '#ff727a'] },
      { id: 'journal', name: 'Paper Journal', note: 'Academic editorial', sw: ['#f3eddf', '#3a633e'] },
      { id: 'bento', name: 'Bento Lab', note: 'Modular research cards', sw: ['#183127', '#a9ef94'] },
      { id: 'cinema', name: 'Cinema', note: 'Full-width imagery', sw: ['#281d18', '#e0a45f'] },
      { id: 'atlas', name: 'Research Atlas', note: 'Blueprint and timeline', sw: ['#132c48', '#72d9f3'] },
      { id: 'swiss', name: 'Swiss Grid', note: 'Bold type and rules', sw: ['#fffaf7', '#c52b42'] },
      { id: 'masonry', name: 'Studio Masonry', note: 'Asymmetric image wall', sw: ['#f6e5e6', '#b26087'] },
    ],
    'image-gallery': [
      { id: 'cinema', name: 'Cinema', note: 'Default · full-width imagery', sw: ['#281d18', '#e0a45f'] },
      { id: 'signature', name: 'Site Signature', note: 'Charcoal and red', sw: ['#1e1b21', '#ff727a'] },
      { id: 'journal', name: 'Paper Journal', note: 'Academic editorial', sw: ['#f3eddf', '#3a633e'] },
      { id: 'bento', name: 'Bento Lab', note: 'Modular research cards', sw: ['#183127', '#a9ef94'] },
      { id: 'atlas', name: 'Research Atlas', note: 'Blueprint and timeline', sw: ['#132c48', '#72d9f3'] },
      { id: 'swiss', name: 'Swiss Grid', note: 'Bold type and rules', sw: ['#fffaf7', '#c52b42'] },
      { id: 'masonry', name: 'Studio Masonry', note: 'Asymmetric image wall', sw: ['#f6e5e6', '#b26087'] },
      { id: 'arctic', name: 'Arctic Minimal', note: 'Cool tones and space', sw: ['#e6f0f8', '#4a85ac'] },
    ],
    'ai-twin': [
      { id: 'glass', name: 'Glass', note: 'Default, new design', sw: ['#1f304a', '#b4d7ff'] },
      { id: 'old', name: 'Old', note: 'The original page', sw: ['#0b0b0c', '#e63946'] },
    ],
  };
  // Colour palettes for pages with `colors` in worker/pages.js (Researcher, Image Gallery), set in html[CFG.colorAttr].
  var COLORS = [
    { id: 'own', name: 'Style colours', note: 'The style’s own palette', sw: ['#5b5b66', '#d9d9de'] },
    { id: 'darkblue', name: 'Dark blue', note: 'Navy, light-blue accent', sw: ['#0e1a2b', '#7fb6ff'] },
    { id: 'lightblue', name: 'Light blue', note: 'Pale blue, blue accent', sw: ['#eef4fa', '#2a6db3'] },
    { id: 'wine', name: 'Wine red', note: 'Plum, rose accent', sw: ['#1e0f15', '#ff8fb0'] },
    { id: 'black', name: 'Black', note: 'Black and white', sw: ['#0a0a0a', '#ffffff'] },
    { id: 'white', name: 'White', note: 'White and black', sw: ['#ffffff', '#111111'] },
  ];
  var CFG = window.SITE_PANEL || { page: 'cv', title: 'CV', attr: 'data-cv-accent', styles: [], pages: {} };
  var API = '/api/settings/' + CFG.page;
  var LIVE_KEY = CFG.page + '-style-live';
  var STYLES = (CATALOG[CFG.page] || []).filter(function (s) { return CFG.styles.indexOf(s.id) >= 0; });

  // Under /panel/<page> the page has <base href="/">: keep its in-page "#section" links on this page.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    var id = a.getAttribute('href').slice(1);
    var t = id && document.getElementById(id);
    e.preventDefault();
    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', location.pathname + (id ? '#' + id : ''));
  });
  // Links to another page that has a panel (the menu: CV, My Projects, Blog, AI Twin, the logo) open that
  // page's panel instead, so the whole site can be browsed in panel mode. Other links leave it.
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
  markLinks();
  new MutationObserver(markLinks).observe(document.body, { childList: true, subtree: true });
  var root = document.documentElement;
  var state = null; // { style, base, schedule, active, today }

  var box = document.createElement('aside');
  box.className = 'cvp';
  box.setAttribute('aria-label', CFG.title + ' panel');
  box.innerHTML =
    '<div class="cvp-head"><strong>' + CFG.title + ' panel</strong><select class="cvp-pages" aria-label="Open the panel of another page"></select><button type="button" class="cvp-min" aria-expanded="true" title="Hide/show">–</button></div>' +
    '<div class="cvp-body">' +
    '<p class="cvp-live">Visitors see: <b>…</b></p>' +
    '<fieldset class="cvp-dl cvp-vis" hidden><legend>Public page</legend>' +
    '<label><input type="checkbox" class="cvp-vis-box"> <span><b>Show this page to visitors</b><small>When off, the page answers “not found” and its menu links are hidden on every page. This panel still shows it.</small></span></label>' +
    '</fieldset>' +
    '<div class="cvp-grid" role="radiogroup" aria-label="Colour style"></div>' +
    '<button type="button" class="cvp-save" disabled>Default</button>' +
    '<p class="cvp-msg" role="status"></p>' +
    '<fieldset class="cvp-dl cvp-col" hidden><legend>Colour (all styles)</legend>' +
    '<div class="cvp-grid cvp-colors" role="radiogroup" aria-label="Colour"></div>' +
    '</fieldset>' +
    '<fieldset class="cvp-dl" hidden><legend>Download CV button gives</legend>' +
    '<label><input type="radio" name="cvp-dl" value="page"> <span><b>PDF made from this page</b><small>Opens the print window (Save as PDF)</small></span></label>' +
    '<label><input type="radio" name="cvp-dl" value="pdf"> <span><b>Résumé file</b><small><a href="/assets/documents/farhad-shadmand-resume.pdf" target="_blank" rel="noopener">farhad-shadmand-resume.pdf</a></small></span></label>' +
    '</fieldset>' +
    '<fieldset class="cvp-dl cvp-fx" hidden><legend>Focus area highlights</legend>' +
    '<p class="cvp-fx-text">Click a focus area on the CV. Then every part of the CV gets a small button: <b>−</b> removes a highlighted part from that area, <b>+</b> adds a part. Saved for all visitors.</p>' +
    '<p class="cvp-fx-now"></p>' +
    '<button type="button" class="cvp-fx-reset" hidden>Undo all changes of this area</button>' +
    '</fieldset>' +
    '<details class="cvp-sched" open><summary>Schedule a style</summary>' +
    '<form class="cvp-form">' +
    '<label class="cvp-field cvp-field--wide">Style<select name="style"></select></label>' +
    '<label class="cvp-field">From<input type="date" name="from" required></label>' +
    '<label class="cvp-field">To<input type="date" name="to" required></label>' +
    '<button type="submit" class="cvp-add">Add period</button>' +
    '</form>' +
    '<ul class="cvp-list"></ul>' +
    '<p class="cvp-hint">Both days are included (Lisbon time). Outside every period visitors see the default.</p>' +
    '</details>' +
    '<p class="cvp-foot"><a href="' + (CFG.path || '/') + '" class="cvp-public" target="_blank" rel="noopener">Open the public page</a> · <a href="/panel">All panels</a> · <a href="/panel?logout">Lock now</a></p>' +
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

  var grid = box.querySelector('.cvp-grid');
  var save = box.querySelector('.cvp-save');
  var msg = box.querySelector('.cvp-msg');
  var liveEl = box.querySelector('.cvp-live');
  var form = box.querySelector('.cvp-form');
  var list = box.querySelector('.cvp-list');

  STYLES.forEach(function (s) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'cvp-opt';
    b.dataset.style = s.id;
    b.setAttribute('role', 'radio');
    b.innerHTML = '<span class="cvp-sw" style="--a:' + s.sw[0] + ';--b:' + s.sw[1] + '"></span><span class="cvp-name">' + s.name + '</span><span class="cvp-note">' + s.note + '</span>';
    b.addEventListener('click', function () { preview(s.id); });
    grid.appendChild(b);
    var o = document.createElement('option');
    o.value = s.id;
    o.textContent = s.name;
    form.elements.style.appendChild(o);
  });

  // Pages with `toggle`: show or hide the public page. Pages with `colors`: the colour palette (saved at once).
  var vis = box.querySelector('.cvp-vis');
  var visBox = box.querySelector('.cvp-vis-box');
  var col = box.querySelector('.cvp-col');
  var colorGrid = box.querySelector('.cvp-colors');
  function colorName(id) { var c = COLORS.filter(function (x) { return x.id === id; })[0]; return c ? c.name : id; }
  COLORS.forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'cvp-opt';
    b.dataset.color = c.id;
    b.setAttribute('role', 'radio');
    b.innerHTML = '<span class="cvp-sw" style="--a:' + c.sw[0] + ';--b:' + c.sw[1] + '"></span><span class="cvp-name">' + c.name + '</span><span class="cvp-note">' + c.note + '</span>';
    b.addEventListener('click', function () {
      if (!state || !state.colors || state.colors.indexOf(c.id) < 0) return;
      root.setAttribute(CFG.colorAttr, c.id);
      send({ color: c.id }, 'Colour is now ' + c.name + ' for every style.').then(function (ok) {
        if (ok) try { localStorage.setItem(CFG.page + '-color-live', state.color); } catch (e) {}
        root.setAttribute(CFG.colorAttr, state.color);
        refresh();
      });
    });
    colorGrid.appendChild(b);
  });
  visBox.addEventListener('change', function () {
    var on = visBox.checked;
    send({ visible: on }, on ? 'The page is now public, and its menu links show on every page.' : 'The page is now hidden: visitors get “not found”.');
  });
  function showExtras() {
    if (!state) return;
    vis.hidden = !('visible' in state);
    col.hidden = !state.colors;
    if (state.colors && CFG.colorAttr) root.setAttribute(CFG.colorAttr, state.color);
  }

  function current() { return (CFG.attr && root.getAttribute(CFG.attr)) || (STYLES[0] && STYLES[0].id); }
  function nameOf(id) { var s = STYLES.filter(function (x) { return x.id === id; })[0]; return s ? s.name : id; }
  function nice(d) {
    var p = d.split('-');
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function refresh() {
    var cur = current();
    grid.querySelectorAll('.cvp-opt').forEach(function (b) {
      b.setAttribute('aria-checked', String(b.dataset.style === cur));
      b.classList.toggle('is-live', !!state && b.dataset.style === state.style);
      b.classList.toggle('is-base', !!state && b.dataset.style === state.base);
    });
    if (!state) return;
    if (state.colors) {
      var curColor = (CFG.colorAttr && root.getAttribute(CFG.colorAttr)) || state.color;
      colorGrid.querySelectorAll('.cvp-opt').forEach(function (b) {
        b.setAttribute('aria-checked', String(b.dataset.color === curColor));
        b.classList.toggle('is-live', b.dataset.color === state.color);
      });
    }
    if ('visible' in state) visBox.checked = state.visible;
    liveEl.innerHTML = ('visible' in state && !state.visible ? '<span class="cvp-tag cvp-tag--off">Hidden from the public</span><br>' : '') +
      'Visitors see: <b>' + esc(nameOf(state.style)) + '</b>' +
      (state.colors ? ' · ' + esc(colorName(state.color)) : '') +
      (state.active ? ' <span class="cvp-tag">scheduled until ' + esc(nice(state.active.to)) + '</span>' : '') +
      '<br><span class="cvp-sub">Default: ' + esc(nameOf(state.base)) + '</span>';
    save.disabled = cur === state.base;
    save.textContent = save.disabled ? 'Default: ' + nameOf(state.base) : 'Set “' + nameOf(cur) + '” as default';
    renderSchedule();
  }

  function renderSchedule() {
    list.innerHTML = '';
    if (!state.schedule.length) {
      list.innerHTML = '<li class="cvp-empty">No scheduled periods.</li>';
      return;
    }
    state.schedule.forEach(function (p, i) {
      var li = document.createElement('li');
      var status = p.to < state.today ? 'past' : p.from > state.today ? 'upcoming' : 'now';
      li.className = 'cvp-period is-' + status;
      li.innerHTML =
        '<span class="cvp-sw cvp-sw--sm" style="--a:' + STYLES.filter(function (s) { return s.id === p.style; })[0].sw.join(';--b:') + '"></span>' +
        '<span class="cvp-period-text"><b>' + esc(nameOf(p.style)) + '</b> <span class="cvp-badge">' + status + '</span><br>' +
        esc(nice(p.from)) + ' → ' + esc(nice(p.to)) + '</span>' +
        '<button type="button" class="cvp-del" aria-label="Remove this period" title="Remove">✕</button>';
      li.querySelector('.cvp-period-text').addEventListener('click', function () { preview(p.style); });
      li.querySelector('.cvp-del').addEventListener('click', function () {
        var next = state.schedule.slice();
        next.splice(i, 1);
        send({ schedule: next }, 'Period removed.');
      });
      list.appendChild(li);
    });
  }

  function preview(id) {
    root.setAttribute(CFG.attr, id);
    msg.textContent = state && id !== state.style ? 'Preview only. Visitors see ' + nameOf(state.style) + '.' : '';
    refresh();
  }

  function send(body, okText) {
    msg.textContent = 'Saving…';
    return fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.d.error || 'Save failed');
        state = res.d;
        try { localStorage.setItem(LIVE_KEY, state.style); } catch (e) {}
        msg.textContent = okText;
        refresh();
        return true;
      })
      .catch(function (e) { msg.textContent = e.message.indexOf('Not logged in') === 0 ? 'Session ended: reload to log in again.' : e.message; refresh(); return false; });
  }

  if (!STYLES.length) {
    var feet = box.querySelectorAll('.cvp-foot');
    box.querySelector('.cvp-body').innerHTML = '<p class="cvp-live">This page has no colour styles yet.</p>';
    feet.forEach(function (f) { box.querySelector('.cvp-body').appendChild(f); });
  } else fetch(API, { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      state = d;
      root.setAttribute(CFG.attr, d.style);
      form.elements.from.value = d.today;
      form.elements.to.value = d.today;
      showDownload();
      showExtras();
      setupFocus();
      refresh();
    })
    .catch(function () { msg.textContent = 'Could not read the live settings.'; });

  // CV only: what the Download CV button gives, for every visitor (state.download: 'page' or 'pdf').
  var dl = box.querySelector('.cvp-dl');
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
      el.appendChild(b);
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

  save.addEventListener('click', function () {
    var id = current();
    send({ style: id }, 'Default is now ' + nameOf(id) + '.');
  });

  form.elements.from.addEventListener('change', function () {
    if (form.elements.to.value < form.elements.from.value) form.elements.to.value = form.elements.from.value;
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!state) return;
    var p = { style: form.elements.style.value, from: form.elements.from.value, to: form.elements.to.value };
    if (!p.from || !p.to || p.from > p.to) { msg.textContent = 'The start date must be on or before the end date.'; return; }
    var clash = state.schedule.filter(function (q) { return q.from <= p.to && p.from <= q.to; })[0];
    send({ schedule: state.schedule.concat([p]) },
      nameOf(p.style) + ' scheduled ' + nice(p.from) + ' → ' + nice(p.to) + '.' +
      (clash ? ' It overlaps ' + nameOf(clash.style) + '; the period that starts first wins.' : ''));
  });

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

    function say(t) { gmsg.textContent = t; }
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
      if (!files.length) return;
      var added = [], n = 0;
      var chain = Promise.resolve();
      files.forEach(function (f) {
        chain = chain.then(function () {
          say('Uploading ' + (++n) + ' of ' + files.length + '…');
          return upload(f).then(function (src) { added.push({ src: src, album: 'Photos', caption: '', year: '' }); });
        });
      });
      chain.then(function () { return save(photos.concat(added), added.length + (added.length === 1 ? ' photo added' : ' photos added') + '. Give them an album and caption, then Save text.'); })
        .catch(function (err) { if (added.length) save(photos.concat(added), err.message); else say(err.message); });
    });
    saveBtn.addEventListener('click', function () {
      var bad = photos.filter(function (p) { return p.year && !/^\d{4}$/.test(p.year); })[0];
      if (bad) { say('A year must have 4 digits.'); return; }
      save(photos, 'Saved.');
    });
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

    fetch('/api/gallery', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) { photos = d.photos || []; draw(); })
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
      '<p class="cvp-hint">Add, edit, remove or move the rows of the research table. Saved for all visitors.</p>' +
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
})();
