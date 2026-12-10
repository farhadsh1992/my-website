// Blog page (timeline design). Posts are public/blog/post-N.txt, fetched 1, 2, 3 … until one is missing:
//   line 1 title, line 2 date, optional "Link: <url>", blank line, paragraphs.
// A post whose date line is a real date goes on the timeline (highest number first) and in Contents;
// a post with a text date such as "Coming soon" is listed under "Upcoming lessons".
// Cover: post-N.{jpg,jpeg,png,gif,webp,svg,mp4,webm}. Paths are absolute so the page also works under /panel/blog.
(function () {
  function parsePost(raw) {
    var lines = raw.replace(/\r\n/g, '\n').split('\n');
    var title = (lines[0] || '').trim();
    var date = (lines[1] || '').trim();
    var bodyLines = lines.slice(2);
    while (bodyLines.length && bodyLines[0].trim() === '') bodyLines.shift();
    var link = '';
    var linkMatch = bodyLines.length && bodyLines[0].match(/^\s*link:\s*(\S+)\s*$/i);
    if (linkMatch) { link = linkMatch[1]; bodyLines.shift(); }
    var paragraphs = bodyLines.join('\n').trim()
      .split(/\n\s*\n/)
      .map(function (p) { return p.replace(/\s*\n\s*/g, ' ').trim(); })
      .filter(Boolean);
    return { title: title, date: date, link: link, paragraphs: paragraphs };
  }

  var MEDIA = [
    { ext: 'jpg', kind: 'image' }, { ext: 'jpeg', kind: 'image' }, { ext: 'png', kind: 'image' },
    { ext: 'gif', kind: 'image' }, { ext: 'webp', kind: 'image' }, { ext: 'svg', kind: 'image' },
    { ext: 'mp4', kind: 'video' }, { ext: 'webm', kind: 'video' },
  ];

  function findMedia(num, callback) {
    var i = 0;
    (function tryNext() {
      if (i >= MEDIA.length) return callback(null);
      var c = MEDIA[i];
      var url = '/blog/post-' + num + '.' + c.ext;
      fetch(url, { method: 'HEAD', cache: 'no-store' })
        .then(function (res) { if (res.ok) callback({ url: url, kind: c.kind }); else { i++; tryNext(); } })
        .catch(function () { i++; tryNext(); });
    })();
  }

  function href(link) {
    if (!link) return '#';
    return /^(https?:)?\/\//.test(link) || link.charAt(0) === '/' ? link : '/' + link;
  }
  function slug(post) {
    var base = (post.link || post.title).replace(/\/+$/, '').split('/').pop() || post.title;
    return 'post-' + base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  function isoDate(text) {
    var t = Date.parse(text);
    if (isNaN(t)) return null;
    var d = new Date(t);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function buildEntry(post, first) {
    var li = el('li', 'bt-entry');
    li.id = slug(post);
    li.tabIndex = -1;
    var time = el('time', '', post.date);
    time.dateTime = post.iso;
    li.appendChild(time);

    var art = el('article', 'bt-card');
    var cover = el('a', 'bt-cover');
    cover.href = href(post.link);
    cover.tabIndex = -1;
    cover.setAttribute('aria-hidden', 'true');
    cover.hidden = true;
    findMedia(post.num, function (media) {
      if (!media) return;
      var m;
      if (media.kind === 'video') {
        m = document.createElement('video');
        m.autoplay = true; m.muted = true; m.loop = true; m.playsInline = true;
      } else {
        m = document.createElement('img');
        m.alt = '';
        if (!first) m.loading = 'lazy';
      }
      m.src = media.url;
      cover.appendChild(m);
      cover.hidden = false;
    });
    art.appendChild(cover);

    var copy = el('div', 'bt-copy');
    var h3 = el('h3');
    var a = el('a', '', post.title);
    a.href = href(post.link);
    h3.appendChild(a);
    copy.appendChild(h3);
    if (post.paragraphs[0]) copy.appendChild(el('p', '', post.paragraphs[0]));
    art.appendChild(copy);
    li.appendChild(art);
    tilt(art);
    return li;
  }

  // Cards lean slightly towards the mouse and a soft light follows it (desktop, no reduced motion).
  var fine = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  function tilt(card) {
    card.addEventListener('pointermove', function (e) {
      if (!fine.matches || e.pointerType !== 'mouse') return;
      var r = card.getBoundingClientRect();
      var x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      var y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      card.style.setProperty('--light-x', 100 * x + '%');
      card.style.setProperty('--light-y', 100 * y + '%');
      card.style.setProperty('--tilt-x', (0.5 - y) * 4 + 'deg');
      card.style.setProperty('--tilt-y', (x - 0.5) * 5 + 'deg');
    });
    card.addEventListener('pointerleave', function () {
      ['--light-x', '--light-y', '--tilt-x', '--tilt-y'].forEach(function (p) { card.style.removeProperty(p); });
    });
  }

  function loadPosts() {
    var list = document.getElementById('blog-list');
    if (!list) return;
    var toc = document.getElementById('bt-toc');
    var upcomingBox = document.getElementById('bt-planned');
    var upcoming = document.getElementById('bt-upcoming');
    var note = document.getElementById('blog-note');
    var found = [];

    (function tryNext(num) {
      fetch('/blog/post-' + num + '.txt', { cache: 'no-store' })
        .then(function (res) { if (!res.ok) throw new Error('missing'); return res.text(); })
        .then(function (raw) {
          var post = parsePost(raw);
          post.num = num;
          post.iso = isoDate(post.date);
          found.push(post);
          tryNext(num + 1);
        })
        .catch(render);
    })(1);

    function render() {
      list.innerHTML = '';
      toc.innerHTML = '';
      upcoming.innerHTML = '';
      var posts = found.slice().reverse();
      var published = posts.filter(function (p) { return p.iso; });
      var planned = posts.filter(function (p) { return !p.iso; });
      if (note) note.hidden = published.length > 0;

      published.forEach(function (post, i) {
        list.appendChild(buildEntry(post, i === 0));
        var li = el('li');
        var a = el('a', '', post.title);
        a.href = '#' + slug(post);
        a.addEventListener('click', function (e) {
          var target = document.getElementById(slug(post));
          if (!target) return;
          e.preventDefault();
          target.scrollIntoView({ behavior: fine.matches ? 'smooth' : 'auto', block: 'start' });
          target.focus({ preventScroll: true });
          history.replaceState(null, '', location.pathname + '#' + slug(post));
        });
        li.appendChild(a);
        toc.appendChild(li);
      });

      planned.forEach(function (post) {
        var li = el('li');
        var a = el('a', '', post.title);
        a.href = href(post.link);
        li.appendChild(a);
        li.appendChild(el('span', '', post.date));
        upcoming.appendChild(li);
      });
      upcomingBox.hidden = planned.length === 0;

      if (location.hash) {
        var t = document.getElementById(location.hash.slice(1));
        if (t) t.scrollIntoView();
      }
    }
  }

  // Banner: the looping video per topic and mode plays by itself (a still picture with reduced motion);
  // the Pause button switches to the still picture.
  // Safari and iPhone/iPad get HLS (the host sends no byte ranges, which Safari needs for MP4).
  function setupBanner() {
    var fig = document.querySelector('.bt-banner');
    if (!fig) return;
    var BASE = '/assets/images/blog-cover/';
    var NAMES = {
      flags: 'World flags shown one country card after another, with the flags of Iran and Portugal side by side',
      physics: 'Cards of famous physics equations, each shown with its name, year and meaning',
      dl: 'Cards of deep learning equations, each shown with its name and meaning',
    };
    var root = document.documentElement;
    var poster = fig.querySelector('.bt-poster');
    var video = fig.querySelector('.bt-video');
    var watch = fig.querySelector('.bt-watch');
    var buttons = [].slice.call(fig.querySelectorAll('[data-cover]'));
    var apple = /^Apple/.test(navigator.vendor || '');
    var useHls = apple && video.canPlayType('application/vnd.apple.mpegurl');
    var bar = fig.querySelector('.bt-banner-buttons');
    var topic = 'flags';
    // Set in /panel/blog (GET /api/settings/blog -> banner): the bar on or off, play by itself or wait for
    // Play, and which animations a visitor can get (a random one of them; with the bar on, the visitor's last
    // choice if it is still allowed). Cached in localStorage "blog-banner-live".
    var cfg = { bar: true, autoplay: true, topics: ['flags', 'physics', 'dl'] };
    try { cfg = JSON.parse(localStorage.getItem('blog-banner-live') || 'null') || cfg; } catch (e) {}

    var mode = function () { return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; };
    function still() {
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.hidden = true;
      poster.hidden = false;
      poster.src = BASE + topic + '-' + mode() + '.jpg';
      poster.alt = NAMES[topic];
      watch.setAttribute('aria-pressed', 'false');
    }
    function play() {
      var name = topic + '-' + mode();
      video.poster = BASE + name + '.jpg';
      video.src = useHls ? BASE + 'hls/' + name + '/index.m3u8' : BASE + name + '.mp4';
      video.setAttribute('aria-label', NAMES[topic]);
      poster.hidden = true;
      video.hidden = false;
      watch.setAttribute('aria-pressed', 'true');
      var p = video.play();
      if (p && p.catch) p.catch(still);
    }
    function mark() { buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cover === topic)); }); }

    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        topic = b.dataset.cover;
        try { localStorage.setItem('blog-cover', topic); } catch (e) {}
        mark();
        if (video.hidden) still(); else play();
      });
    });
    watch.addEventListener('click', function () { if (video.hidden) play(); else still(); });
    new MutationObserver(function () { if (video.hidden) still(); else play(); })
      .observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function apply(c, first) {
      if (!c || !Array.isArray(c.topics) || !c.topics.length) return;
      var changed = !first && JSON.stringify(c) === JSON.stringify(cfg) ? false : true;
      cfg = c;
      if (!changed) return;
      bar.hidden = !cfg.bar;
      buttons.forEach(function (b) { b.hidden = cfg.topics.indexOf(b.dataset.cover) < 0; });
      var saved = null;
      try { saved = localStorage.getItem('blog-cover'); } catch (e) {}
      topic = cfg.bar && cfg.topics.indexOf(saved) >= 0 ? saved : cfg.topics[Math.floor(Math.random() * cfg.topics.length)];
      if (!NAMES[topic]) topic = 'flags';
      mark();
      if (cfg.autoplay && !calm) play(); else still();
    }
    apply(cfg, true);
    window.blogBanner = { set: function (c) { apply(c, true); } };
    if (window.SiteLook && window.SiteLook.ready) {
      window.SiteLook.ready.then(function (d) {
        if (!d || !d.banner) return;
        try { localStorage.setItem('blog-banner-live', JSON.stringify(d.banner)); } catch (e) {}
        apply(d.banner, false);
      }, function () {});
    }
  }

  // MCP box: the full "Use this blog from your AI tools" box only in the Control Panel; visitors see a short
  // note that access can be requested by email.
  function setupMcpBox() {
    var panel = !!window.SITE_PANEL_PREVIEW;
    [].forEach.call(document.querySelectorAll('[data-mcp-panel]'), function (e) { e.hidden = !panel; });
    [].forEach.call(document.querySelectorAll('[data-mcp-public]'), function (e) { e.hidden = panel; });
  }

  // "Use this blog from your AI tools" box: copy the MCP endpoint.
  function setupMcpCopy() {
    var button = document.getElementById('blog-mcp-copy');
    var code = document.getElementById('blog-mcp-endpoint');
    if (!button || !code) return;
    button.addEventListener('click', function () {
      var done = function () {
        var label = button.textContent;
        button.textContent = '✓';
        setTimeout(function () { button.textContent = label; }, 1400);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code.textContent.trim()).then(done, function () {});
      } else {
        var range = document.createRange();
        range.selectNodeContents(code);
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        try { document.execCommand('copy'); done(); } catch (e) {}
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    loadPosts();
    setupBanner();
    setupMcpBox();
    setupMcpCopy();
  });
})();
