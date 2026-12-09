// CV panel: loaded only by /cv_panel (functions/cv_panel.js adds it to the live cv page after login).
// Click a style to preview it here; "Save for everyone" stores it on Cloudflare, and cv.html shows it to all visitors.
(function () {
  var STYLES = [
    { id: 'blue', name: 'Blue', note: 'Default', sw: ['#18395f', '#a7d0ff'] },
    { id: 'red', name: 'Red', note: '#701705', sw: ['#701705', '#ffad99'] },
    { id: 'dune', name: 'Dune', note: 'Dune: Part Three', sw: ['#5b3519', '#f2b766'] },
    { id: 'avengers', name: 'Doomsday', note: 'Avengers: Doomsday', sw: ['#16231d', '#8ef0b0'] },
    { id: 'christmas', name: 'Christmas', note: 'Snow and candy cane', sw: ['#8b1515', '#1f7a45'] },
    { id: 'newyear', name: 'New Year', note: 'Midnight and gold', sw: ['#0b1233', '#f5c451'] },
  ];
  var root = document.documentElement;
  var live = null;

  var box = document.createElement('aside');
  box.className = 'cvp';
  box.setAttribute('aria-label', 'CV panel');
  box.innerHTML =
    '<div class="cvp-head"><strong>CV panel</strong><button type="button" class="cvp-min" aria-expanded="true" title="Hide/show">–</button></div>' +
    '<div class="cvp-body">' +
    '<p class="cvp-live">Live style: <b>…</b></p>' +
    '<div class="cvp-grid" role="radiogroup" aria-label="Colour style"></div>' +
    '<button type="button" class="cvp-save" disabled>Save for everyone</button>' +
    '<p class="cvp-msg" role="status"></p>' +
    '<p class="cvp-foot"><a href="/cv" target="_blank" rel="noopener">Open public CV</a> · <a href="/cv_panel?logout">Lock</a></p>' +
    '</div>';
  document.body.appendChild(box);

  var grid = box.querySelector('.cvp-grid');
  var save = box.querySelector('.cvp-save');
  var msg = box.querySelector('.cvp-msg');
  var liveEl = box.querySelector('.cvp-live b');

  STYLES.forEach(function (s) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'cvp-opt';
    b.dataset.style = s.id;
    b.setAttribute('role', 'radio');
    b.innerHTML = '<span class="cvp-sw" style="--a:' + s.sw[0] + ';--b:' + s.sw[1] + '"></span><span class="cvp-name">' + s.name + '</span><span class="cvp-note">' + s.note + '</span>';
    b.addEventListener('click', function () { preview(s.id); });
    grid.appendChild(b);
  });

  function current() { return root.getAttribute('data-cv-accent') || 'blue'; }
  function nameOf(id) { var s = STYLES.filter(function (x) { return x.id === id; })[0]; return s ? s.name : id; }
  function refresh() {
    var cur = current();
    grid.querySelectorAll('.cvp-opt').forEach(function (b) {
      var on = b.dataset.style === cur;
      b.setAttribute('aria-checked', String(on));
      b.classList.toggle('is-live', b.dataset.style === live);
    });
    liveEl.textContent = live ? nameOf(live) : '…';
    save.disabled = !live || cur === live;
    save.textContent = save.disabled ? 'Saved' : 'Save “' + nameOf(cur) + '” for everyone';
  }
  function preview(id) { root.setAttribute('data-cv-accent', id); msg.textContent = id === live ? '' : 'Preview only. Visitors still see ' + nameOf(live) + '.'; refresh(); }

  fetch('/api/cv-settings', { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (d) { live = d.style || 'blue'; root.setAttribute('data-cv-accent', live); refresh(); })
    .catch(function () { msg.textContent = 'Could not read the live style.'; });

  save.addEventListener('click', function () {
    var id = current();
    save.disabled = true;
    msg.textContent = 'Saving…';
    fetch('/api/cv-settings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ style: id }), credentials: 'same-origin' })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.d.error || 'Save failed');
        live = res.d.style;
        try { localStorage.setItem('cv-style-live', live); } catch (e) {}
        msg.textContent = 'Saved. Everyone now sees ' + nameOf(live) + '.';
        refresh();
      })
      .catch(function (e) { msg.textContent = e.message === 'Not logged in.' ? 'Session ended: reload to log in again.' : e.message; refresh(); });
  });

  var min = box.querySelector('.cvp-min');
  min.addEventListener('click', function () {
    var closed = box.classList.toggle('is-min');
    min.setAttribute('aria-expanded', String(!closed));
    min.textContent = closed ? '+' : '–';
  });
})();
