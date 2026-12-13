// Data page (public/data.html, panel only). Two tabs:
//   T-801 conversations: GET /api/data/t801 → { items: [Conversation] }
//   Blog community:      GET /api/data/blog → { accounts: [Account], comments: [Comment], reactions: [Reaction] }
//                        POST /api/data/blog { kind: 'account'|'comment', id, status } → { ok: true }
// Shapes (docs/prompts/data-page.md has the full contract):
//   Conversation { id, ts (ISO), ip, country, ua, lang, session, page, question, answer, mode, intent, model, found,
//                  reply_ms, sources: [{ title, path }], steps: [{ label, ms, detail }] }
//   Account  { id, name, email, joined (ISO), ip, comments, status: pending|approved|blocked }
//   Comment  { id, post, post_title, author, text, date (ISO), status: pending|approved|hidden }
//   Reaction { post, post_title, likes, dislikes, comments }
// Until those endpoints exist the page says "not connected". "Preview with sample data" fills it with made-up rows
// (documentation IP ranges, invented names) so the layout can be seen; actions then change only the page, nothing is saved.
(function () {
  var PAGE_SIZE = 25;
  var state = { sample: false, live: { t801: null, blog: null }, data: { t801: [], blog: { accounts: [], comments: [], reactions: [] } }, page: 0 };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'cls') n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c != null) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function td(label, kids, cls) { var c = el('td', { 'data-label': label }, kids); if (cls) c.className = cls; return c; }
  function fmtTime(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '—';
    return d.toLocaleString('en-GB', { timeZone: 'Europe/Lisbon', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  function fmtDay(iso) { var d = new Date(iso); return isNaN(d) ? '—' : d.toLocaleDateString('en-GB', { timeZone: 'Europe/Lisbon', day: '2-digit', month: 'short', year: 'numeric' }); }
  function lisbonDay(iso) { return new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' }); }
  function fmtMs(ms) { if (ms == null) return '—'; return ms >= 1000 ? (ms / 1000).toFixed(1) + ' s' : Math.round(ms) + ' ms'; }

  var MODES = {
    template: ['Template', 'plain'], grounded_rag: ['Search + answer', 'ok'], contextual: ['Follow-up', 'info'],
    direct_llm: ['Chat', 'info'], none: ['Nothing found', 'warn'], error: ['Error', 'bad']
  };
  function modeOf(c) { return c.mode === 'error' ? 'error' : (c.mode === 'grounded_rag' && !c.found ? 'none' : c.mode); }
  function chip(text, tone) { return el('span', { cls: 'dt-chip ' + (tone || 'plain'), text: text }); }
  var STATUS = {
    pending: ['Waiting', 'warn'], approved: ['Validated', 'ok'], blocked: ['Blocked', 'bad'], hidden: ['Hidden', 'bad']
  };
  function statusChip(s, kind) {
    var m = STATUS[s] || [s, 'plain'];
    return chip(kind === 'comment' && s === 'approved' ? 'Shown' : kind === 'comment' && s === 'pending' ? 'To review' : m[0], m[1]);
  }

  // ---------- loading ----------
  function source(name, cls, text) {
    var box = $('[data-source="' + name + '"]');
    box.className = 'dt-source ' + cls;
    $('.dt-source-text', box).textContent = text;
  }
  function load() {
    fetch('/api/data/t801', { credentials: 'same-origin', headers: { accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { state.live.t801 = d.items || []; source('t801', 'is-on', 'Connected · ' + state.live.t801.length + ' conversations loaded'); })
      .catch(function () { state.live.t801 = null; source('t801', 'is-off', 'Not connected yet: T-801 does not keep a log. See docs/prompts/data-page.md, prompt 1.'); })
      .then(useData);
    fetch('/api/data/blog', { credentials: 'same-origin', headers: { accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { state.live.blog = { accounts: d.accounts || [], comments: d.comments || [], reactions: d.reactions || [] }; source('blog', 'is-on', 'Connected'); })
      .catch(function () { state.live.blog = null; source('blog', 'is-off', 'Not connected yet: blog accounts, comments and likes are not built. See docs/prompts/data-page.md, prompt 2.'); })
      .then(useData);
  }
  function useData() {
    if (state.sample) {
      state.data = sample();
      source('t801', 'is-sample', 'Sample data · ' + state.data.t801.length + ' made-up conversations');
      source('blog', 'is-sample', 'Sample data · made-up accounts, comments and likes');
    } else {
      state.data = { t801: state.live.t801 || [], blog: state.live.blog || { accounts: [], comments: [], reactions: [] } };
    }
    $('#dt-banner').hidden = !state.sample;
    state.page = 0;
    renderT801();
    renderBlog();
  }

  // ---------- T-801 ----------
  function filtered() {
    var q = $('#f-text').value.trim().toLowerCase(), mode = $('#f-mode').value, ip = $('#f-ip').value.trim();
    var from = $('#f-from').value, to = $('#f-to').value;
    return state.data.t801.filter(function (c) {
      if (q && (c.question + ' ' + (c.answer || '')).toLowerCase().indexOf(q) === -1) return false;
      if (mode && modeOf(c) !== mode) return false;
      if (ip && String(c.ip || '').indexOf(ip) !== 0) return false;
      var day = lisbonDay(c.ts);
      if (from && day < from) return false;
      if (to && day > to) return false;
      return true;
    }).sort(function (a, b) { return a.ts < b.ts ? 1 : -1; });
  }
  function kpi(name, value, note) {
    $('[data-kpi="' + name + '"]').textContent = value;
    var n = $('[data-kpi-note="' + name + '"]');
    if (n && note != null) n.textContent = note;
  }
  function renderT801() {
    var all = state.data.t801, rows = filtered();
    var today = lisbonDay(new Date().toISOString());
    var ips = {}; all.forEach(function (c) { ips[c.ip] = 1; });
    var answered = all.filter(function (c) { return c.found || c.mode === 'template' || c.mode === 'direct_llm' || c.mode === 'contextual'; }).length;
    var times = all.map(function (c) { return c.reply_ms; }).filter(function (x) { return x != null; }).sort(function (a, b) { return a - b; });
    kpi('questions', all.length ? all.length : '0', rows.length !== all.length ? rows.length + ' match the filters' : '');
    kpi('today', all.filter(function (c) { return lisbonDay(c.ts) === today; }).length);
    kpi('visitors', Object.keys(ips).length);
    kpi('answered', all.length ? Math.round(answered / all.length * 100) + '%' : '—');
    kpi('median', times.length ? fmtMs(times[Math.floor(times.length / 2)]) : '—');
    $('[data-count="t801"]').textContent = all.length;

    var pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    state.page = Math.min(state.page, pages - 1);
    var body = $('#t801-table tbody');
    body.textContent = '';
    rows.slice(state.page * PAGE_SIZE, (state.page + 1) * PAGE_SIZE).forEach(function (c) {
      var m = MODES[modeOf(c)] || [c.mode, 'plain'];
      var tr = el('tr', { cls: 'is-click', tabindex: '0', 'aria-label': 'Open conversation' }, [
        td('Time', [fmtTime(c.ts)], 'time'),
        td('Visitor', [el('div', { cls: 'ip', text: c.ip || '—' }), el('div', { cls: 'muted', text: [c.country, c.lang && c.lang.toUpperCase()].filter(Boolean).join(' · ') })]),
        td('Question', [el('div', { cls: 'clip', text: c.question })]),
        td('Answer', [el('div', { cls: 'clip muted', text: c.answer || '—' })]),
        td('Path', [chip(m[0], m[1])]),
        td('Model', [el('span', { cls: 'muted', text: c.model || '—' })]),
        td('Reply', [fmtMs(c.reply_ms)], 'num')
      ]);
      tr.addEventListener('click', function () { openDetail(c); });
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') openDetail(c); });
      body.appendChild(tr);
    });
    var pager = $('#t801-pager');
    pager.textContent = '';
    if (pages > 1) {
      var prev = el('button', { type: 'button', cls: 'dt-btn', text: '← Newer' });
      var next = el('button', { type: 'button', cls: 'dt-btn', text: 'Older →' });
      prev.disabled = state.page === 0; next.disabled = state.page >= pages - 1;
      prev.onclick = function () { state.page--; renderT801(); };
      next.onclick = function () { state.page++; renderT801(); };
      pager.appendChild(prev); pager.appendChild(el('span', { text: 'Page ' + (state.page + 1) + ' of ' + pages })); pager.appendChild(next);
    }
  }
  function openDetail(c) {
    var body = $('#dt-detail-body');
    body.textContent = '';
    var m = MODES[modeOf(c)] || [c.mode, 'plain'];
    var dl = el('dl');
    [['Time', fmtTime(c.ts) + ' (Lisbon)'], ['IP', c.ip], ['Country', c.country], ['Language', c.lang], ['Session', c.session], ['Asked on', c.page],
     ['Intent', c.intent], ['Model', c.model], ['Reply time', fmtMs(c.reply_ms)], ['Browser', c.ua]].forEach(function (r) {
      if (r[1] == null || r[1] === '') return;
      dl.appendChild(el('dt', { text: r[0] })); dl.appendChild(el('dd', { text: String(r[1]) }));
    });
    dl.appendChild(el('dt', { text: 'Path' })); dl.appendChild(el('dd', {}, [chip(m[0], m[1])]));
    body.appendChild(dl);
    body.appendChild(el('h3', { text: 'Question' }));
    body.appendChild(el('div', { cls: 'dt-bubble q', text: c.question }));
    body.appendChild(el('h3', { text: 'Answer' }));
    body.appendChild(el('div', { cls: 'dt-bubble', text: c.answer || '(no answer)' }));
    if (c.sources && c.sources.length) {
      body.appendChild(el('h3', { text: 'Sources' }));
      var ul = el('ul', { cls: 'dt-sources' });
      c.sources.forEach(function (s) {
        var a = el('a', { href: /^(\/|https?:)/.test(s.path || '') ? s.path : '#', target: '_blank', rel: 'noopener', text: s.title });
        ul.appendChild(el('li', {}, [a]));
      });
      body.appendChild(ul);
    }
    if (c.steps && c.steps.length) {
      body.appendChild(el('h3', { text: 'Trajectory' }));
      var ol = el('ol', { cls: 'dt-steps' });
      c.steps.forEach(function (s) {
        ol.appendChild(el('li', {}, [el('strong', { text: s.label }), s.ms != null ? ' · ' + fmtMs(s.ms) : '', s.detail ? el('div', {}, [el('span', { text: s.detail })]) : null]));
      });
      body.appendChild(ol);
    }
    var d = $('#dt-detail');
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  function csv() {
    var rows = filtered();
    var head = ['time', 'ip', 'country', 'lang', 'session', 'question', 'answer', 'path', 'intent', 'model', 'reply_ms'];
    var esc = function (v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var text = [head.join(',')].concat(rows.map(function (c) {
      return [c.ts, c.ip, c.country, c.lang, c.session, c.question, c.answer, modeOf(c), c.intent, c.model, c.reply_ms].map(esc).join(',');
    })).join('\n');
    var a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv' })), download: 't801-conversations-' + lisbonDay(new Date().toISOString()) + '.csv' });
    document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------- blog ----------
  function setStatus(kind, item, status) {
    if (state.sample) { item.status = status; renderBlog(); return; }
    fetch('/api/data/blog', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: kind, id: item.id, status: status }) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); item.status = status; renderBlog(); })
      .catch(function (e) { alert('Could not save: ' + e.message); });
  }
  function actionBtn(text, tone, fn) { var b = el('button', { type: 'button', cls: 'dt-btn ' + (tone || ''), text: text }); b.addEventListener('click', fn); return b; }
  function renderBlog() {
    var b = state.data.blog;
    var pending = b.accounts.filter(function (a) { return a.status === 'pending'; }).length;
    var review = b.comments.filter(function (c) { return c.status === 'pending'; }).length;
    var likes = 0, dislikes = 0; b.reactions.forEach(function (r) { likes += r.likes; dislikes += r.dislikes; });
    kpi('accounts', b.accounts.length, b.accounts.length ? b.accounts.filter(function (a) { return a.status === 'approved'; }).length + ' validated' : '');
    kpi('pending', pending); kpi('review', review, b.comments.length ? 'of ' + b.comments.length + ' comments' : '');
    kpi('likes', likes); kpi('dislikes', dislikes);
    $$('#panel-blog .dt-tile.is-attn').forEach(function (t, i) { t.classList.toggle('has-items', (i === 0 ? pending : review) > 0); });
    $('[data-count="blog"]').textContent = pending + review;

    var aq = $('#a-text').value.trim().toLowerCase(), as = $('#a-status').value;
    var tb = $('#accounts-table tbody'); tb.textContent = '';
    b.accounts.filter(function (a) { return (!as || a.status === as) && (!aq || (a.name + ' ' + a.email).toLowerCase().indexOf(aq) !== -1); })
      .sort(function (x, y) { return (x.status === 'pending' ? 0 : 1) - (y.status === 'pending' ? 0 : 1) || (x.joined < y.joined ? 1 : -1); })
      .forEach(function (a) {
        var acts = el('div', { cls: 'actions' });
        if (a.status !== 'approved') acts.appendChild(actionBtn('✓ Validate', 'ok', function () { setStatus('account', a, 'approved'); }));
        if (a.status !== 'blocked') acts.appendChild(actionBtn('Block', 'bad', function () { setStatus('account', a, 'blocked'); }));
        tb.appendChild(el('tr', {}, [td('Name', [el('strong', { text: a.name })]), td('Email', [a.email]), td('Joined', [fmtDay(a.joined)], 'time'),
          td('IP', [el('span', { cls: 'ip', text: a.ip || '—' })]), td('Comments', [String(a.comments || 0)], 'num'), td('Status', [statusChip(a.status)]), td('Actions', [acts])]));
      });

    var cq = $('#c-text').value.trim().toLowerCase(), cs = $('#c-status').value;
    var cb = $('#comments-table tbody'); cb.textContent = '';
    b.comments.filter(function (c) { return (!cs || c.status === cs) && (!cq || (c.text + ' ' + c.author + ' ' + c.post_title).toLowerCase().indexOf(cq) !== -1); })
      .sort(function (x, y) { return (x.status === 'pending' ? 0 : 1) - (y.status === 'pending' ? 0 : 1) || (x.date < y.date ? 1 : -1); })
      .forEach(function (c) {
        var acts = el('div', { cls: 'actions' });
        if (c.status !== 'approved') acts.appendChild(actionBtn('✓ Show', 'ok', function () { setStatus('comment', c, 'approved'); }));
        if (c.status !== 'hidden') acts.appendChild(actionBtn('Hide', 'bad', function () { setStatus('comment', c, 'hidden'); }));
        cb.appendChild(el('tr', {}, [td('Post', [el('div', { cls: 'clip', text: c.post_title })]), td('Author', [c.author]), td('Comment', [el('div', { cls: 'clip', text: c.text })]),
          td('Date', [fmtTime(c.date)], 'time'), td('Status', [statusChip(c.status, 'comment')]), td('Actions', [acts])]));
      });

    var rb = $('#reactions-table tbody'); rb.textContent = '';
    b.reactions.slice().sort(function (x, y) { return (y.likes + y.dislikes) - (x.likes + x.dislikes); }).forEach(function (r) {
      var total = r.likes + r.dislikes, pct = total ? Math.round(r.likes / total * 100) : 0;
      var bar = el('div', { cls: 'dt-share-bar' });
      if (r.likes) { var up = el('i', { cls: 'up' }); up.style.flex = String(r.likes); bar.appendChild(up); }
      if (r.dislikes) { var dn = el('i', { cls: 'down' }); dn.style.flex = String(r.dislikes); bar.appendChild(dn); }
      rb.appendChild(el('tr', {}, [td('Post', [el('div', { cls: 'clip', text: r.post_title })]), td('Likes', [String(r.likes)], 'num'), td('Dislikes', [String(r.dislikes)], 'num'),
        td('Share', [el('div', { cls: 'dt-share' }, [bar, el('span', { text: total ? pct + '% 👍' : '—' })])]), td('Comments', [String(r.comments || 0)], 'num')]));
    });
  }

  // ---------- sample data (made up; documentation IP ranges 192.0.2.x / 198.51.100.x / 203.0.113.x) ----------
  function sample() {
    var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function pick(a) { return a[Math.floor(rnd() * a.length)]; }
    var visitors = [['192.0.2.14', 'Portugal', 'pt'], ['192.0.2.87', 'Portugal', 'en'], ['198.51.100.23', 'Netherlands', 'nl'], ['198.51.100.140', 'Germany', 'de'],
      ['203.0.113.5', 'France', 'fr'], ['203.0.113.77', 'United States', 'en'], ['192.0.2.200', 'Italy', 'it'], ['198.51.100.9', 'Spain', 'es'], ['203.0.113.250', 'United Kingdom', 'en']];
    var cv = { title: 'CV — Farhad Shadmand', path: '/cv.html#experience' }, blogQ = { title: 'GGUF, K-quants and I-quants explained', path: '/blog/quantization/' },
      wm = { title: 'Hiding messages in images with deep learning', path: '/blog/watermark/' }, proj = { title: 'My Projects — T-801', path: '/my-projects' };
    var Q = [
      ['Hi', 'template', 'GREETING', false, 'Hello! I\'m T-801, Farhad Shadmand\'s AI assistant. Ask me about his research, experience, projects or blog.', []],
      ['Where does Farhad work now?', 'grounded_rag', 'WEBSITE_QUERY', true, 'Since September 2026 Farhad has been an AI Researcher in Leiria, Portugal, building local edge AI agentic models.', [cv]],
      ['What is his PhD about?', 'grounded_rag', 'WEBSITE_QUERY', true, 'His PhD research was on deep-learning steganography and watermarking for printed and digital media.', [cv]],
      ['Explain K-quants', 'grounded_rag', 'WEBSITE_QUERY', true, 'K-quants store weights in blocks, each with its own scale, so a 4-bit model keeps more quality.', [blogQ]],
      ['How does the watermark demo work?', 'grounded_rag', 'WEBSITE_QUERY', true, 'The demo encodes a message as a QR code and hides it in the image with a trained encoder network.', [wm]],
      ['And before that?', 'contextual', 'FOLLOW_UP', true, 'Before that he was a post-doctoral researcher at VisTeam, ISR Coimbra.', [cv]],
      ['Tell me a joke', 'direct_llm', 'SMALL_TALK', false, 'Why did the neural network go to therapy? Too many unresolved layers.', []],
      ['What is T-801 built with?', 'grounded_rag', 'WEBSITE_QUERY', true, 'T-801 uses hybrid search (BM25 + embeddings, RRF) over the site and a small open model on a CPU Space.', [proj]],
      ['What is his favourite pizza?', 'grounded_rag', 'WEBSITE_QUERY', false, 'I could not find that on Farhad\'s website.', []],
      ['Is he open to new roles?', 'grounded_rag', 'WEBSITE_QUERY', true, 'The CV lists his contact details; you can reach him by email or LinkedIn.', [cv]],
      ['Qual é a experiência dele?', 'grounded_rag', 'WEBSITE_QUERY', true, 'É investigador em IA em Leiria desde setembro de 2026.', [cv]],
      ['who are you', 'template', 'AGENT_IDENTITY', false, 'I\'m T-801, an AI assistant that answers from Farhad\'s website.', []]
    ];
    var models = ['Qwen3 1.7B', 'Qwen3 1.7B', 'Qwen3 1.7B', 'BitNet 2B', 'Retrieval (fast)'];
    var now = Date.now(), t801 = [];
    for (var i = 0; i < 64; i++) {
      var v = pick(visitors), q = pick(Q), model = pick(models), err = rnd() < 0.04;
      var ms = q[1] === 'template' ? 40 + rnd() * 80 : model === 'Retrieval (fast)' ? 300 + rnd() * 400 : 9000 + rnd() * 50000;
      var steps = [{ label: 'Question received', detail: '"' + q[0] + '"' }, { label: 'Intent router · ' + (q[1] === 'template' ? 'rules' : 'semantic'), ms: 1 + rnd() * 20, detail: q[2] }];
      if (q[1] === 'grounded_rag') steps.push({ label: 'Keyword search · FTS5 / BM25', ms: 2 + rnd() * 3 }, { label: 'Semantic search · embeddings / sqlite-vec', ms: 8 + rnd() * 8 }, { label: 'Reciprocal Rank Fusion' }, { label: 'Relevance check', detail: q[3] ? 'kept 2 of 3' : 'kept 0 of 3' });
      if (q[3] && model !== 'Retrieval (fast)' || q[1] === 'direct_llm') steps.push({ label: 'Generate answer · ' + model, ms: ms * 0.9 });
      steps.push({ label: 'Reply' });
      t801.push({ id: 'c' + i, ts: new Date(now - Math.floor(rnd() * 13 * 86400000) - (i < 6 ? 0 : 3600000)).toISOString(), ip: v[0], country: v[1], lang: v[2],
        ua: pick(['Safari · iPhone', 'Chrome · macOS', 'Firefox · Windows', 'Chrome · Android']), session: 's-' + v[0].split('.').pop(), page: pick(['/ai-twin', '/cv (chat button)', '/blog (chat button)']),
        question: q[0], answer: err ? null : q[4], mode: err ? 'error' : q[1], intent: q[2], model: q[1] === 'template' ? '—' : model, found: q[3], reply_ms: err ? null : Math.round(ms),
        sources: q[5], steps: err ? steps.slice(0, 2).concat([{ label: 'Failed', detail: 'HTTP 502 from the backend' }]) : steps });
    }
    var names = [['Ana Ribeiro', 'ana.r@example.com'], ['Jonas de Vries', 'jonas@example.org'], ['Lena Fischer', 'lena.f@example.net'], ['Marco Bianchi', 'marco.b@example.com'],
      ['Sofia Costa', 'sofia.costa@example.org'], ['Tom Becker', 'tom@example.net'], ['spam-bot-42', 'win-prizes@example.com']];
    var accounts = names.map(function (n, i) {
      return { id: 'a' + i, name: n[0], email: n[1], joined: new Date(now - (i + 1) * 2.3 * 86400000).toISOString(), ip: pick(visitors)[0],
        comments: Math.floor(rnd() * 5), status: i === 6 ? 'pending' : i > 3 ? 'pending' : i === 3 ? 'blocked' : 'approved' };
    });
    var posts = [['quantization', 'GGUF, K-quants and I-quants Explained'], ['watermark', 'Deep learning notes on hiding messages in images'],
      ['large-language-models', 'Large Language Models — From Tokenization to Agentic RAG'], ['probability-theory', 'Probability Theory'], ['python-coding-interview', 'Python Coding Interview: Questions with Answers']];
    var texts = ['Great explanation of I-quants, the memory calculator helped a lot.', 'Could you add a section on AWQ vs GPTQ?', 'The QR demo is brilliant!',
      'Typo in section 3: "quantisation" vs "quantization".', 'Buy cheap followers at example.com!!!', 'Thanks, this finally made KL divergence click.', 'Is there a PDF version?'];
    var comments = texts.map(function (t, i) {
      var p = posts[i % posts.length];
      return { id: 'm' + i, post: p[0], post_title: p[1], author: i === 4 ? 'spam-bot-42' : names[i % 6][0], text: t, date: new Date(now - i * 0.9 * 86400000).toISOString(),
        status: i === 4 ? 'pending' : i < 2 ? 'pending' : i === 6 ? 'hidden' : 'approved' };
    });
    var reactions = posts.map(function (p, i) { return { post: p[0], post_title: p[1], likes: [48, 31, 22, 9, 15][i], dislikes: [3, 1, 6, 0, 2][i], comments: comments.filter(function (c) { return c.post === p[0]; }).length }; });
    return { t801: t801, blog: { accounts: accounts, comments: comments, reactions: reactions } };
  }

  // ---------- wiring ----------
  document.addEventListener('DOMContentLoaded', function () {
    var tabs = $$('.dt-tabs [role="tab"]');
    function show(tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
        $('#' + t.getAttribute('aria-controls')).hidden = !on;
      });
      try { localStorage.setItem('data-tab', tab.id); } catch (e) {}
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(t); });
      t.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); show(n);
      });
    });
    try { var saved = document.getElementById(localStorage.getItem('data-tab')); if (saved) show(saved); } catch (e) {}

    $$('.dt-subtabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.dt-subtabs button').forEach(function (x) { x.classList.toggle('is-on', x === b); });
        $$('[data-sub-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-sub-panel') !== b.getAttribute('data-sub'); });
      });
    });

    ['#f-text', '#f-ip'].forEach(function (s) { $(s).addEventListener('input', function () { state.page = 0; renderT801(); }); });
    ['#f-mode', '#f-from', '#f-to'].forEach(function (s) { $(s).addEventListener('change', function () { state.page = 0; renderT801(); }); });
    $('#f-clear').addEventListener('click', function () { ['#f-text', '#f-ip', '#f-mode', '#f-from', '#f-to'].forEach(function (s) { $(s).value = ''; }); state.page = 0; renderT801(); });
    $('#f-csv').addEventListener('click', csv);
    ['#a-text', '#c-text'].forEach(function (s) { $(s).addEventListener('input', renderBlog); });
    ['#a-status', '#c-status'].forEach(function (s) { $(s).addEventListener('change', renderBlog); });

    var d = $('#dt-detail');
    $('#dt-detail-close').addEventListener('click', function () { d.close(); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });

    var sampleBox = $('#dt-sample');
    sampleBox.addEventListener('change', function () { state.sample = sampleBox.checked; useData(); });

    renderT801(); renderBlog();
    load();
  });
})();
