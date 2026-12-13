// AI Twin demo questions, panel mode only (/panel/ai-twin, window.SITE_PANEL_PREVIEW): a row of buttons above the chat.
// Each one asks a preset question and answers it with a fake, offline backend reply, so the real chat and Trajectory
// code play every path of the T-801 agent without the Render / Hugging Face servers:
//   Hi (template, no search) · Blog + CV (grounded hybrid RAG, then the model writes) · Follow-up (contextual, no new
//   search) · Chat (direct LLM, no sources) · General (site check finds passages) · Nothing found (relevance gate) ·
//   Model down (passages shown instead) · Retrieval only (model "Retrieval (fast)" chosen) · Taught (an answer written on
//   the Data page, rag/taught.py: matched before the router, no search, no model) · ▶ All (one after another).
// ai-twin.js (post) and t801.js (postJSON) ask window.T801_DEMO first; the demo answers /turn and /reply, then switches
// itself off. The chat button loads this file in panel mode and calls T801Demo.mount() for its own chat window.
(function () {
  if (!window.SITE_PANEL_PREVIEW) return;

  var BLOG = { id: 984, title: 'GGUF, K-quants and I-quants explained', path: '/blog/quantization/',
    text: 'GGUF is the file format. K-quants and I-quants are families of quantization methods. K-quants (Q4_K_M, Q5_K_M…) quantize weights in blocks with per-block scales; I-quants (IQ2, IQ3…) use importance-weighted codebooks and keep more quality at very low bit widths.' };
  var BLOG2 = { id: 116, title: 'GGUF, K-quants and I-quants Explained', path: '/blog/quantization/',
    text: 'An illustrated guide to model compression for running LLMs locally — what quantization is, what the GGUF file format actually contains, and how K-quants and I-quants differ.' };
  var CV_NOW = { id: 6, title: 'CV — Farhad Shadmand', path: '/cv.html#experience',
    text: 'Sep 2026 — Present · Leiria, Portugal. AI Researcher developing local edge AI agentic models for Portuguese businesses. Researching new models and benchmarking RAG systems (HyDE, GraphRAG, hybrid dense–sparse pipelines).' };
  var CV_BEFORE = { id: 8, title: 'CV — Farhad Shadmand', path: '/cv.html#experience',
    text: 'Post-doctoral Researcher — VisTeam, Institute of Systems and Robotics – Coimbra (ISR), Jun 2026 — Sep 2026. Research on generative video models, video watermarking and diffusion-based generation.' };
  var CV_ABOUT = { id: 3, title: 'CV — Farhad Shadmand', path: '/cv.html#about',
    text: 'I have extensive experience in designing, training, optimizing, and evaluating AI models, with research in steganography and watermarking with deep learning, and facial biometrics (FACING project).' };

  function ctx(turns) {
    return { step: 'context', label: 'Conversation context', ms: null,
      detail: turns ? turns + ' earlier turn(s) · ' + (turns * 140) + ' / 1500 tokens of history' : 'new conversation' };
  }
  function router(method, intent, conf, stages, query) {
    return { step: 'router', label: 'Intent router · ' + method, ms: method === 'rules' ? 0.4 : 18.6,
      detail: intent + ' · confidence ' + conf.toFixed(2) + ' · language en' + (query ? ' · query: ' + query : ''),
      items: stages.map(function (s, i) { return { rank: i + 1, title: s }; }) };
  }
  function gate(text) { return { step: 'necessity', label: 'Retrieval necessity gate', ms: null, detail: text }; }
  function search(terms, kw, sem, fused, kept) {
    return [
      { step: 'keyword', label: 'Keyword search · FTS5 / BM25', ms: 2.3, detail: kw.length * 4 + ' hits in all pages · terms: ' + terms,
        items: kw.map(function (s, i) { return { title: s.title, rank: i + 1 }; }) },
      { step: 'semantic', label: 'Semantic search · embeddings / sqlite-vec', ms: 11.8, detail: sem.length * 6 + ' hits',
        items: sem.map(function (s, i) { return { title: s.title, rank: i + 1, cosine: 0.71 - i * 0.07 }; }) },
      { step: 'fusion', label: 'Reciprocal Rank Fusion', ms: null, detail: fused.length + ' candidates merged (k = 60)',
        items: fused.map(function (s, i) { return { title: s.title, rank: i + 1, rrf: 0.0328 - i * 0.0011, cosine: 0.71 - i * 0.07, kept: i < kept }; }) },
      { step: 'gate', label: 'Relevance check', ms: null,
        detail: 'kept ' + kept + ' of ' + fused.length + ' (cosine ≥ 0.3, or keyword match with cosine ≥ 0.15)' }
    ];
  }
  function route(intent, mode, method, collection, query) {
    return { intent: intent, confidence: 0.93, routing_method: method, response_mode: mode, collection: collection || null,
      language: 'en', rewritten_query: query || null,
      stages: [{ stage: 'rules', result: method === 'rules' ? intent : null }].concat(method === 'rules' ? [] : [{ stage: 'semantic', result: intent, similarity: 0.82, margin: 0.21, accepted: true }]) };
  }
  function llm(answer) { return { mode: 'llm', answer: answer, seconds: 4.2, timing: { llm_ms: 4200 } }; }

  var SCENARIOS = [
    { id: 'hi', label: '👋 Hi', q: 'Hi', turn: {
        trace: [ctx(0), router('rules', 'GREETING', 0.99, ['rules: GREETING']), gate('no retrieval → direct template response')],
        route: route('GREETING', 'template', 'rules'), mode: 'template', retrieved: false, results: [], needs_reply: false,
        answer: "Hello! I'm T-801, Farhad Shadmand's AI assistant. Ask me about his research, experience, projects or blog.",
        timing: { classification_ms: 0.4, total_ms: 3 } } },
    { id: 'taught', label: '📌 Taught', q: 'What is his favourite pizza?', turn: {
        trace: [ctx(0), { step: 'taught', label: 'Taught answer · Data page', ms: 9.4,
          detail: 'same meaning as “Favourite food of Farhad?” (similarity 0.95) → the answer saved on the Data page, no search and no language model' }],
        route: { intent: 'TAUGHT', confidence: 0.95, routing_method: 'taught', response_mode: 'template', collection: 'all', language: 'en', rewritten_query: null, stages: [] },
        mode: 'template', retrieved: false, results: [], needs_reply: false, found: true, taught: { id: 'demo', question: 'Favourite food of Farhad?', similarity: 0.95 },
        answer: 'That is not on the website, but Farhad says: a Margherita, every time. (Demo: a taught answer from the Data page.)',
        timing: { classification_ms: 9.4, total_ms: 11 } } },
    { id: 'blog', label: '📝 Blog', q: 'What does Farhad’s blog say about K-quants and I-quants?', turn: {
        trace: [ctx(1), router('semantic', 'WEBSITE_QUERY', 0.91, ['rules: —', 'semantic: WEBSITE_QUERY (cos 0.82, margin 0.21)'], 'K-quants I-quants quantization blog'),
                gate('retrieval needed → hybrid search · collection blog')]
          .concat(search('quants, quantization, gguf', [BLOG, BLOG2, CV_ABOUT], [BLOG, BLOG2, CV_ABOUT], [BLOG, BLOG2, CV_ABOUT], 2)),
        route: route('WEBSITE_QUERY', 'grounded_rag', 'semantic', 'blog', 'K-quants I-quants quantization blog'), mode: 'grounded_rag',
        retrieved: true, passages: 2, results: [BLOG, BLOG2], timing: { classification_ms: 18.6, retrieval_ms: 16.4, total_ms: 40 } },
      reply: llm('His quantization post explains that GGUF is the file format, while K-quants and I-quants are two families of quantization methods. K-quants store weights in blocks with their own scales; I-quants use importance-weighted codebooks and keep more quality at very low bit widths.') },
    { id: 'cv', label: '📄 CV', q: 'Where does Farhad work now?', turn: {
        trace: [ctx(2), router('semantic', 'WEBSITE_QUERY', 0.94, ['rules: —', 'semantic: WEBSITE_QUERY (cos 0.86, margin 0.30)'], 'Farhad current job experience'),
                gate('retrieval needed → hybrid search · collection profile')]
          .concat(search('work, now, current', [CV_NOW, CV_BEFORE, CV_ABOUT], [CV_NOW, CV_ABOUT, CV_BEFORE], [CV_NOW, CV_BEFORE, CV_ABOUT], 2)),
        route: route('WEBSITE_QUERY', 'grounded_rag', 'semantic', 'profile', 'Farhad current job experience'), mode: 'grounded_rag',
        retrieved: true, passages: 2, results: [CV_NOW, CV_BEFORE], timing: { classification_ms: 17.9, retrieval_ms: 14.1, total_ms: 36 } },
      reply: llm('Since September 2026 Farhad has been an AI Researcher in Leiria, Portugal, building local edge AI agentic models for Portuguese businesses and benchmarking RAG systems such as HyDE and GraphRAG.') },
    { id: 'follow', label: '↪ Follow-up', q: 'And before that?', turn: {
        trace: [ctx(3), router('rules', 'FOLLOW_UP', 0.88, ['rules: FOLLOW_UP (refers to turn 3)']),
                gate('follow-up → reuse the previous answer and its evidence, no new search')],
        route: route('FOLLOW_UP', 'contextual', 'rules', 'profile'), mode: 'contextual', retrieved: false, results: [CV_NOW, CV_BEFORE],
        timing: { classification_ms: 0.6, total_ms: 4 } },
      reply: llm('Before that, from June to September 2026, he was a Post-doctoral Researcher at VisTeam, ISR Coimbra, working on generative video models, video watermarking and diffusion-based generation.') },
    { id: 'chat', label: '💬 Chat', q: 'Tell me a joke', turn: {
        trace: [ctx(4), router('semantic', 'SMALL_TALK', 0.86, ['rules: —', 'semantic: SMALL_TALK (cos 0.77, margin 0.18)']),
                gate('small talk → direct LLM reply, no retrieval')],
        route: route('SMALL_TALK', 'direct_llm', 'semantic'), mode: 'direct_llm', retrieved: false, results: [],
        timing: { classification_ms: 19.2, total_ms: 22 } },
      reply: { mode: 'llm', answer: 'Why did the neural network go to therapy? It had too many unresolved layers. Now, ask me something about Farhad’s work!', seconds: 3.1, timing: { llm_ms: 3100 } } },
    { id: 'general', label: '🌐 General', q: 'What is RAG?', turn: {
        trace: [ctx(5), router('semantic', 'GENERAL_QUERY', 0.81, ['rules: —', 'semantic: GENERAL_QUERY (cos 0.74, margin 0.12)']),
                gate('general question → check the website first')]
          .concat(search('rag', [CV_NOW, CV_ABOUT, BLOG2], [CV_NOW, BLOG2, CV_ABOUT], [CV_NOW, BLOG2, CV_ABOUT], 1))
          .concat([{ step: 'probe', label: 'Site check', ms: null, detail: 'general question, but the website has relevant passages → grounded answer' }]),
        route: route('GENERAL_QUERY', 'grounded_rag', 'semantic', 'all'), mode: 'grounded_rag', retrieved: true, passages: 1, results: [CV_NOW],
        timing: { classification_ms: 20.1, retrieval_ms: 15.0, total_ms: 41 } },
      reply: llm('RAG (retrieval-augmented generation) first finds relevant passages, then lets a language model answer from them. On this site, Farhad benchmarks RAG systems such as HyDE, GraphRAG and hybrid dense–sparse pipelines in his current research.') },
    { id: 'none', label: '∅ Nothing found', q: 'What is Farhad’s favourite pizza?', turn: {
        trace: [ctx(6), router('semantic', 'WEBSITE_QUERY', 0.72, ['rules: —', 'semantic: WEBSITE_QUERY (cos 0.61, margin 0.09)']),
                gate('retrieval needed → hybrid search · all collections')]
          .concat(search('favourite, pizza', [], [CV_ABOUT, BLOG2, CV_NOW], [CV_ABOUT, BLOG2, CV_NOW], 0)),
        route: route('WEBSITE_QUERY', 'grounded_rag', 'semantic', 'all'), mode: 'grounded_rag', retrieved: true, passages: 0, results: [],
        timing: { classification_ms: 18.0, retrieval_ms: 13.2, total_ms: 33 } } },
    { id: 'down', label: '⚠ Model down', q: 'What did Farhad research at ISR Coimbra?', turn: {
        trace: [ctx(7), router('semantic', 'WEBSITE_QUERY', 0.92, ['rules: —', 'semantic: WEBSITE_QUERY (cos 0.84, margin 0.27)']),
                gate('retrieval needed → hybrid search · collection profile')]
          .concat(search('research, isr, coimbra', [CV_BEFORE, CV_NOW, CV_ABOUT], [CV_BEFORE, CV_ABOUT, CV_NOW], [CV_BEFORE, CV_NOW, CV_ABOUT], 1)),
        route: route('WEBSITE_QUERY', 'grounded_rag', 'semantic', 'profile'), mode: 'grounded_rag', retrieved: true, passages: 1, results: [CV_BEFORE],
        timing: { classification_ms: 18.3, retrieval_ms: 14.7, total_ms: 37 } },
      reply: { mode: 'retrieval', answer: null, timing: {} } },
    { id: 'fast', label: '⚡ Retrieval only', q: 'Which blog post explains GGUF?', fast: true, turn: {
        trace: [ctx(8), router('semantic', 'WEBSITE_QUERY', 0.9, ['rules: —', 'semantic: WEBSITE_QUERY (cos 0.80, margin 0.22)']),
                gate('retrieval needed → hybrid search · collection blog')]
          .concat(search('gguf, blog', [BLOG2, BLOG, CV_ABOUT], [BLOG2, BLOG, CV_ABOUT], [BLOG2, BLOG, CV_ABOUT], 2)),
        route: route('WEBSITE_QUERY', 'grounded_rag', 'semantic', 'blog'), mode: 'grounded_rag', retrieved: true, passages: 2, results: [BLOG2, BLOG],
        timing: { classification_ms: 17.5, retrieval_ms: 12.9, total_ms: 32 } } }
  ];

  // Real-life timing: routing + search on Render take 1.5–3 s; the language model on the free CPU Space writes for
  // 30–60 s (so the whole question takes 30 s to 1 minute); a failing model is given up after the same wait.
  function between(a, b) { return Math.round(a + Math.random() * (b - a)); }
  function delay(ms, value) { return new Promise(function (r) { setTimeout(function () { r(value); }, ms); }); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  // The fake backend for one question; switches itself off after its last answer.
  function arm(sc) {
    var safety = setTimeout(function () { if (window.T801_DEMO === demo) window.T801_DEMO = null; }, 120000);
    var demo = {
      answer: function (path, body) {
        if (path === '/turn') {
          var turn = copy(sc.turn);
          turn.turn_id = Date.now() % 100000;
          var writes = !sc.fast && body.model !== 'retrieval' && !!sc.reply;
          turn.needs_reply = writes && (turn.results.length > 0 || turn.mode === 'direct_llm');
          if (!writes && turn.mode === 'contextual') turn.answer = 'Here is what I found earlier (no language model):';
          if (!writes && turn.mode === 'direct_llm') { turn.answer = 'I can only answer questions about Farhad’s website right now.'; }
          if (!turn.needs_reply) done();
          return delay(turn.needs_reply ? between(1500, 3000) : between(1200, 2500), turn);
        }
        if (path === '/reply') {
          done();
          var rep = copy(sc.reply);
          if (rep.mode === 'llm' && sc.turn.mode !== 'direct_llm') rep.sources = copy(sc.turn.results).slice(0, Math.max(1, body.top_k || 1));
          if (rep.mode === 'llm') { rep.seconds = Math.round(between(28000, 57000) / 100) / 10; rep.timing = { llm_ms: rep.seconds * 1000 }; }
          return delay(rep.mode === 'llm' ? rep.seconds * 1000 : between(30000, 55000), rep);
        }
        return Promise.reject(new Error('demo: no ' + path));
      }
    };
    function done() { clearTimeout(safety); if (window.T801_DEMO === demo) window.T801_DEMO = null; }
    window.T801_DEMO = demo;
  }

  var cssDone = false;
  function addCss() {
    if (cssDone) return;
    cssDone = true;
    var css = document.createElement('style');
    css.textContent =
      '.twin-demo{display:flex;align-items:center;gap:6px;padding:6px 10px;overflow-x:auto;scrollbar-width:none;border-bottom:1px dashed color-mix(in srgb,currentColor 25%,transparent);flex:none}' +
      '.twin-demo::-webkit-scrollbar{display:none}' +
      '.twin-demo-tag{flex:none;font-size:.66rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;opacity:.6;margin-right:2px}' +
      '.twin-demo-btn{flex:none;font:inherit;font-size:.76rem;line-height:1;padding:6px 10px;border-radius:999px;cursor:pointer;color:inherit;' +
        'background:color-mix(in srgb,currentColor 8%,transparent);border:1px solid color-mix(in srgb,currentColor 22%,transparent);white-space:nowrap}' +
      '.twin-demo-btn:hover{background:color-mix(in srgb,currentColor 16%,transparent)}' +
      '.twin-demo-all{font-weight:700;border-color:#22c55e;color:#22c55e}' +
      '.twin-demo.is-busy .twin-demo-btn{opacity:.45;cursor:wait}' +
      '.t801 .twin-demo{padding:6px 12px;font-size:13px}.t801 .twin-demo-btn{font-size:12px;padding:5px 9px}';
    document.head.appendChild(css);
  }

  // The row of demo buttons for one chat: o = { form, input, send, log, modelSelect }; the row goes just above o.log.
  function mount(o) {
    if (!o || !o.form || !o.input || !o.log || o.log.parentNode.querySelector('.twin-demo')) return;
    addCss();
    var bar = document.createElement('div');
    bar.className = 'twin-demo';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Demo questions (panel only)');
    var tag = document.createElement('span');
    tag.className = 'twin-demo-tag';
    tag.textContent = 'Demo · offline';
    tag.title = 'Panel only: preset questions with fake answers, to see the chat and every Trajectory path without the servers.';
    bar.appendChild(tag);

    var running = false;
    function busy() { return running || (o.send && o.send.disabled); }
    function ask(sc) {
      return new Promise(function (resolve) {
        var prevModel = null;
        if (sc.fast && o.modelSelect) { prevModel = o.modelSelect.value; o.modelSelect.value = 'retrieval'; }
        arm(sc);
        o.input.value = sc.q;
        o.form.requestSubmit ? o.form.requestSubmit() : o.form.dispatchEvent(new Event('submit', { cancelable: true }));
        if (prevModel !== null) o.modelSelect.value = prevModel;   // only this question uses Retrieval (fast)
        var t = setInterval(function () {
          if (o.send && o.send.disabled) return;
          if (window.T801_DEMO) return;
          clearInterval(t); setTimeout(resolve, 400);
        }, 200);
      });
    }
    function lock(on) { running = on; bar.classList.toggle('is-busy', on); }

    SCENARIOS.forEach(function (sc) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'twin-demo-btn';
      b.textContent = sc.label;
      b.title = sc.q;
      b.addEventListener('click', function () {
        if (busy()) return;
        lock(true);
        ask(sc).then(function () { lock(false); });
      });
      bar.appendChild(b);
    });
    var all = document.createElement('button');
    all.type = 'button';
    all.className = 'twin-demo-btn twin-demo-all';
    all.textContent = '▶ All';
    all.title = 'Ask every demo question, one after another';
    all.addEventListener('click', function () {
      if (busy()) return;
      lock(true);
      SCENARIOS.reduce(function (p, sc) { return p.then(function () { return ask(sc).then(function () { return delay(1200); }); }); }, Promise.resolve())
        .then(function () { lock(false); });
    });
    bar.appendChild(all);
    o.log.parentNode.insertBefore(bar, o.log);
  }
  // The T-801 chat button (t801.js) loads this file in panel mode and calls T801Demo.mount() with its own chat.
  window.T801Demo = { mount: mount };

  // AI Twin page
  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('chat-form');
    if (!form) return;
    mount({ form: form, input: document.getElementById('chat-input'), send: form.querySelector('button[type="submit"]'),
            log: document.getElementById('chat-log'), modelSelect: document.getElementById('model-select') });
  });
})();
