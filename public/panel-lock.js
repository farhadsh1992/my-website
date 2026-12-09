// Auto-lock for the private /panel pages (loaded only there, by worker/panel.js).
// After window.SITE_PANEL.lockMinutes without mouse, key, touch or scroll activity the panel locks itself
// (/panel...?logout). While the user is active it tells the server at most every two minutes, so the server
// session (worker/session.js) stays open too. A select.panel-lock-min changes the time for every panel.
(function () {
  var CFG = window.SITE_PANEL || {};
  var minutes = CFG.lockMinutes || 10;
  var lastActive = Date.now();
  var lastPing = Date.now();
  var PING_EVERY = 2 * 60 * 1000;

  function lock() {
    location.href = location.pathname + '?logout&locked=' + minutes;
  }
  function ping() {
    lastPing = Date.now();
    fetch('/api/panel/session', { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { if (r.status === 401) lock(); return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.minutes && d.minutes !== minutes) { minutes = d.minutes; sync(); } })
      .catch(function () {});
  }
  function active() {
    lastActive = Date.now();
    if (lastActive - lastPing > PING_EVERY) ping();
  }
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(function (ev) {
    window.addEventListener(ev, active, { passive: true, capture: true });
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });

  function fmt(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function tick() {
    var left = minutes * 60 * 1000 - (Date.now() - lastActive);
    if (left <= 0) return lock();
    var show = left < 60 * 1000 ? '· locks in ' + fmt(left) : '';
    document.querySelectorAll('.panel-lock-left').forEach(function (el) { el.textContent = show; });
  }
  function sync() {
    document.querySelectorAll('select.panel-lock-min').forEach(function (s) { s.value = String(minutes); });
  }
  setInterval(tick, 1000);

  document.addEventListener('change', function (e) {
    var sel = e.target;
    if (!sel.matches || !sel.matches('select.panel-lock-min')) return;
    var n = Number(sel.value);
    fetch('/api/panel/session', { method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ minutes: n }) })
      .then(function (r) { if (r.status === 401) lock(); return r.json(); })
      .then(function (d) { if (d && d.ok) { minutes = d.minutes; lastActive = lastPing = Date.now(); } sync(); })
      .catch(function () { sync(); });
  });
})();
