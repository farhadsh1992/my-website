(function () {
  function parsePost(raw) {
    var lines = raw.replace(/\r\n/g, '\n').split('\n');
    var title = (lines[0] || '').trim();
    var date = (lines[1] || '').trim();
    var bodyLines = lines.slice(2);
    while (bodyLines.length && bodyLines[0].trim() === '') {
      bodyLines.shift();
    }
    var link = '';
    var linkMatch = bodyLines.length && bodyLines[0].match(/^\s*link:\s*(\S+)\s*$/i);
    if (linkMatch) {
      link = linkMatch[1];
      bodyLines.shift();
    }
    var text = bodyLines.join('\n').trim();
    var paragraphs = text
      .split(/\n\s*\n/)
      .map(function (p) { return p.replace(/\s*\n\s*/g, ' ').trim(); })
      .filter(Boolean);
    return { title: title, date: date, link: link, paragraphs: paragraphs };
  }

  var MEDIA_CANDIDATES = [
    { ext: 'jpg', kind: 'image' },
    { ext: 'jpeg', kind: 'image' },
    { ext: 'png', kind: 'image' },
    { ext: 'gif', kind: 'image' },
    { ext: 'webp', kind: 'image' },
    { ext: 'svg', kind: 'image' },
    { ext: 'mp4', kind: 'video' },
    { ext: 'webm', kind: 'video' },
  ];

  function findMedia(num, callback) {
    var i = 0;
    function tryNext() {
      if (i >= MEDIA_CANDIDATES.length) {
        callback(null);
        return;
      }
      var candidate = MEDIA_CANDIDATES[i];
      var url = 'blog/post-' + num + '.' + candidate.ext;
      fetch(url, { method: 'HEAD', cache: 'no-store' })
        .then(function (res) {
          if (res.ok) {
            callback({ url: url, kind: candidate.kind });
          } else {
            i++;
            tryNext();
          }
        })
        .catch(function () {
          i++;
          tryNext();
        });
    }
    tryNext();
  }

  function buildTile(post) {
    var li = document.createElement('li');
    li.className = 'blog-post';

    var a = document.createElement('a');
    a.className = 'blog-tile';
    a.href = post.link || '#';
    if (!post.link) {
      a.addEventListener('click', function (e) { e.preventDefault(); });
    }

    var imgWrap = document.createElement('div');
    imgWrap.className = 'blog-tile-img';
    imgWrap.style.display = 'none';
    findMedia(post.num, function (media) {
      if (!media) return;
      var el;
      if (media.kind === 'video') {
        el = document.createElement('video');
        el.autoplay = true;
        el.muted = true;
        el.loop = true;
        el.playsInline = true;
        el.src = media.url;
      } else {
        el = document.createElement('img');
        el.src = media.url;
        el.alt = '';
      }
      imgWrap.appendChild(el);
      imgWrap.style.display = '';
    });

    var body = document.createElement('div');
    body.className = 'blog-tile-body';

    if (post.date) {
      var dateEl = document.createElement('span');
      dateEl.className = 'blog-post-date';
      dateEl.textContent = post.date;
      body.appendChild(dateEl);
    }

    var h2 = document.createElement('h2');
    h2.textContent = post.title;
    body.appendChild(h2);

    post.paragraphs.forEach(function (para) {
      var p = document.createElement('p');
      p.textContent = para;
      body.appendChild(p);
    });

    a.appendChild(imgWrap);
    a.appendChild(body);
    li.appendChild(a);
    return li;
  }

  function loadPosts() {
    var list = document.getElementById('blog-list');
    if (!list) return;
    var note = document.getElementById('blog-note');
    var found = [];

    function tryNext(num) {
      fetch('blog/post-' + num + '.txt', { cache: 'no-store' })
        .then(function (res) {
          if (!res.ok) throw new Error('missing');
          return res.text();
        })
        .then(function (raw) {
          var post = parsePost(raw);
          post.num = num;
          found.push(post);
          tryNext(num + 1);
        })
        .catch(function () {
          render();
        });
    }

    function render() {
      list.innerHTML = '';
      if (found.length === 0) {
        if (note) note.style.display = '';
        return;
      }
      if (note) note.style.display = 'none';
      found
        .slice()
        .reverse()
        .forEach(function (post) {
          list.appendChild(buildTile(post));
        });
    }

    tryNext(1);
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

  document.addEventListener('DOMContentLoaded', loadPosts);
  document.addEventListener('DOMContentLoaded', setupMcpCopy);
})();
