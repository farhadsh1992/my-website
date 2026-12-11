// Researcher and Image Gallery pages (portfolio.css). The style comes from html[data-portfolio-style], set by
// the head script of each page from /api/settings/<page> (chosen in /panel/researcher, /panel/image-gallery).
// Researcher: search box and type filter for the research table.
// Image Gallery: photos from /api/gallery (edited in the panel; photos.json until then), a random changing
// cover photo, album filter and a lightbox.
(function () {
  'use strict';

  // ---- Researcher: search + filter, and rows edited in /panel/researcher ----
  // The rows written in researcher.html stay until the panel has saved a list (/api/research, source 'kv').
  function wireResearch(root) {
    var search = root.querySelector('[data-research-search]');
    if (!search) return;
    var options = [].slice.call(root.querySelectorAll('[data-research-filter]'));
    var paper = root.querySelector('#research') || root;
    var tbody = paper.querySelector('.port-table tbody');
    var empty = root.querySelector('[data-research-empty]');
    var count = root.querySelector('[data-count]');
    var active = 'All';
    // Column labels for the phone layout: copies of the (translated) table headers 2–5.
    var heads = [].slice.call(paper.querySelectorAll('.port-table thead th span[data-en]')).slice(1);
    function refresh() {
      var terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      var shown = 0;
      [].slice.call(tbody.querySelectorAll('tr[data-research-type]')).forEach(function (row) {
        var text = row.textContent.toLowerCase();
        row.hidden = (active !== 'All' && row.dataset.researchType !== active) ||
          !terms.every(function (t) { return text.indexOf(t) >= 0; });
        if (!row.hidden) shown++;
      });
      empty.hidden = shown > 0;
      count.textContent = shown;
    }
    function label(i) {
      var l = heads[i].cloneNode(true);
      l.className = 'port-cell-label';
      l.setAttribute('aria-hidden', 'true');
      return l.outerHTML;
    }
    function show(rows) {
      // Only papers are listed; the research areas are their own table above.
      rows = rows.filter(function (r) { return r.type === 'Publications'; });
      // data-i = the row's place in the list, data-f = the field a piece holds (the panel edits the rows in place)
      tbody.innerHTML = rows.map(function (r, n) {
        var ext = /^https?:/i.test(r.url);
        return '<tr data-research-type="' + esc(r.type) + '" data-i="' + n + '"><th scope="row"><strong data-f="title">' + esc(r.title) + '</strong>' +
          '<span class="port-research-meta" data-f="meta"' + (r.meta ? '' : ' hidden') + '>' + esc(r.meta) + '</span>' +
          (r.url ? '<a href="' + esc(r.url) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + ' aria-label="' + esc(r.label + ' for ' + r.title) + '">' + esc(r.label) + ' ↗</a>' : '') +
          '</th>' + ['problem', 'method', 'role', 'outcome'].map(function (k, i) {
            return '<td>' + label(i) + '<span data-f="' + k + '">' + esc(r[k]) + '</span></td>';
          }).join('') + '</tr>';
      }).join('');
      window.pfResearch.rows = rows;
      refresh();
    }
    options.forEach(function (option) {
      option.addEventListener('click', function () {
        active = option.dataset.researchFilter;
        options.forEach(function (o) { o.setAttribute('aria-pressed', String(o === option)); });
        refresh();
      });
    });
    search.addEventListener('input', refresh);
    window.pfResearch = { show: show, rows: null };
    fetch('/api/research', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && Array.isArray(d.rows) && (d.source === 'kv' || window.SITE_PANEL_PREVIEW)) show(d.rows); })
      .catch(function () {});
  }

  // ---- Image Gallery ----
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // The cover (top image) shows a random photo and changes to another one every few seconds
  // (only on load when the visitor prefers reduced motion).
  var COVER_EVERY = 7000;
  var coverTimer = null;
  function setCover(cover, f) {
    var img = cover.querySelector('img');
    img.src = f.src;
    img.alt = f.alt || f.caption || f.album;
    img.style.objectPosition = f.pos || '';
    if (f.sample) cover.setAttribute('data-sample', 'true'); else cover.removeAttribute('data-sample');
    cover.querySelector('figcaption').innerHTML = esc(f.album) + (f.year ? '<span>' + esc(f.year) + '</span>' : '');
    // the page title is the caption of the photo shown (the album when it has none)
    var h1 = cover.closest('.team-hero') && cover.closest('.team-hero').querySelector('h1');
    if (h1) { h1.textContent = f.caption || f.album || ''; h1.classList.add('is-caption'); }
  }
  function startCover(root, photos) {
    var cover = root.querySelector('[data-cover]');
    var hero = root.querySelector('.team-hero');
    clearInterval(coverTimer);
    if (!photos.length) { cover.hidden = true; hero.classList.add('no-cover'); return; }
    cover.hidden = false;
    hero.classList.remove('no-cover');
    var at = Math.floor(Math.random() * photos.length);
    setCover(cover, photos[at]);
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (photos.length < 2 || still) return;
    coverTimer = setInterval(function () {
      if (document.hidden) return;
      var next = Math.floor(Math.random() * (photos.length - 1));
      at = next >= at ? next + 1 : next; // never the same photo twice in a row
      var f = photos[at];
      var pre = new Image();
      pre.onload = function () {
        cover.classList.add('is-fading');
        root.querySelector('.team-hero').classList.add('is-fading');
        setTimeout(function () { setCover(cover, f); cover.classList.remove('is-fading'); root.querySelector('.team-hero').classList.remove('is-fading'); }, 450);
      };
      pre.src = f.src;
    }, COVER_EVERY);
  }

  // Safari and iPhone/iPad cannot play MP4 from this host (no byte ranges): they get the HLS copy,
  // assets/videos/gallery/<name>.mp4 -> assets/videos/gallery/hls/<name>/index.m3u8.
  var APPLE = /^Apple/.test(navigator.vendor || '');
  function setGalleryVideo(video, src) {
    var m = /^assets\/videos\/gallery\/([A-Za-z0-9._-]+)\.mp4$/.exec(src);
    video.src = APPLE && m && video.canPlayType('application/vnd.apple.mpegurl') ? 'assets/videos/gallery/hls/' + m[1] + '/index.m3u8' : src;
  }

  var current = 0, opener = null, wired = false;
  function tilesOf(root) { return [].slice.call(root.querySelectorAll('[data-photo-grid] .port-tile')); }

  function buildGallery(root, photos) {
    var grid = root.querySelector('[data-photo-grid]');
    var filterBox = root.querySelector('[data-team-filter-box]');
    var filter = root.querySelector('[data-team-filter]');
    root.querySelector('[data-sample-note]').hidden = !photos.some(function (p) { return p.sample; });
    root.querySelector('[data-photo-empty]').hidden = photos.length > 0;
    root.querySelector('[data-browse]').hidden = !photos.length;
    startCover(root, photos);

    grid.innerHTML = photos.map(function (p, i) {
      return '<button type="button" class="port-tile" data-image="' + i + '" data-team="' + esc(p.album) + '"' + (p.sample ? ' data-sample="true"' : '') + (p.video ? ' data-video="' + esc(p.video) + '"' : '') + '>' +
        '<img src="' + esc(p.src) + '" alt="' + esc(p.alt || p.caption || p.album) + '" loading="lazy"' + (p.pos ? ' style="object-position:' + esc(p.pos) + '"' : '') + '>' +
        (p.video ? '<span class="port-tile-play" aria-hidden="true">▶</span>' : '') +
        '<span class="port-tile-copy"><span class="port-tile-title">' + esc(p.album) + '</span>' +
        (p.caption ? '<span class="port-photo-caption">' + esc(p.caption) + '</span>' : '') +
        (p.year ? '<span class="port-item-meta">' + esc(p.year) + '</span>' : '') +
        '<span class="port-tile-arrow" aria-hidden="true">↗</span></span></button>';
    }).join('');

    var teams = photos.map(function (p) { return p.album; })
      .filter(function (t, i, a) { return t && a.indexOf(t) === i; }).sort();
    filterBox.hidden = teams.length < 2;
    while (filter.options.length > 1) filter.remove(1);
    filter.value = '';
    teams.forEach(function (t) {
      var o = document.createElement('option');
      o.value = t; o.textContent = t;
      filter.appendChild(o);
    });
    if (!wired) wireLightbox(root);
  }

  function wireLightbox(root) {
    wired = true;
    var grid = root.querySelector('[data-photo-grid]');
    var filter = root.querySelector('[data-team-filter]');
    var box = root.querySelector('.port-lightbox');
    var steps = [].slice.call(box.querySelectorAll('[data-box-step]'));
    function show(i) {
      var tiles = tilesOf(root);
      current = i;
      var tile = tiles[i], photo = tile.querySelector('img'), meta = tile.querySelector('.port-item-meta'), cap = tile.querySelector('.port-photo-caption');
      var big = box.querySelector('[data-box-image]');
      big.src = photo.src; big.alt = photo.alt;
      // A video entry (src = its poster, video = assets/videos/gallery/<name>.mp4) plays in place of the image.
      var vid = box.querySelector('[data-box-video]');
      if (!vid) {
        vid = document.createElement('video');
        vid.setAttribute('data-box-video', '');
        vid.controls = true; vid.playsInline = true; vid.preload = 'metadata';
        big.parentNode.insertBefore(vid, big.nextSibling);
      }
      vid.pause();
      if (tile.dataset.video) {
        vid.poster = photo.src;
        setGalleryVideo(vid, tile.dataset.video);
        vid.hidden = false; big.hidden = true;
      } else {
        vid.removeAttribute('src'); vid.load();
        vid.hidden = true; big.hidden = false;
      }
      box.querySelector('[data-box-year]').textContent = meta ? meta.textContent : '';
      box.querySelector('[data-box-title]').textContent = tile.dataset.team;
      box.querySelector('[data-box-caption]').textContent = cap ? cap.textContent : '';
      var single = tiles.filter(function (t) { return !t.hidden; }).length < 2;
      steps.forEach(function (s) { s.disabled = single; });
    }
    function step(n) {
      var visible = tilesOf(root).filter(function (t) { return !t.hidden; }).map(function (t) { return Number(t.dataset.image); });
      if (!visible.length) return;
      var at = visible.indexOf(current);
      show(visible[(at + n + visible.length) % visible.length]);
    }
    filter.addEventListener('change', function () {
      tilesOf(root).forEach(function (t) { t.hidden = Boolean(filter.value && t.dataset.team !== filter.value); });
    });
    grid.addEventListener('click', function (e) {
      var tile = e.target.closest && e.target.closest('.port-tile');
      if (!tile) return;
      opener = tile;
      show(Number(tile.dataset.image));
      if (box.showModal) box.showModal(); else box.setAttribute('open', '');
    });
    steps.forEach(function (s) { s.addEventListener('click', function () { step(Number(s.dataset.boxStep)); }); });
    box.querySelector('[data-box-close]').addEventListener('click', function () { box.close(); });
    box.addEventListener('close', function () { var v = box.querySelector('[data-box-video]'); if (v) v.pause(); });
    box.addEventListener('close', function () { if (opener && document.contains(opener)) opener.focus(); });
    box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
    box.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    });
  }

  // Photos come from /api/gallery (the list edited in /panel/image-gallery, worker/gallery.js); where the
  // Worker does not run (the local node server) from assets/images/gallery/photos.json.
  function loadPhotos() {
    var ok = function (r) { if (!r.ok) throw new Error(r.status); return r.json(); };
    return fetch('/api/gallery', { cache: 'no-store' }).then(ok).then(function (d) { return d.photos; })
      .catch(function () { return fetch('assets/images/gallery/photos.json', { cache: 'no-cache' }).then(ok); })
      .catch(function () { return []; })
      .then(function (list) { return Array.isArray(list) ? list.filter(function (p) { return p && p.src; }) : []; });
  }

  function wireGallery(root) {
    if (!root.querySelector('[data-photo-grid]')) return;
    // The panel calls pfGallery.show(list) after a change, or pfGallery.reload().
    window.pfGallery = {
      show: function (list) { buildGallery(root, list); },
      reload: function () { return loadPhotos().then(function (list) { buildGallery(root, list); return list; }); },
    };
    window.pfGallery.reload();
  }

  // ---- Researcher: the portrait in the hero, set in /panel/researcher (GET /api/settings/researcher -> portrait):
  // { show, src } — hidden from visitors when show is false (faded in the panel), src = an uploaded photo or null
  // for the original. Cached in localStorage "researcher-portrait-live".
  var ORIGINAL_PORTRAIT = 'assets/images/researcher-portrait.webp';
  function applyPortrait(root, p) {
    var fig = root.querySelector('.research-hero .port-art.is-portrait');
    if (!fig || !p) return;
    var img = fig.querySelector('img');
    var src = p.src || ORIGINAL_PORTRAIT;
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
    var panel = !!window.SITE_PANEL_PREVIEW;
    fig.hidden = !p.show && !panel;
    fig.classList.toggle('pf-off-panel', !p.show && panel);
    fig.closest('.research-hero').classList.toggle('no-portrait', !p.show && !panel);
  }
  function wirePortrait(root) {
    if (!root.querySelector('.research-hero .port-art.is-portrait')) return;
    try { applyPortrait(root, JSON.parse(localStorage.getItem('researcher-portrait-live') || 'null')); } catch (e) {}
    window.pfPortrait = { apply: function (p) { applyPortrait(root, p); } };
    if (window.SiteLook && window.SiteLook.ready) {
      window.SiteLook.ready.then(function (d) {
        if (!d || !d.portrait) return;
        try { localStorage.setItem('researcher-portrait-live', JSON.stringify(d.portrait)); } catch (e) {}
        applyPortrait(root, d.portrait);
      }, function () {});
    }
  }

  function init() {
    var root = document.querySelector('.portfolio');
    if (!root) return;
    wirePortrait(root);
    wireResearch(root);
    wireGallery(root);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
