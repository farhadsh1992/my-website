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
    'ai-twin': [
      { id: 'glass', name: 'Glass', note: 'Default, new design', sw: ['#1f304a', '#b4d7ff'] },
      { id: 'old', name: 'Old', note: 'The original page', sw: ['#0b0b0c', '#e63946'] },
    ],
  };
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
    '<div class="cvp-grid" role="radiogroup" aria-label="Colour style"></div>' +
    '<button type="button" class="cvp-save" disabled>Default</button>' +
    '<p class="cvp-msg" role="status"></p>' +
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
    liveEl.innerHTML = 'Visitors see: <b>' + esc(nameOf(state.style)) + '</b>' +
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

  var min = box.querySelector('.cvp-min');
  min.addEventListener('click', function () {
    var closed = box.classList.toggle('is-min');
    min.setAttribute('aria-expanded', String(!closed));
    min.textContent = closed ? '+' : '–';
  });
})();
