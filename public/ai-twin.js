/* AI Twin page: T-801 chat on top of the site's Intent-Aware Adaptive Hybrid RAG.
   Each message goes to the backend's POST /turn (farhad_digital_twin/rag/agent.py): an intent
   router decides whether the website must be searched (greetings, identity and capability
   questions are answered directly), follow-ups use this tab's conversation, and website questions
   run the hybrid search (keyword + semantic, RRF, evidence gate). POST /reply then has the chosen
   small LLM (Qwen3 1.7B or BitNet 2B, on a free Hugging Face CPU Space) write the answer. The model and top_k chosen here are saved in localStorage
   ("t801-model", "t801-top-k", "t801-temperature") and also used by the T801 button on every other page. */
(function () {
  var LANGS = ['en', 'pt', 'nl', 'de', 'fr', 'it', 'es'];
  var MODELS = ['qwen3-1.7b', 'bitnet-2b', 'retrieval'];   // 'retrieval' = passages only, no LLM
  var MODEL_KEY = 't801-model';
  var TOPK_KEY = 't801-top-k';
  var TEMP_KEY = 't801-temperature';

  var API_BASE = /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)
    ? 'http://127.0.0.1:8799'
    : 'https://my-website-1pap.onrender.com';

  var TEXT = {
    greeting: {
      en: "Hi, I'm T-801. I answer from what Farhad's website says: his CV, projects and blog. Ask me anything about them!",
      pt: 'Olá, sou o T-801. Respondo com o que está no site do Farhad: o CV, os projetos e o blog. Pergunte-me o que quiser sobre eles!',
      nl: 'Hoi, ik ben T-801. Ik antwoord op basis van Farhads website: zijn cv, projecten en blog. Vraag me er alles over!',
      de: 'Hallo, ich bin T-801. Ich antworte mit dem, was auf Farhads Website steht: Lebenslauf, Projekte und Blog. Frag mich alles dazu!',
      fr: 'Bonjour, je suis T-801. Je réponds à partir du site de Farhad : son CV, ses projets et son blog. Posez-moi vos questions !',
      it: 'Ciao, sono T-801. Rispondo con ciò che dice il sito di Farhad: CV, progetti e blog. Chiedimi quello che vuoi!',
      es: 'Hola, soy T-801. Respondo con lo que dice el sitio de Farhad: su CV, sus proyectos y su blog. ¡Pregúntame lo que quieras!'
    },
    // phones (≤640px): a one-line greeting
    greetingShort: {
      en: "Hi, ask me about Farhad's website.",
      pt: 'Olá, pergunte-me sobre o site do Farhad.',
      nl: 'Hoi, vraag me naar de website van Farhad.',
      de: 'Hallo, frag mich zu Farhads Website.',
      fr: 'Bonjour, posez-moi vos questions sur le site de Farhad.',
      it: 'Ciao, chiedimi del sito di Farhad.',
      es: 'Hola, pregúntame sobre el sitio de Farhad.'
    },
    thinking: { en: 'Searching the website…', pt: 'A pesquisar no site…', nl: 'De website doorzoeken…', de: 'Durchsuche die Website…', fr: 'Recherche dans le site…', it: 'Cerco nel sito…', es: 'Buscando en el sitio…' },
    writing: {
      en: 'Writing the answer… this can take up to two minutes.', pt: 'A escrever a resposta… pode demorar até dois minutos.',
      nl: 'Antwoord wordt geschreven… dit kan tot twee minuten duren.', de: 'Die Antwort wird geschrieben… das kann bis zu zwei Minuten dauern.',
      fr: "Rédaction de la réponse… cela peut prendre jusqu'à deux minutes.", it: 'Sto scrivendo la risposta… può richiedere fino a due minuti.',
      es: 'Escribiendo la respuesta… puede tardar hasta dos minutos.'
    },
    none: {
      en: "Sorry, I couldn't find anything about that on this website. Try asking about Farhad's experience, skills, projects or one of his blog topics.",
      pt: 'Desculpe, não encontrei nada sobre isso neste site. Experimente perguntar sobre a experiência, as competências, os projetos ou um tema do blog do Farhad.',
      nl: 'Sorry, daar heb ik niets over gevonden op deze website. Vraag eens naar Farhads ervaring, vaardigheden, projecten of een van zijn blogonderwerpen.',
      de: 'Leider habe ich dazu auf dieser Website nichts gefunden. Frag nach Farhads Erfahrung, Fähigkeiten, Projekten oder einem seiner Blogthemen.',
      fr: "Désolé, je n'ai rien trouvé à ce sujet sur ce site. Essayez une question sur l'expérience, les compétences, les projets ou un sujet du blog de Farhad.",
      it: "Mi dispiace, non ho trovato nulla al riguardo su questo sito. Prova a chiedere dell'esperienza, delle competenze, dei progetti o di un tema del blog di Farhad.",
      es: 'Lo siento, no encontré nada sobre eso en este sitio. Prueba a preguntar por la experiencia, las habilidades, los proyectos o algún tema del blog de Farhad.'
    },
    retrievalOnly: { en: 'Retrieval only, no language model. The most relevant passages from the website:', pt: 'Só recuperação, sem modelo de linguagem. Os excertos mais relevantes do site:', nl: 'Alleen retrieval, zonder taalmodel. De meest relevante passages van de website:', de: 'Nur Retrieval, ohne Sprachmodell. Die passendsten Textstellen der Website:', fr: 'Récupération seule, sans modèle de langage. Les passages les plus pertinents du site :', it: 'Solo recupero, senza modello linguistico. I passaggi più pertinenti del sito:', es: 'Solo recuperación, sin modelo de lenguaje. Los pasajes más relevantes del sitio:' },
    noModel: {
      en: "The language model isn't available right now, so here are the most relevant passages from the website:",
      pt: 'O modelo de linguagem não está disponível neste momento; eis os excertos mais relevantes do site:',
      nl: 'Het taalmodel is nu niet beschikbaar; dit zijn de meest relevante passages van de website:',
      de: 'Das Sprachmodell ist gerade nicht verfügbar, hier sind die passendsten Textstellen der Website:',
      fr: "Le modèle de langage n'est pas disponible pour l'instant ; voici les passages les plus pertinents du site :",
      it: 'Il modello linguistico non è disponibile al momento; ecco i passaggi più pertinenti del sito:',
      es: 'El modelo de lenguaje no está disponible ahora; estos son los pasajes más relevantes del sitio:'
    },
    error: {
      en: "Sorry, I can't reach the server right now. Please try again in a moment.",
      pt: 'Desculpe, não consigo contactar o servidor agora. Tente novamente daqui a pouco.',
      nl: 'Sorry, de server is nu niet bereikbaar. Probeer het zo opnieuw.',
      de: 'Der Server ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.',
      fr: "Désolé, le serveur est injoignable pour l'instant. Réessayez dans un moment.",
      it: 'Mi dispiace, al momento non riesco a raggiungere il server. Riprova tra poco.',
      es: 'Lo siento, ahora no puedo contactar con el servidor. Inténtalo de nuevo en un momento.'
    },
    sources: { en: 'Sources', pt: 'Fontes', nl: 'Bronnen', de: 'Quellen', fr: 'Sources', it: 'Fonti', es: 'Fuentes' },
    // Status lines that follow the path the intent router actually took.
    understanding: { en: 'Understanding your message…', pt: 'A compreender a sua mensagem…', nl: 'Je bericht begrijpen…', de: 'Deine Nachricht wird verstanden…', fr: 'Compréhension de votre message…', it: 'Sto capendo il tuo messaggio…', es: 'Entendiendo tu mensaje…' },
    searchingSite: { en: 'Searching website content…', pt: 'A pesquisar o conteúdo do site…', nl: 'Website-inhoud doorzoeken…', de: 'Website-Inhalte werden durchsucht…', fr: 'Recherche dans le contenu du site…', it: 'Cerco nei contenuti del sito…', es: 'Buscando en el contenido del sitio…' },
    ranking: { en: 'Ranking relevant information…', pt: 'A ordenar a informação relevante…', nl: 'Relevante informatie rangschikken…', de: 'Relevante Informationen werden sortiert…', fr: 'Classement des informations pertinentes…', it: 'Ordino le informazioni pertinenti…', es: 'Ordenando la información relevante…' },
    generating: { en: 'Generating grounded answer… this can take up to two minutes.', pt: 'A gerar uma resposta fundamentada… pode demorar até dois minutos.', nl: 'Onderbouwd antwoord genereren… dit kan tot twee minuten duren.', de: 'Fundierte Antwort wird erstellt… das kann bis zu zwei Minuten dauern.', fr: "Génération d'une réponse sourcée… cela peut prendre jusqu'à deux minutes.", it: 'Genero una risposta basata sulle fonti… può richiedere fino a due minuti.', es: 'Generando una respuesta fundamentada… puede tardar hasta dos minutos.' },
    contextStatus: { en: 'Understanding conversation context…', pt: 'A compreender o contexto da conversa…', nl: 'Context van het gesprek begrijpen…', de: 'Gesprächskontext wird verstanden…', fr: 'Compréhension du contexte de la conversation…', it: 'Capisco il contesto della conversazione…', es: 'Entendiendo el contexto de la conversación…' },
    preparing: { en: 'Preparing response…', pt: 'A preparar a resposta…', nl: 'Antwoord voorbereiden…', de: 'Antwort wird vorbereitet…', fr: 'Préparation de la réponse…', it: 'Preparo la risposta…', es: 'Preparando la respuesta…' }
  };

  // One conversation per browser tab (shared key with the T801 widget): the backend keeps a few
  // recent turns under this random id so follow-up questions can be understood. Never shared.
  function sessionId() {
    var id = null;
    try { id = sessionStorage.getItem('t801-session'); } catch (e) {}
    if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
      id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
        : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
      try { sessionStorage.setItem('t801-session', id); } catch (e) {}
    }
    return id;
  }

  // Router debug panel: hidden from visitors; shown in the panel (/panel/ai-twin), with ?t801debug=1
  // or localStorage "t801-debug" = "1".
  function debugOn() {
    if (window.SITE_PANEL_PREVIEW || /[?&]t801debug=1\b/.test(location.search)) return true;
    try { return localStorage.getItem('t801-debug') === '1'; } catch (e) { return false; }
  }

  function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

  function storedLang() {
    var stored = localStorage.getItem('lang');
    return LANGS.indexOf(stored) !== -1 ? stored : 'en';
  }
  function t(key) { return TEXT[key][storedLang()] || TEXT[key].en; }

  function topK() {
    var n = parseInt(localStorage.getItem(TOPK_KEY), 10);
    return n >= 1 && n <= 10 ? n : 1;
  }

  // Sampling temperature for the written answer (0-1.5, default 0.2).
  function temperature() {
    var v = parseFloat(localStorage.getItem(TEMP_KEY));
    return v >= 0 && v <= 1.5 ? Math.round(v * 10) / 10 : 0.2;
  }


  // Typing effect for the greeting and the final answers: letter by letter like a person, quicker for long texts,
  // short pauses after spaces and punctuation; instant with "reduce motion". t801.css styles .t8-typing (caret).
  var reduceMotion = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function typeInto(node, text, done, scroller) {
    text = String(text == null ? '' : text);
    if (reduceMotion.matches || !text) { node.t8Tok = (node.t8Tok || 0) + 1; node.classList.remove('t8-typing'); node.textContent = text; if (done) done(); return; }
    var tok = node.t8Tok = (node.t8Tok || 0) + 1, written = '';
    node.textContent = '';
    node.classList.add('t8-typing');
    var i = 0, per = Math.max(5, Math.min(30, 2600 / text.length)), step = per < 10 ? 3 : per < 16 ? 2 : 1;
    (function tick() {
      var follow = scroller && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 40;
      if (node.t8Tok !== tok) return;                                  // newer text typed into this node
      if (node.textContent !== written) { node.classList.remove('t8-typing'); return; }   // replaced by other content
      i = Math.min(text.length, i + step);
      node.textContent = written = text.slice(0, i);
      if (follow) scroller.scrollTop = scroller.scrollHeight;
      if (i >= text.length) { node.classList.remove('t8-typing'); if (done) done(); return; }
      var ch = text.charAt(i - 1);
      var pause = /[.!?]/.test(ch) ? per * 7 : /[,;:]/.test(ch) ? per * 4 : ch === ' ' ? per * 1.4 : per;
      setTimeout(tick, pause * (0.7 + Math.random() * 0.6));
    })();
  }

  function addMessage(log, text, who) {
    var wrap = document.createElement('div');
    wrap.className = 'chat-message chat-message--' + who;
    if (who === 'assistant') {
      var avatar = document.createElement('img');
      avatar.src = 'assets/images/AI_agent.png';
      avatar.alt = '';
      avatar.className = 'chat-avatar';
      wrap.appendChild(avatar);
    }
    var bubble = document.createElement('div');
    bubble.className = 'chat-bubble';
    bubble.textContent = text;
    wrap.appendChild(bubble);
    log.appendChild(wrap);
    log.scrollTop = log.scrollHeight;
    return bubble;
  }

  // Step 1 of every model answer: the best passage, shown at once (retrieval, top-k = 1).
  function fillTop1(bubble, src) {
    bubble.textContent = '';
    var label = document.createElement('div');
    label.className = 'twin-sources-label';
    label.textContent = 'Retrieval · top-k=1';
    bubble.appendChild(label);
    var item = document.createElement('div');
    item.className = 'twin-source';
    var link = document.createElement('a');
    link.href = src.path || src.url;
    link.textContent = src.title + ' →';
    item.appendChild(link);
    var excerpt = document.createElement('p');
    var text = src.text || '';
    excerpt.textContent = text.length > 420 ? text.slice(0, 420) + '…' : text;
    item.appendChild(excerpt);
    bubble.appendChild(item);
  }

  // Answer text, then the source pages (with a short excerpt when no written answer came back).
  function fillAnswer(bubble, data, modelLabel) {
    bubble.textContent = '';
    var written = data.mode === 'llm' && data.answer;
    var main = document.createElement('div');
    bubble.appendChild(main);

    var list = document.createElement('div');
    list.className = 'twin-sources';
    var label = document.createElement('div');
    label.className = 'twin-sources-label';
    label.textContent = t('sources') + (written ? ' · ' + modelLabel + (data.seconds ? ' · ' + data.seconds + ' s' : '') : '');
    list.appendChild(label);
    (data.sources || []).forEach(function (src) {
      var item = document.createElement('div');
      item.className = 'twin-source';
      var link = document.createElement('a');
      link.href = src.path || src.url;
      // Same page twice (e.g. the CV): add the section name from the link's #anchor.
      var anchor = (src.path || '').split('#')[1];
      var section = anchor && !/^s?\d+$/.test(anchor)
        ? ' · ' + decodeURIComponent(anchor).replace(/-/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); })
        : '';
      link.textContent = src.title + section + ' →';
      item.appendChild(link);
      if (!written) {
        var excerpt = document.createElement('p');
        var text = src.text || '';
        excerpt.textContent = text.length > 420 ? text.slice(0, 420) + '…' : text;
        item.appendChild(excerpt);
      }
      list.appendChild(item);
    });
    bubble.appendChild(list);
    // the answer types out, then its sources fade in
    list.classList.add('t8-later');
    var logEl = bubble.closest('.chat-log');
    typeInto(main, written ? data.answer : t(data.mode === 'retrieval-only' ? 'retrievalOnly' : 'noModel'),
             function () { list.classList.add('t8-shown'); }, logEl);
  }

  function post(path, body, signal) {
    // Panel-only demo questions (twin-demo.js) answer with preset, offline replies.
    if (window.T801_DEMO && window.T801_DEMO.answer) return window.T801_DEMO.answer(path, body);
    return fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: signal
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      if (data.error) throw new Error(data.error);
      return data;
    });
  }

  // ---- Live trajectory panel (right side): each step of retrieval and generation ----
  // The question being answered: its record for the Data page log (window.T801Log, defined in t801.js).
  var curRec = null, curRing = null;   // curRing: the thinking light round T-801's pictures (window.T801Ring, t801.js)
  var trace = (function () {
    var list, badgeEl;
    function els() {
      list = list || document.getElementById('twin-trace-steps');
      badgeEl = badgeEl || document.getElementById('twin-trace-badge');
      return !!list;
    }
    function fmtMs(ms) {
      if (ms == null) return '';
      return ms >= 1000 ? (ms / 1000).toFixed(1) + ' s' : (ms < 10 ? ms.toFixed(1) : Math.round(ms)) + ' ms';
    }
    // Short tags for the folded phone line (twin-styles/trace-mobile.css): a dot per step with this under it.
    var SHORT = [[/^Question received/, '? get'], [/^Conversation context/, 'context'], [/^Intent router/, 'intent'],
      [/^Retrieval necessity/, 'gate'], [/^Site check/, 'site'], [/^Embed question/, 'embed'], [/^Route/, 'route'],
      [/^Keyword search/, 'BM25'], [/^Semantic search/, 'vector'], [/^Reciprocal Rank/, 'RRF'], [/^Relevance check/, 'check'],
      [/^Retrieval finished/, 'found'], [/^Taught answer/, 'taught'], [/^Earlier evidence/, 'reuse'], [/^Nothing relevant/, 'none'],
      [/^Retrieval answer/, 'top-1'], [/^(Generate answer|Direct reply|Contextual reply)/, 'write'], [/^Reply/, 'reply']];
    function shortOf(label) {
      for (var i = 0; i < SHORT.length; i++) if (SHORT[i][0].test(label || '')) return SHORT[i][1];
      return String(label || '').split(/[\s·]/)[0].toLowerCase().slice(0, 8);
    }
    function make(step, state) {
      var idx = curRec ? curRec.step(step.label, step.detail, step.ms, step.items, state) : -1;
      if (curRing) curRing.phase(step.label);
      var li = document.createElement('li');
      li.className = 'twin-step' + (state ? ' is-' + state : '');
      var dot = document.createElement('span');
      dot.className = 'twin-step-dot';
      var top = document.createElement('div');
      top.className = 'twin-step-top';
      var label = document.createElement('span');
      label.textContent = step.label;
      var ms = document.createElement('span');
      ms.className = 'twin-step-ms';
      ms.textContent = fmtMs(step.ms);
      top.appendChild(label);
      top.appendChild(ms);
      var short = document.createElement('span');
      short.className = 'twin-step-short';
      short.setAttribute('aria-hidden', 'true');
      short.textContent = shortOf(step.label);
      li.appendChild(dot);
      li.appendChild(short);
      li.appendChild(top);
      var detail = document.createElement('div');
      detail.className = 'twin-step-detail';
      detail.textContent = step.detail || '';
      li.appendChild(detail);
      if (step.items && step.items.length) {
        var ul = document.createElement('ul');
        ul.className = 'twin-step-items';
        step.items.forEach(function (it) {
          var row = document.createElement('li');
          if (it.kept) row.className = 'kept';
          var n = document.createElement('span'); n.className = 'n'; n.textContent = it.rank;
          var tt = document.createElement('span'); tt.className = 't'; tt.textContent = it.title; tt.title = it.title;
          var sc = document.createElement('span'); sc.className = 's';
          sc.textContent = it.rrf != null ? 'rrf ' + it.rrf.toFixed(4) + (it.cosine != null ? ' · cos ' + it.cosine.toFixed(2) : '')
            : it.cosine != null ? 'cos ' + it.cosine.toFixed(2) : '';
          row.appendChild(n); row.appendChild(tt); row.appendChild(sc);
          ul.appendChild(row);
        });
        li.appendChild(ul);
      }
      list.appendChild(li);
      list.scrollTop = list.scrollHeight;
      return { li: li, ms: ms, detail: detail, idx: idx, rec: curRec };
    }
    return {
      reset: function (question, k, modelLabel) {
        if (!els()) return;
        list.textContent = '';
        this.badge('ROUTING', '');
        make({ label: 'Question received', detail: '“' + question + '” · top_k ' + k + ' · ' + modelLabel + ' · temperature ' + temperature() });
      },
      badge: function (text, cls) {
        if (!els() || !badgeEl) return;
        badgeEl.textContent = text;
        badgeEl.className = 'twin-trace-badge' + (cls ? ' ' + cls : '');
      },
      add: function (step, state) { if (els()) make(step, state); else if (curRec) curRec.step(step.label, step.detail, step.ms, step.items, state); },
      // Show the backend's retrieval steps one after another, so the process can be followed.
      play: function (steps, totalMs, finalLabel, finalDetail) {
        if (!els()) return Promise.resolve();
        var i = 0;
        return new Promise(function (resolve) {
          (function next() {
            if (i >= steps.length) {
              if (finalLabel !== null) {
                make({ label: finalLabel || 'Retrieval finished', ms: totalMs,
                       detail: finalDetail || 'Total time for search and ranking on the server.' });
              }
              resolve();
              return;
            }
            make(steps[i++]);
            setTimeout(next, 260);
          })();
        });
      },
      // A step that is still running: dot pulses and the timer counts up until finish().
      running: function (step) {
        if (!els()) return { finish: function () {} };
        var node = make(step, 'running');
        var start = Date.now();
        var timer = setInterval(function () { node.ms.textContent = fmtMs(Date.now() - start); }, 100);
        return {
          finish: function (detail, state, seconds) {
            clearInterval(timer);
            if (node.rec) node.rec.update(node.idx, detail, state, seconds != null ? seconds * 1000 : Date.now() - start);
            node.li.className = 'twin-step' + (state ? ' is-' + state : '');
            node.ms.textContent = seconds != null ? seconds + ' s (model)' : fmtMs(Date.now() - start);
            if (detail) node.detail.textContent = detail;
          }
        };
      }
    };
  })();

  var MOBILE_BREAKPOINT = '(max-width: 640px)';

  function updatePlaceholder(input, lang) {
    var isMobile = window.matchMedia && window.matchMedia(MOBILE_BREAKPOINT).matches;
    var placeholder = isMobile
      ? input.getAttribute('data-' + lang + '-placeholder-mobile') || input.getAttribute('data-en-placeholder-mobile')
      : null;
    placeholder = placeholder || input.getAttribute('data-' + lang + '-placeholder') || input.getAttribute('data-en-placeholder');
    if (placeholder) input.placeholder = placeholder;
  }

  document.addEventListener('DOMContentLoaded', function () {
    var log = document.getElementById('chat-log');
    var form = document.getElementById('chat-form');
    var input = document.getElementById('chat-input');
    var modelSelect = document.getElementById('model-select');
    var sendBtn = form && form.querySelector('button[type="submit"]');
    // Writing a question (window.T801Compose, t801.js): the "Ask me" text shows as a box at the end of the chat; on
    // phones /panel/ai-twin chooses the Ask bar, a message box in the chat, or the Ask box inside the chat (KV compose:ai-twin).
    var compose = window.T801Compose && log && form && input ? window.T801Compose({ form: form, input: input, send: sendBtn, log: log,
      scope: log.closest('.chat-widget') || log.parentNode,
      row: function (text) { var b = addMessage(log, text, 'user'); return { row: b.parentNode, bubble: b }; } }) : null;
    window.twinCompose = { set: function (on) { if (compose) compose.setDirect(on); } };
    if (window.SiteLook && window.SiteLook.ready) window.SiteLook.ready.then(function (st) { if (st && 'compose' in st) window.twinCompose.set(st.compose); });
    if (!log || !form || !input) return;

    // Model choice, shared with the T801 button on other pages.
    if (modelSelect) {
      var savedModel = localStorage.getItem(MODEL_KEY);
      if (MODELS.indexOf(savedModel) !== -1) modelSelect.value = savedModel;
      modelSelect.addEventListener('change', function () {
        localStorage.setItem(MODEL_KEY, modelSelect.value);
        showModelStatus();
      });
    }

    // Light in front of the model list: green = the selected model can write answers now,
    // red = it cannot (answer writer not set up, asleep or failed), grey = still checking.
    var statusDot = document.getElementById('model-status');
    var modelState = null;
    function showModelStatus() {
      if (!statusDot || !modelSelect) return;
      var label = modelSelect.options[modelSelect.selectedIndex].text;
      var ok = modelSelect.value === 'retrieval' ? true   // needs no language model
        : modelState && modelState.models ? modelState.models[modelSelect.value] === true : null;
      statusDot.className = 'model-status' + (ok === true ? ' is-on' : ok === false ? ' is-off' : '');
      var text = ok === true ? label + ' is available'
        : ok === false ? label + ' is unavailable: the passages are shown instead'
        : 'Checking ' + label + '…';
      statusDot.title = text;
      statusDot.setAttribute('aria-label', text);
    }
    function checkModels() {
      fetch(API_BASE + '/llm/status')
        .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
        .then(function (data) { modelState = data; })
        .catch(function () { modelState = { models: {} }; })
        .then(showModelStatus);
    }
    if (statusDot) {
      showModelStatus();
      checkModels();
      setInterval(checkModels, 60000);
    }

    updatePlaceholder(input, storedLang());
    typeInto(addMessage(log, '', 'assistant'), t(window.matchMedia('(max-width: 640px)').matches ? 'greetingShort' : 'greeting'), null, log);

    // While T-801 thinks: .is-thinking on the chat box, and the CV page's travelling light runs round T-801's pictures
    // (the title icon and the avatar of the message being written) in a colour per step (window.T801Ring, t801.js/.css).
    var chatBox = log.closest('.chat-widget') || log.parentNode;

    var busy = false;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text || busy) return;
      busy = true;
      chatBox.classList.add('is-thinking');
      if (curRing) curRing.stop();
      var ring = curRing = window.T801Ring ? window.T801Ring(document.body, function () {
        return [document.querySelector('.twin-title-icon'), log.querySelector('.chat-message--assistant:last-child .chat-avatar')];
      }) : null;
      if (sendBtn) sendBtn.disabled = true;
      addMessage(log, text, 'user');
      input.value = '';

      var model = modelSelect ? modelSelect.value : MODELS[0];
      var modelLabel = modelSelect ? modelSelect.options[modelSelect.selectedIndex].text : 'Qwen3 1.7B';
      var k = topK();
      var bubble = addMessage(log, '', 'assistant');
      bubble.classList.add('chat-bubble--pending');
      var controller = window.AbortController ? new AbortController() : null;
      var timeout = setTimeout(function () { if (controller) controller.abort(); }, 150000);
      var signal = controller ? controller.signal : undefined;

      var top1Row = null;   // the "Retrieval · top-k=1" message, shown only until the final answer
      var rec = curRec = window.T801Log ? window.T801Log.start({ question: text, client: 'ai-twin', lang: storedLang(), session: sessionId(), model: model }) : null;
      trace.reset(text, k, modelLabel);
      typeInto(bubble, t('understanding'), null, log);

      function finish() {
        if (rec) { rec.send(); if (curRec === rec) curRec = null; }
        clearTimeout(timeout);
        bubble.classList.remove('chat-bubble--pending');
        busy = false;
        chatBox.classList.remove('is-thinking');
        if (ring) { ring.stop(); if (curRing === ring) curRing = null; }
        if (sendBtn) sendBtn.disabled = false;
        log.scrollTop = Math.max(0, bubble.parentNode.offsetTop - log.offsetTop - 8);
      }

      // The LLM half (POST /reply): grounded (C), contextual (D) or direct (B) answer.
      function writeReply(turn, label, sources) {
        var gen = trace.running({ label: label, detail: turn.mode === 'direct_llm'
          ? 'Direct reply by ' + modelLabel + ' with T-801\'s identity and the conversation, no website passages.'
          : 'Sending ' + Math.min((turn.results || []).length, 3) + ' passage(s)' + (turn.mode === 'contextual' ? ' and the previous answer' : '') + ' to ' + modelLabel + ' on Hugging Face (free CPU)…' });
        trace.badge('GENERATION', 'is-generation');
        return post('/reply', { message: text, mode: turn.mode, ids: (turn.results || []).map(function (r) { return r.id; }),
                                session_id: sessionId(), turn_id: turn.turn_id, top_k: k, model: model, temperature: temperature() }, signal)
          .then(function (ans) {
            if (rec) rec.reply(ans);
            var written = ans.mode === 'llm' && ans.answer;
            gen.finish(written ? 'Answer written by ' + modelLabel + '.' : 'Model unavailable: ' + (turn.mode === 'direct_llm' ? 'fallback message shown.' : 'the passages are shown instead.'),
                       written ? null : 'warn', ans.seconds);
            if (top1Row) { top1Row.remove(); top1Row = null; }   // the final answer replaces the top-1 passage
            if (turn.mode === 'direct_llm') {
              typeInto(bubble, ans.answer || '', null, log);
              trace.add({ label: 'Reply', detail: 'Direct answer, no sources (nothing was retrieved).' });
            } else {
              fillAnswer(bubble, { mode: ans.mode, answer: ans.answer, seconds: ans.seconds, sources: sources }, modelLabel);
              trace.add({ label: 'Reply', detail: 'Answer shown with ' + sources.length + ' source link(s).' });
            }
            trace.badge('DONE', 'is-done');
            showDebug(turn, ans);
          }, function (err) { gen.finish('Failed: ' + err.message, 'warn'); throw err; });
      }

      post('/turn', Object.assign({ message: text, session_id: sessionId(), lang: storedLang(), top_k: k, model: model, trace: true }, window.T801Log ? window.T801Log.meta('ai-twin') : {}), signal)
        .then(function (turn) {
          if (rec) { if (turn.error) rec.fail(); else rec.turn(turn); }
          var steps = turn.trace || [];
          var routeSteps = steps.filter(function (s) { return /^(context|router|necessity)$/.test(s.step); });
          var searchSteps = steps.filter(function (s) { return !/^(context|router|necessity)$/.test(s.step); });
          var r = turn.route || {};
          return trace.play(routeSteps, turn.timing && turn.timing.classification_ms, null).then(function () {
            // 1) No retrieval and the reply is already here (template, clarification, retrieval-only contextual).
            if (turn.answer != null && !(turn.results && turn.results.length)) {
              typeInto(bubble, turn.answer, null, log);
              trace.add({ label: 'Reply', detail: 'Direct response · ' + r.response_mode + ' · no database, no language model.' });
              trace.badge('DONE', 'is-done');
              showDebug(turn);
              return null;
            }
            // 2) Direct LLM reply (mode B): no searching, no sources.
            if (turn.mode === 'direct_llm') {
              typeInto(bubble, t('preparing'), null, log);
              return writeReply(turn, 'Direct reply · ' + modelLabel, []);
            }
            // 3) Contextual reply (mode D): the previous answer and its evidence, no new search.
            if (turn.mode === 'contextual') {
              typeInto(bubble, t('contextStatus'), null, log);
              var ctxSources = (turn.results || []).slice(0, k);
              trace.add({ label: 'Earlier evidence', detail: (turn.results || []).length + ' passage(s) from the previous answer reused, no new search.' });
              return wait(250).then(function () {
                if (!turn.needs_reply) {
                  fillAnswer(bubble, { mode: 'retrieval-only', answer: null, sources: ctxSources }, modelLabel);
                  bubble.firstChild.textContent = turn.answer;
                  trace.badge('DONE', 'is-done');
                  showDebug(turn);
                  return null;
                }
                typeInto(bubble, t('preparing'), null, log);
                return writeReply(turn, 'Contextual reply · ' + modelLabel, ctxSources);
              });
            }
            // 4) Grounded hybrid RAG (mode C): replay the search, then passages / written answer.
            trace.badge('RETRIEVAL', '');
            typeInto(bubble, t('searchingSite'), null, log);
            return trace.play(searchSteps.slice(0, 3), null, null).then(function () {
              typeInto(bubble, t('ranking'), null, log);
              return trace.play(searchSteps.slice(3), turn.timing && turn.timing.retrieval_ms);
            }).then(function () {
              var results = turn.results || [];
              if (!results.length) {
                trace.add({ label: 'Nothing relevant found', detail: 'No passage passed the evidence relevance gate, so nothing is sent to the model.' }, 'warn');
                trace.badge('DONE', 'is-done');
                typeInto(bubble, t('none'), null, log);
                showDebug(turn);
                return null;
              }
              var sources = results.slice(0, k);
              if (!turn.needs_reply) {   // "Retrieval (fast)": show the passages, no language model
                trace.add({ label: 'Reply', detail: 'Retrieval only: ' + sources.length + ' passage(s) shown, no language model used.' });
                trace.badge('DONE', 'is-done');
                fillAnswer(bubble, { mode: 'retrieval-only', answer: null, sources: sources }, modelLabel);
                showDebug(turn);
                return null;
              }
              // The best passage goes into the chat straight away (retrieval, top-k = 1)...
              fillTop1(bubble, results[0]);
              top1Row = bubble.parentNode;
              bubble.classList.remove('chat-bubble--pending');
              trace.add({ label: 'Retrieval answer · top-k=1', detail: 'Best passage shown in the chat: ' + results[0].title });
              // ...then the chosen model writes the grounded answer in a second message.
              bubble = addMessage(log, '', 'assistant');
              typeInto(bubble, t('generating'), null, log);
              bubble.classList.add('chat-bubble--pending');
              return writeReply(turn, 'Generate answer · ' + modelLabel, sources);
            });
          });
        })
        .catch(function (err) {
          if (err && /HTTP 404/.test(err.message)) return legacyAsk();   // backend without /turn yet
          throw err;
        })
        .catch(function () {
          if (rec) rec.fail();
          trace.badge('ERROR', 'is-idle');
          typeInto(bubble, t('error'), null, log);
        })
        .then(finish);

      // Previous flow (always retrieve), used only while the backend has no /turn endpoint.
      function legacyAsk() {
        var sources = [];
        typeInto(bubble, t('thinking'), null, log);
        return post('/search', { query: text, top_k: Math.max(k, 3), trace: true }, signal)
          .then(function (data) { return trace.play(data.trace || [], data.ms).then(function () { return data; }); })
          .then(function (data) {
            var results = data.results || [];
            if (!results.length) { trace.badge('DONE', 'is-done'); typeInto(bubble, t('none'), null, log); return null; }
            sources = results.slice(0, k);
            if (model === 'retrieval') {
              trace.badge('DONE', 'is-done');
              fillAnswer(bubble, { mode: 'retrieval-only', answer: null, sources: sources }, modelLabel);
              return null;
            }
            fillTop1(bubble, results[0]);
            bubble.classList.remove('chat-bubble--pending');
            bubble = addMessage(log, '', 'assistant');
            typeInto(bubble, t('writing'), null, log);
            bubble.classList.add('chat-bubble--pending');
            trace.badge('GENERATION', 'is-generation');
            return post('/answer', { query: text, ids: results.map(function (r) { return r.id; }), top_k: k, model: model, temperature: temperature() }, signal)
              .then(function (ans) {
                trace.badge('DONE', 'is-done');
                fillAnswer(bubble, { mode: ans.mode, answer: ans.answer, seconds: ans.seconds, sources: sources }, modelLabel);
              });
          });
      }
    });

    // Router debug panel in the trajectory column (developers only, see debugOn()).
    var debugEl = document.getElementById('twin-debug');
    if (debugEl && debugOn()) debugEl.hidden = false;
    function showDebug(turn, ans) {
      if (!debugEl || debugEl.hidden || !turn || !turn.route) return;
      var r = turn.route, tm = Object.assign({}, turn.timing || {}, (ans && ans.timing) || {}), ctx = (ans && ans.context) || turn.context || {};
      var ms = function (v) { return v == null ? '—' : (v >= 1000 ? (v / 1000).toFixed(1) + ' s' : (v < 10 ? v.toFixed(1) : Math.round(v)) + ' ms'); };
      var rows = [
        ['Detected intent', r.intent], ['Classification confidence', r.confidence], ['Routing method', r.routing_method],
        ['Response mode', turn.mode || r.response_mode], ['Retrieval activated', turn.retrieved ? 'Yes' : 'No'],
        ['Selected collection', turn.retrieved ? r.collection : '—'], ['Retrieved passages', turn.passages || 0],
        ['Language', r.language], ['Retrieval query', r.rewritten_query || '—'],
        ['Classification latency', ms(tm.classification_ms)], ['Retrieval latency', ms(tm.retrieval_ms)],
        ['LLM inference latency', ms(tm.llm_ms)], ['Total response time', ms((tm.total_ms || 0) + (tm.llm_ms || 0))],
        ['Conversation context', (ctx.turns || 0) + ' turns · ' + (ctx.tokens_used || 0) + ' / ' + (ctx.token_budget || 0) + ' tokens']
      ];
      var body = debugEl.querySelector('.twin-debug-rows');
      body.textContent = '';
      rows.forEach(function (row) {
        var dt = document.createElement('dt'); dt.textContent = row[0];
        var dd = document.createElement('dd'); dd.textContent = String(row[1]);
        body.appendChild(dt); body.appendChild(dd);
      });
      (r.stages || []).forEach(function (st) {
        var dt = document.createElement('dt'); dt.textContent = 'Stage · ' + st.stage;
        var dd = document.createElement('dd');
        dd.textContent = (st.result || '—') + (st.similarity != null ? ' · cos ' + st.similarity + ' · margin ' + st.margin + (st.accepted ? '' : ' (below threshold)') : '') + (st.error ? ' · ' + st.error : '');
        body.appendChild(dt); body.appendChild(dd);
      });
    }

    var langSelect = document.getElementById('lang-select');
    if (langSelect) {
      langSelect.addEventListener('change', function () {
        var next = LANGS.indexOf(langSelect.value) !== -1 ? langSelect.value : 'en';
        updatePlaceholder(input, next);
      });
    }

    window.addEventListener('resize', function () {
      updatePlaceholder(input, storedLang());
    });
  });

  // "Info" button: small window explaining the RAG pipeline and the models.
  document.addEventListener('DOMContentLoaded', function () {
    var dialog = document.getElementById('twin-info');
    var openBtn = document.getElementById('twin-info-open');
    var closeBtn = document.getElementById('twin-info-close');
    if (!dialog || !openBtn || typeof dialog.showModal !== 'function') return;
    openBtn.addEventListener('click', function () { dialog.showModal(); });
    if (closeBtn) closeBtn.addEventListener('click', function () { dialog.close(); });
    // Click outside the window (on the backdrop) closes it; Escape works natively.
    dialog.addEventListener('click', function (e) {
      if (e.target !== dialog) return;
      var r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    });
  });

  // top_k slider: how many passages T-801 shows as sources (also used by the T801 button).
  document.addEventListener('DOMContentLoaded', function () {
    var slider = document.getElementById('t801-topk');
    var value = document.getElementById('t801-topk-value');
    if (!slider) return;
    slider.value = topK();
    value.textContent = slider.value;
    slider.addEventListener('input', function () {
      value.textContent = slider.value;
      localStorage.setItem(TOPK_KEY, slider.value);
    });

    var temp = document.getElementById('t801-temp');
    var tempValue = document.getElementById('t801-temp-value');
    if (!temp) return;
    temp.value = temperature();
    tempValue.textContent = Number(temp.value).toFixed(1);
    temp.addEventListener('input', function () {
      tempValue.textContent = Number(temp.value).toFixed(1);
      localStorage.setItem(TEMP_KEY, temp.value);
    });
  });
})();
