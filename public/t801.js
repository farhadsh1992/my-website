/* T801: site-search chat widget shown on every page.
   A round avatar button (bottom-right) opens a small chat window. Each message goes to the
   backend's POST /turn (farhad_digital_twin/rag/agent.py): an intent router decides whether the
   website must be searched at all. Greetings, identity and capability questions get a direct
   reply; website questions run the hybrid search (keyword + semantic, RRF, relevance gate) over
   the CV, projects and blog; follow-ups use this tab's conversation (session id in sessionStorage
   "t801-session"). When a language model is chosen, POST /reply writes the answer. The status
   line follows the path really taken; ?t801debug=1 (or the panel) shows a router debug line.
   The header has a model picker (Qwen3, BitNet or "Retrieval (fast)" = passages only, no LLM),
   shared with the AI Twin page via localStorage "t801-model". The number of passages (top_k) is set on the AI Twin page and saved in
   localStorage under "t801-top-k" (default 1).
   The launcher and the header avatar are animated covers: AI_agent.png stays
   underneath as the static portrait, and an animated WebP from /animation/styles/
   is laid over it for each state (ready, thinking, answer, not found, error and
   explicit reactions via window.T801.react('happy'|'laughing'|'angry') or a
   "t801:react" event on document). */
(function () {
  'use strict';
  if (window.__t801) return;
  window.__t801 = true;

  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API_BASE = LOCAL ? 'http://127.0.0.1:8799' : 'https://my-website-1pap.onrender.com';
  var AVATAR = '/assets/images/AI_agent.png';
  var TOPK_KEY = 't801-top-k';
  var TEMP_KEY = 't801-temperature';
  var LANGS = ['en', 'pt', 'nl', 'de', 'fr', 'it', 'es'];

  // Cover animations. ms = length of one cycle (from the WebP frame timings); the files
  // loop forever, so one-shot states switch away after one cycle.
  var ANIM_DIR = '/animation/styles/';
  var ANIMS = {
    'ask-me': { ms: 2840, loop: true },        // chat open, ready for a question
    'think': { ms: 1840, loop: true },         // search pending
    'after-answering': { ms: 760 },            // answer with sources shown
    'not-found': { ms: 1240 },                 // search finished with no results
    'sad': { ms: 1240 },                       // request failed
    'happy': { ms: 920 },                      // explicit reactions only
    'laughing': { ms: 1080 },
    'angry': { ms: 920 }
  };
  var REACTIONS = ['happy', 'laughing', 'angry'];
  var reducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  var T = {
    open: { en: 'Chat with T801', pt: 'Conversar com o T801', nl: 'Chat met T801', de: 'Mit T801 chatten', fr: 'Discuter avec T801', it: 'Chatta con T801', es: 'Chatear con T801' },
    close: { en: 'Close', pt: 'Fechar', nl: 'Sluiten', de: 'Schließen', fr: 'Fermer', it: 'Chiudi', es: 'Cerrar' },
    subtitle: { en: 'Searches this website', pt: 'Pesquisa neste site', nl: 'Zoekt op deze website', de: 'Durchsucht diese Website', fr: 'Cherche dans ce site', it: 'Cerca in questo sito', es: 'Busca en este sitio' },
    greeting: {
      en: "Hi, I'm T801. Ask me about Farhad, his CV, his projects or his blog, and I'll find the most relevant passage on this site.",
      pt: 'Olá, sou o T801. Pergunte-me sobre o Farhad, o CV, os projetos ou o blog dele, e encontro o excerto mais relevante neste site.',
      nl: 'Hoi, ik ben T801. Vraag me naar Farhad, zijn cv, projecten of blog, en ik zoek de meest relevante passage op deze site.',
      de: 'Hallo, ich bin T801. Frag mich nach Farhad, seinem Lebenslauf, seinen Projekten oder seinem Blog, und ich finde die passendste Stelle auf dieser Website.',
      fr: "Bonjour, je suis T801. Posez-moi une question sur Farhad, son CV, ses projets ou son blog, et je trouve le passage le plus pertinent du site.",
      it: 'Ciao, sono T801. Chiedimi di Farhad, del suo CV, dei suoi progetti o del suo blog e troverò il passaggio più pertinente del sito.',
      es: 'Hola, soy T801. Pregúntame sobre Farhad, su CV, sus proyectos o su blog, y encontraré el pasaje más relevante del sitio.'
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
    placeholder: { en: 'Ask about Farhad…', pt: 'Pergunte sobre o Farhad…', nl: 'Vraag over Farhad…', de: 'Frag nach Farhad…', fr: 'Une question sur Farhad…', it: 'Chiedi di Farhad…', es: 'Pregunta sobre Farhad…' },
    send: { en: 'Send', pt: 'Enviar', nl: 'Verzenden', de: 'Senden', fr: 'Envoyer', it: 'Invia', es: 'Enviar' },
    searching: { en: 'Searching…', pt: 'A pesquisar…', nl: 'Zoeken…', de: 'Suche…', fr: 'Recherche…', it: 'Cerco…', es: 'Buscando…' },
    // Status lines that follow the path the intent router actually took (no "searching" without a search).
    understanding: { en: 'Understanding your message…', pt: 'A compreender a sua mensagem…', nl: 'Je bericht begrijpen…', de: 'Deine Nachricht wird verstanden…', fr: 'Compréhension de votre message…', it: 'Sto capendo il tuo messaggio…', es: 'Entendiendo tu mensaje…' },
    searchingSite: { en: 'Searching website content…', pt: 'A pesquisar o conteúdo do site…', nl: 'Website-inhoud doorzoeken…', de: 'Website-Inhalte werden durchsucht…', fr: 'Recherche dans le contenu du site…', it: 'Cerco nei contenuti del sito…', es: 'Buscando en el contenido del sitio…' },
    ranking: { en: 'Ranking relevant information…', pt: 'A ordenar a informação relevante…', nl: 'Relevante informatie rangschikken…', de: 'Relevante Informationen werden sortiert…', fr: 'Classement des informations pertinentes…', it: 'Ordino le informazioni pertinenti…', es: 'Ordenando la información relevante…' },
    generating: { en: 'Generating grounded answer… this can take up to two minutes.', pt: 'A gerar uma resposta fundamentada… pode demorar até dois minutos.', nl: 'Onderbouwd antwoord genereren… dit kan tot twee minuten duren.', de: 'Fundierte Antwort wird erstellt… das kann bis zu zwei Minuten dauern.', fr: "Génération d'une réponse sourcée… cela peut prendre jusqu'à deux minutes.", it: 'Genero una risposta basata sulle fonti… può richiedere fino a due minuti.', es: 'Generando una respuesta fundamentada… puede tardar hasta dos minutos.' },
    contextStatus: { en: 'Understanding conversation context…', pt: 'A compreender o contexto da conversa…', nl: 'Context van het gesprek begrijpen…', de: 'Gesprächskontext wird verstanden…', fr: 'Compréhension du contexte de la conversation…', it: 'Capisco il contesto della conversazione…', es: 'Entendiendo el contexto de la conversación…' },
    preparing: { en: 'Preparing response…', pt: 'A preparar a resposta…', nl: 'Antwoord voorbereiden…', de: 'Antwort wird vorbereitet…', fr: 'Préparation de la réponse…', it: 'Preparo la risposta…', es: 'Preparando la respuesta…' },
    waking: {
      en: 'Writing the answer… this can take up to two minutes.', pt: 'A escrever a resposta… pode demorar até dois minutos.',
      nl: 'Antwoord wordt geschreven… dit kan tot twee minuten duren.', de: 'Die Antwort wird geschrieben… das kann bis zu zwei Minuten dauern.',
      fr: "Rédaction de la réponse… cela peut prendre jusqu'à deux minutes.", it: 'Sto scrivendo la risposta… può richiedere fino a due minuti.',
      es: 'Escribiendo la respuesta… puede tardar hasta dos minutos.'
    },
    // same text as the AI Twin page when the model cannot write: the passages are shown instead
    noModelList: { en: "The language model isn't available right now, so here are the most relevant passages from the website:", pt: 'O modelo de linguagem não está disponível neste momento; eis os excertos mais relevantes do site:', nl: 'Het taalmodel is nu niet beschikbaar; dit zijn de meest relevante passages van de website:', de: 'Das Sprachmodell ist gerade nicht verfügbar, hier sind die passendsten Textstellen der Website:', fr: "Le modèle de langage n'est pas disponible pour l'instant ; voici les passages les plus pertinents du site :", it: 'Il modello linguistico non è disponibile al momento; ecco i passaggi più pertinenti del sito:', es: 'El modelo de lenguaje no está disponible ahora; estos son los pasajes más relevantes del sitio:' },
    noModel: { en: "The language model isn't available right now; the passage above is the best match.", pt: 'O modelo de linguagem não está disponível agora; o excerto acima é o mais relevante.', nl: 'Het taalmodel is nu niet beschikbaar; de passage hierboven past het best.', de: 'Das Sprachmodell ist gerade nicht verfügbar; die Textstelle oben passt am besten.', fr: "Le modèle de langage n'est pas disponible pour l'instant ; le passage ci-dessus est le plus pertinent.", it: 'Il modello linguistico non è disponibile ora; il passaggio sopra è il più pertinente.', es: 'El modelo de lenguaje no está disponible ahora; el pasaje de arriba es el más relevante.' },
    retrieval: { en: 'Retrieval (fast)', pt: 'Recuperação (rápido)', nl: 'Retrieval (snel)', de: 'Retrieval (schnell)', fr: 'Récupération (rapide)', it: 'Recupero (veloce)', es: 'Recuperación (rápido)' },
    modelPick: { en: 'Answer with', pt: 'Responder com', nl: 'Antwoorden met', de: 'Antworten mit', fr: 'Répondre avec', it: 'Rispondi con', es: 'Responder con' },
    sources: { en: 'Sources', pt: 'Fontes', nl: 'Bronnen', de: 'Quellen', fr: 'Sources', it: 'Fonti', es: 'Fuentes' },
    found: { en: 'Here is what I found:', pt: 'Eis o que encontrei:', nl: 'Dit heb ik gevonden:', de: 'Das habe ich gefunden:', fr: "Voici ce que j'ai trouvé :", it: 'Ecco cosa ho trovato:', es: 'Esto es lo que encontré:' },
    none: {
      en: "Sorry, I couldn't find anything about that on this site. Try asking about Farhad's experience, skills, projects or one of his blog topics.",
      pt: 'Desculpe, não encontrei nada sobre isso neste site. Experimente perguntar sobre a experiência, as competências, os projetos ou um tema do blog do Farhad.',
      nl: 'Sorry, daar heb ik niets over gevonden op deze site. Vraag eens naar Farhads ervaring, vaardigheden, projecten of een van zijn blogonderwerpen.',
      de: 'Leider habe ich dazu auf dieser Website nichts gefunden. Frag doch nach Farhads Erfahrung, Fähigkeiten, Projekten oder einem seiner Blogthemen.',
      fr: "Désolé, je n'ai rien trouvé à ce sujet sur ce site. Essayez une question sur l'expérience, les compétences, les projets ou un sujet du blog de Farhad.",
      it: "Mi dispiace, non ho trovato nulla al riguardo su questo sito. Prova a chiedere dell'esperienza, delle competenze, dei progetti o di un tema del blog di Farhad.",
      es: 'Lo siento, no encontré nada sobre eso en este sitio. Prueba a preguntar por la experiencia, las habilidades, los proyectos o algún tema del blog de Farhad.'
    },
    error: {
      en: "Sorry, I can't reach the search service right now. Please try again in a moment.",
      pt: 'Desculpe, não consigo aceder ao serviço de pesquisa agora. Tente novamente daqui a pouco.',
      nl: 'Sorry, de zoekdienst is nu niet bereikbaar. Probeer het zo opnieuw.',
      de: 'Der Suchdienst ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.',
      fr: "Désolé, le service de recherche est injoignable pour l'instant. Réessayez dans un moment.",
      it: 'Mi dispiace, al momento non riesco a raggiungere il servizio di ricerca. Riprova tra poco.',
      es: 'Lo siento, ahora no puedo acceder al servicio de búsqueda. Inténtalo de nuevo en un momento.'
    },
    openPage: { en: 'Open page', pt: 'Abrir página', nl: 'Pagina openen', de: 'Seite öffnen', fr: 'Ouvrir la page', it: 'Apri pagina', es: 'Abrir página' },
    more: { en: 'Show more', pt: 'Mostrar mais', nl: 'Meer tonen', de: 'Mehr anzeigen', fr: 'Afficher plus', it: 'Mostra di più', es: 'Mostrar más' },
    less: { en: 'Show less', pt: 'Mostrar menos', nl: 'Minder tonen', de: 'Weniger anzeigen', fr: 'Afficher moins', it: 'Mostra meno', es: 'Mostrar menos' },
    blog: { en: 'Blog', pt: 'Blog', nl: 'Blog', de: 'Blog', fr: 'Blog', it: 'Blog', es: 'Blog' },
    profile: { en: 'CV & projects', pt: 'CV e projetos', nl: 'Cv & projecten', de: 'Lebenslauf & Projekte', fr: 'CV et projets', it: 'CV e progetti', es: 'CV y proyectos' }
  };

  function lang() {
    var stored = null;
    try { stored = localStorage.getItem('lang'); } catch (e) {}
    return LANGS.indexOf(stored) !== -1 ? stored : 'en';
  }
  function t(key) { return T[key][lang()] || T[key].en; }

  function topK() {
    var n = 1;
    try { n = parseInt(localStorage.getItem(TOPK_KEY), 10); } catch (e) {}
    return n >= 1 && n <= 10 ? n : 1;
  }

  // Answer temperature, also set on the AI Twin page ("t801-temperature", default 0.2).
  function savedTemperature() {
    var v = NaN;
    try { v = parseFloat(localStorage.getItem(TEMP_KEY)); } catch (e) {}
    return v >= 0 && v <= 1.5 ? v : 0.2;
  }

  // Language model chosen in the header picker or on the AI Twin page ('retrieval' = passages only, no LLM) (used when the backend writes answers with an LLM).
  function savedModel() {
    var m = null;
    try { m = localStorage.getItem('t801-model'); } catch (e) {}
    return m === 'qwen3-1.7b' || m === 'bitnet-2b' || m === 'retrieval' ? m : undefined;
  }

  // One conversation per browser tab: a random id in sessionStorage (never shared, gone when the tab closes).
  // The backend keeps a few recent turns under it so follow-ups ("where did he study?") can be resolved.
  var SESSION_KEY = 't801-session';
  function sessionId() {
    var id = null;
    try { id = sessionStorage.getItem(SESSION_KEY); } catch (e) {}
    if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
      id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
        : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
      try { sessionStorage.setItem(SESSION_KEY, id); } catch (e) {}
    }
    return id;
  }

  // Router debug line under each reply: off for visitors; on in the panel, with ?t801debug=1,
  // or localStorage "t801-debug" = "1".
  function debugOn() {
    if (window.SITE_PANEL_PREVIEW || /[?&]t801debug=1\b/.test(location.search)) return true;
    try { return localStorage.getItem('t801-debug') === '1'; } catch (e) { return false; }
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  var root, launcher, panel, log, form, input, sendBtn, titleSub, closeBtn, modelPick, greeted = false, busy = false;

  // ---- Animated covers ----
  var covers = [];          // animated <img> laid over each static portrait
  var animBlobs = {}, animLoading = {};
  var coverState = 'portrait', coverToken = 0, coverTimer = null, coverUrl = null;

  function addCover(container) {
    var anim = el('img', 't801-cover-anim');
    anim.alt = '';
    anim.setAttribute('aria-hidden', 'true');
    anim.decoding = 'async';
    container.appendChild(anim);
    covers.push(anim);
  }

  // Each file is downloaded once; every play gets its own object URL so it starts at frame 0.
  function loadAnim(name) {
    if (animBlobs[name]) return Promise.resolve(animBlobs[name]);
    if (!animLoading[name]) {
      animLoading[name] = fetch(ANIM_DIR + name + '.webp').then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.blob();
      }).then(function (blob) {
        animBlobs[name] = blob;
        return blob;
      }, function (err) {
        delete animLoading[name];   // try again next time
        throw err;
      });
    }
    return animLoading[name];
  }

  function hideAnim() {
    covers.forEach(function (img) {
      img.onload = img.onerror = null;
      img.classList.remove('is-on');
      img.removeAttribute('src');
    });
    if (coverUrl) { URL.revokeObjectURL(coverUrl); coverUrl = null; }
  }

  // What the cover shows when nothing else is playing.
  function baseState() {
    if (!panel || panel.hidden) return 'portrait';
    return busy ? 'think' : 'ask-me';
  }

  function setCover(name) {
    if (name === coverState && ANIMS[name] && ANIMS[name].loop) return;   // already looping
    var token = ++coverToken;
    clearTimeout(coverTimer);
    coverTimer = null;
    coverState = name;
    if (name === 'portrait' || !ANIMS[name] || reducedMotion.matches || !window.URL || !URL.createObjectURL) {
      hideAnim();
      return;
    }
    var spec = ANIMS[name];
    var finish = function () { if (token === coverToken) setCover(baseState()); };
    loadAnim(name).then(function (blob) {
      if (token !== coverToken) return;
      var url = URL.createObjectURL(blob), old = coverUrl, started = false;
      coverUrl = url;
      covers.forEach(function (img) {
        img.onload = function () {
          if (token !== coverToken) return;
          img.classList.add('is-on');
          if (!started) {
            started = true;
            if (old) URL.revokeObjectURL(old);
            if (!spec.loop) coverTimer = setTimeout(finish, spec.ms);
          }
        };
        img.onerror = function () {
          if (token !== coverToken) return;
          hideAnim();                       // the static portrait stays visible
          if (!spec.loop) coverTimer = setTimeout(finish, spec.ms);
        };
        img.src = url;
      });
    }, function () {
      if (token !== coverToken) return;
      hideAnim();                           // keep the portrait for this state's time, then move on
      if (!spec.loop) coverTimer = setTimeout(finish, spec.ms);
    });
  }

  function preloadAnims() {
    ['think', 'after-answering', 'not-found', 'sad'].forEach(function (name) {
      loadAnim(name).catch(function () {});
    });
  }

  // Explicit reactions; ignored while a search is pending so the thinking animation keeps running.
  function react(name) {
    if (!launcher || REACTIONS.indexOf(name) === -1 || busy) return false;
    setCover(name);
    return true;
  }

  function build() {
    root = el('div', 't801');
    root.setAttribute('dir', 'ltr');

    launcher = el('button', 't801-launcher');
    launcher.type = 'button';
    launcher.setAttribute('aria-expanded', 'false');
    launcher.setAttribute('aria-controls', 't801-panel');
    var img = el('img');
    img.src = AVATAR;
    img.alt = '';
    img.className = 't801-cover-static';
    launcher.appendChild(img);
    addCover(launcher);

    panel = el('section', 't801-panel');
    panel.id = 't801-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'T801');
    panel.hidden = true;

    var head = el('header', 't801-head');
    var headImg = el('span', 't801-head-avatar');
    var headStatic = el('img', 't801-cover-static');
    headStatic.src = AVATAR;
    headStatic.alt = '';
    headImg.appendChild(headStatic);
    addCover(headImg);
    var headText = el('div', 't801-head-text');
    headText.appendChild(el('strong', 't801-title', 'T801'));
    titleSub = el('span', 't801-sub');
    headText.appendChild(titleSub);
    // Model picker, shared with the AI Twin page (localStorage "t801-model").
    modelPick = el('select', 't801-model');
    [['qwen3-1.7b', 'Qwen3 1.7B'], ['bitnet-2b', 'BitNet 2B'], ['retrieval', '']].forEach(function (m) {
      var o = el('option', null, m[1]);
      o.value = m[0];
      modelPick.appendChild(o);
    });
    modelPick.addEventListener('change', function () {
      try { localStorage.setItem('t801-model', modelPick.value); } catch (e) {}
    });
    closeBtn = el('button', 't801-close', '×');
    closeBtn.type = 'button';
    head.appendChild(headImg);
    head.appendChild(headText);
    head.appendChild(modelPick);
    head.appendChild(closeBtn);

    log = el('div', 't801-log');
    log.setAttribute('role', 'log');
    log.setAttribute('aria-live', 'polite');

    form = el('form', 't801-form');
    input = el('input', 't801-input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.maxLength = 500;
    input.setAttribute('enterkeyhint', 'send');
    sendBtn = el('button', 't801-send');
    sendBtn.type = 'submit';
    form.appendChild(input);
    form.appendChild(sendBtn);

    panel.appendChild(head);
    panel.appendChild(log);
    panel.appendChild(form);
    root.appendChild(panel);
    root.appendChild(launcher);
    document.body.appendChild(root);

    launcher.addEventListener('click', function () { panel.hidden ? open() : close(); });
    closeBtn.addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) close();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      ask(input.value);
    });
    applyText();

    var onMotion = function () { if (reducedMotion.matches) setCover('portrait'); else { coverState = ''; setCover(baseState()); } };
    if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', onMotion);
    else if (reducedMotion.addListener) reducedMotion.addListener(onMotion);
  }

  function applyText() {
    launcher.setAttribute('aria-label', t('open'));
    launcher.title = t('open');
    closeBtn.setAttribute('aria-label', t('close'));
    titleSub.textContent = t('subtitle');
    input.placeholder = t('placeholder');
    input.setAttribute('aria-label', t('placeholder'));
    sendBtn.textContent = t('send');
    modelPick.options[2].textContent = t('retrieval');
    modelPick.setAttribute('aria-label', t('modelPick'));
    modelPick.title = t('modelPick');
    modelPick.value = savedModel() || 'qwen3-1.7b';   // may have changed on the AI Twin page
  }

  function open() {
    applyText();
    panel.hidden = false;
    root.classList.add('t801--open');
    launcher.setAttribute('aria-expanded', 'true');
    if (!greeted) {
      greeted = true;
      botText(t(window.matchMedia('(max-width: 640px)').matches ? 'greetingShort' : 'greeting'));
    }
    setCover(baseState());          // ready (ask-me), or thinking again if a search is still pending
    if (!reducedMotion.matches) preloadAnims();
    setTimeout(function () { input.focus(); }, 50);
  }

  function close() {
    panel.hidden = true;
    root.classList.remove('t801--open');
    launcher.setAttribute('aria-expanded', 'false');
    setCover('portrait');           // also clears any reaction timer
    launcher.focus();
  }

  function scrollDown() { log.scrollTop = log.scrollHeight; }

  function userText(text) {
    var row = el('div', 't801-row t801-row--user');
    row.appendChild(el('div', 't801-bubble', text));
    log.appendChild(row);
    scrollDown();
  }

  function botRow() {
    var row = el('div', 't801-row t801-row--bot');
    var img = el('img', 't801-avatar');
    img.src = AVATAR;
    img.alt = '';
    var body = el('div', 't801-bot-body');
    row.appendChild(img);
    row.appendChild(body);
    log.appendChild(row);
    return body;
  }

  function botText(text) {
    var body = botRow();
    var bubble = el('div', 't801-bubble', text);
    body.appendChild(bubble);
    scrollDown();
    return bubble;
  }

  var SKIP_WORDS = ('the and are was were what when where which who whom why how does did have has with from that this ' +
    'about tell know his him her she you your farhad shadmand que qual quais como onde quando sobre dele dela ele ela seu sua para com').split(' ');

  function questionTerms(question) {
    var seen = {};
    return (question.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}+#]*/gu) || []).filter(function (w) {
      if (w.length < 3 || SKIP_WORDS.indexOf(w) !== -1 || seen[w]) return false;
      seen[w] = true;
      return true;
    });
  }

  // Put text into node, wrapping the question's words in <mark>.
  function fillHighlighted(node, text, terms) {
    node.textContent = '';
    if (!terms.length) { node.textContent = text; return; }
    var escaped = terms.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    var re = new RegExp('(?<![\\p{L}\\p{N}])(' + escaped.join('|') + ')', 'giu');
    var last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) node.appendChild(document.createTextNode(text.slice(last, m.index)));
      node.appendChild(el('mark', null, m[0]));
      last = m.index + m[0].length;
    }
    if (last < text.length) node.appendChild(document.createTextNode(text.slice(last)));
  }

  // Where the shortened view starts: near the first matching word when it is far down the passage.
  function excerptStart(text, terms) {
    var lower = text.toLowerCase(), first = -1;
    terms.forEach(function (w) {
      var i = lower.indexOf(w);
      if (i !== -1 && (first === -1 || i < first)) first = i;
    });
    if (first < 260) return 0;
    var lineStart = text.lastIndexOf('\n', first) + 1;
    if (first - lineStart <= 160) return lineStart;
    var space = text.indexOf(' ', first - 120);
    return space !== -1 && space < first ? space + 1 : first;
  }

  function sourceCard(src, question) {
    var card = el('article', 't801-card');
    var meta = el('div', 't801-card-meta', src.collection === 'blog' ? t('blog') : t('profile'));
    var title = el('a', 't801-card-title', src.title);
    title.href = src.path || src.url;
    var full = src.text || '';
    var terms = questionTerms(question || '');
    var text = el('p', 't801-card-text');
    fillHighlighted(text, full, terms);
    card.appendChild(meta);
    card.appendChild(title);
    card.appendChild(text);

    var actions = el('div', 't801-card-actions');
    if (full.length > 420) {
      var start = excerptStart(full, terms);
      var showShort = function () {
        fillHighlighted(text, (start ? '… ' : '') + full.slice(start), terms);
        text.classList.add('is-clamped');
      };
      showShort();
      var toggle = el('button', 't801-more', t('more'));
      toggle.type = 'button';
      toggle.addEventListener('click', function () {
        if (text.classList.contains('is-clamped')) {
          fillHighlighted(text, full, terms);
          text.classList.remove('is-clamped');
          toggle.textContent = t('less');
        } else {
          showShort();
          toggle.textContent = t('more');
        }
      });
      actions.appendChild(toggle);
    }
    var link = el('a', 't801-open', t('openPage') + ' →');
    link.href = src.path || src.url;
    actions.appendChild(link);
    card.appendChild(actions);
    return card;
  }

  // Returns the cover state for the reply: after-answering, not-found or sad.
  function showAnswer(data, question) {
    if (data && data.error) {
      botText(t('error'));
      return 'sad';
    }
    if (!data || !data.found || !data.sources || !data.sources.length) {
      botText(t('none'));
      return 'not-found';
    }
    var body = botRow();
    // With USE_LLM=true the backend also returns a written answer; show it above the sources.
    body.appendChild(el('div', 't801-bubble', data.answer || t('found')));
    if (data.answer) body.appendChild(el('div', 't801-sources-label', t('sources')));
    data.sources.forEach(function (src) { body.appendChild(sourceCard(src, question)); });
    log.scrollTop = Math.max(0, body.parentNode.offsetTop - 8);   // show the start of the answer
    return 'after-answering';
  }

  var MODEL_LABELS = { 'qwen3-1.7b': 'Qwen3 1.7B', 'bitnet-2b': 'BitNet 2B' };

  function postJSON(path, body, signal) {
    return fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: signal
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  // With a language model: 1) the best passage at once (retrieval, top-k = 1), 2) the model's answer.
  function askWithModel(question, model, statusRow, signal) {
    var k = topK();
    return postJSON('/search', { query: question, top_k: Math.max(k, 3) }, signal).then(function (data) {
      removeRow(statusRow);
      if (data.error) { botText(t('error')); return 'sad'; }
      var results = data.results || [];
      if (!results.length) { botText(t('none')); return 'not-found'; }
      var first = botRow();
      first.appendChild(el('div', 't801-sources-label', 'Retrieval · top-k=1'));
      first.appendChild(sourceCard(results[0], question));
      log.scrollTop = Math.max(0, first.parentNode.offsetTop - 8);

      var writing = botText(t('waking'));
      writing.classList.add('t801-status');
      return postJSON('/answer', { query: question, ids: results.map(function (r) { return r.id; }), top_k: k,
                                   model: model, temperature: savedTemperature() }, signal)
        .then(function (ans) {
          removeRow(writing);
          if (!(ans.mode === 'llm' && ans.answer)) { botText(t('noModel')); return 'after-answering'; }
          var body = botRow();
          body.appendChild(el('div', 't801-bubble', ans.answer));
          body.appendChild(el('div', 't801-sources-label',
            t('sources') + ' · ' + (MODEL_LABELS[model] || model) + (ans.seconds ? ' · ' + ans.seconds + ' s' : '')));
          (ans.sources || []).forEach(function (src) {
            var row = el('div', 't801-source-link');
            var a = el('a', 't801-open', src.title + ' →');
            a.href = src.path || src.url;
            row.appendChild(a);
            body.appendChild(row);
          });
          log.scrollTop = Math.max(0, body.parentNode.offsetTop - 8);
          return 'after-answering';
        }, function () { removeRow(writing); botText(t('noModel')); return 'after-answering'; });
    });
  }

  function removeRow(node) {
    var row = node.closest('.t801-row');
    if (row && row.parentNode) row.parentNode.removeChild(row);
  }

  function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

  function setStatus(node, key) { if (node) node.textContent = t(key); }

  function debugBox(body, turn, extra) {
    if (!debugOn() || !turn || !turn.route) return;
    var r = turn.route, tm = Object.assign({}, turn.timing || {}, (extra && extra.timing) || {}), ctx = (extra && extra.context) || turn.context || {};
    var d = el('details', 't801-debug');
    d.appendChild(el('summary', null, 'Router · ' + r.intent + ' · ' + r.response_mode));
    var ms = function (v) { return v == null ? '—' : (v >= 1000 ? (v / 1000).toFixed(1) + ' s' : Math.round(v) + ' ms'); };
    [['Intent', r.intent], ['Confidence', r.confidence], ['Routing', r.routing_method], ['Mode', turn.mode || r.response_mode],
     ['Retrieval', turn.retrieved ? 'yes' : 'no'], ['Collection', r.requires_retrieval || turn.retrieved ? r.collection : '—'],
     ['Passages', turn.passages || 0], ['Language', r.language], ['Query', r.rewritten_query || '—'],
     ['Classification', ms(tm.classification_ms)], ['Retrieval time', ms(tm.retrieval_ms)], ['LLM', ms(tm.llm_ms)],
     ['Total', ms((tm.total_ms || 0) + (tm.llm_ms || 0))],
     ['Context', (ctx.turns || 0) + ' turns · ' + (ctx.tokens_used || 0) + '/' + (ctx.token_budget || 0) + ' tokens']
    ].forEach(function (row) {
      var line = el('div', 't801-debug-row');
      line.appendChild(el('span', null, row[0]));
      line.appendChild(el('b', null, String(row[1])));
      d.appendChild(line);
    });
    body.appendChild(d);
  }

  function sourceLinks(body, sources, label) {
    if (!sources || !sources.length) return;            // no empty "Sources" block for direct replies
    body.appendChild(el('div', 't801-sources-label', label));
    sources.forEach(function (src) {
      var row = el('div', 't801-source-link');
      var a = el('a', 't801-open', src.title + ' →');
      a.href = src.path || src.url;
      row.appendChild(a);
      body.appendChild(row);
    });
  }

  // The LLM half of a turn (POST /reply): grounded (C), contextual (D) or direct (B) answer.
  function writeReply(question, turn, model, statusNode, signal) {
    var k = topK();
    return postJSON('/reply', {
      message: question, mode: turn.mode, ids: (turn.results || []).map(function (r) { return r.id; }),
      session_id: sessionId(), turn_id: turn.turn_id, top_k: k, model: model, temperature: savedTemperature()
    }, signal).then(function (ans) {
      removeRow(statusNode);
      var body = botRow();
      if (turn.mode !== 'direct_llm' && !(ans.mode === 'llm' && ans.answer)) {
        // as on the AI Twin page: the model could not write, so the passages are the answer
        passagesInstead(body, turn, question);
        debugBox(body, turn, ans);
        return 'after-answering';
      }
      body.appendChild(el('div', 't801-bubble', ans.answer || t('noModel')));
      if (turn.mode !== 'direct_llm') {
        sourceLinks(body, ans.sources, t('sources') + ' · ' + (MODEL_LABELS[model] || model) + (ans.seconds ? ' · ' + ans.seconds + ' s' : ''));
      }
      debugBox(body, turn, ans);
      log.scrollTop = Math.max(0, body.parentNode.offsetTop - 8);
      return 'after-answering';
    }, function () {
      removeRow(statusNode);
      if (turn.mode === 'direct_llm') { botText(t('noModel')); return 'after-answering'; }
      passagesInstead(botRow(), turn, question);
      return 'after-answering';
    });
  }
  // The model is unavailable (or failed): show the retrieved passages, like the AI Twin page does.
  function passagesInstead(body, turn, question) {
    var sources = (turn.results || []).slice(0, Math.max(topK(), 1));
    if (!sources.length) { body.appendChild(el('div', 't801-bubble', t('noModel'))); return; }
    body.appendChild(el('div', 't801-bubble', t('noModelList')));
    sources.forEach(function (src) { body.appendChild(sourceCard(src, question)); });
    log.scrollTop = Math.max(0, body.parentNode.offsetTop - 8);
  }

  // Intent-aware flow: POST /turn routes the message (and searches only if needed), then POST /reply
  // writes the answer with the language model when the route needs one.
  function askAdaptive(question, model, status, signal) {
    return postJSON('/turn', { message: question, session_id: sessionId(), lang: lang(), top_k: topK(), model: model }, signal)
      .then(function (turn) {
        if (turn.error) { removeRow(status); botText(t('error')); return 'sad'; }
        var r = turn.route || {};
        // No retrieval: a direct reply (template, clarification) is already here.
        if (turn.answer != null && !(turn.results && turn.results.length)) {
          removeRow(status);
          var body = botRow();
          body.appendChild(el('div', 't801-bubble', turn.answer));
          debugBox(body, turn);
          log.scrollTop = Math.max(0, body.parentNode.offsetTop - 8);
          return r.intent === 'GREETING' || r.intent === 'SMALL_TALK' ? 'happy' : 'after-answering';
        }
        if (turn.mode === 'direct_llm') {
          setStatus(status, 'preparing');
          return writeReply(question, turn, model, status, signal);
        }
        if (turn.mode === 'contextual') {
          setStatus(status, 'contextStatus');
          return wait(250).then(function () {
            if (turn.needs_reply) { setStatus(status, 'preparing'); return writeReply(question, turn, model, status, signal); }
            removeRow(status);
            var b = botRow();
            b.appendChild(el('div', 't801-bubble', turn.answer || t('found')));
            (turn.results || []).forEach(function (src) { b.appendChild(sourceCard(src, question)); });
            debugBox(b, turn);
            return 'after-answering';
          });
        }
        // Retrieval happened on the server: show its steps, then the passages / the written answer.
        setStatus(status, 'searchingSite');
        return wait(260).then(function () { setStatus(status, 'ranking'); return wait(260); }).then(function () {
          var results = turn.results || [];
          if (!results.length) { removeRow(status); var nb = botRow(); nb.appendChild(el('div', 't801-bubble', t('none'))); debugBox(nb, turn); return 'not-found'; }
          if (!turn.needs_reply) {
            removeRow(status);
            var mood = showAnswer({ found: true, sources: results.slice(0, topK()) }, question);
            debugBox(log.lastChild.querySelector('.t801-bot-body'), turn);
            return mood;
          }
          removeRow(status);
          var first = botRow();
          first.appendChild(el('div', 't801-sources-label', 'Retrieval · top-k=1'));
          first.appendChild(sourceCard(results[0], question));
          log.scrollTop = Math.max(0, first.parentNode.offsetTop - 8);
          var writing = botText(t('generating'));
          writing.classList.add('t801-status');
          return writeReply(question, turn, model, writing, signal);
        });
      });
  }

  function ask(question) {
    question = (question || '').trim();
    if (!question || busy) return;
    busy = true;
    setCover(panel.hidden ? 'portrait' : 'think');   // a new search clears any reaction
    sendBtn.disabled = true;
    input.value = '';
    userText(question);
    var status = botText(t('understanding'));
    status.classList.add('t801-status');
    var model = savedModel() || 'qwen3-1.7b';
    var fast = model === 'retrieval';
    var controller = window.AbortController ? new AbortController() : null;
    var timeout = setTimeout(function () { if (controller) controller.abort(); }, 150000);
    var signal = controller ? controller.signal : undefined;

    askAdaptive(question, model, status, signal)
      .catch(function (err) {
        // Backend without /turn yet (older deploy): the previous always-retrieve flow.
        if (!(err && /HTTP 404/.test(err.message))) throw err;
        setStatus(status, 'searching');
        return fast
          ? postJSON('/ask', { query: question, top_k: topK(), llm: false, adaptive: false }, signal)
              .then(function (data) { removeRow(status); return showAnswer(data, question); })
          : askWithModel(question, model, status, signal);
      })
      .catch(function () { removeRow(status); botText(t('error')); return 'sad'; })
      .then(function (mood) {
        clearTimeout(timeout);
        busy = false;
        sendBtn.disabled = false;
        setCover(mood);              // plays once, then back to ready (open) or the portrait (closed)
        if (!panel.hidden) input.focus();
      });
  }

  // The AI Twin page has the full T-801 chat, so the floating button is not needed there.
  window.T801 = { react: react };
  document.addEventListener('t801:react', function (e) {
    var d = e.detail;
    react(typeof d === 'string' ? d : d && d.reaction);
  });

  // ---- Look and visibility, set in the Control Panel (worker/pages.js "t801", GET/POST /api/settings/t801) ----
  // looks = { web: {style, color}, mobile: {…} } (phones = 640px and narrower); visible = false hides the button
  // for visitors. Cached in localStorage "t801-look" so the button keeps its look before the answer arrives.
  var LOOK_KEY = 't801-look';
  var OWN = ['old', 'copper', 'midnight', 'pearl'];                     // styles with their own colours (the colour is ignored)
  var PANEL = !!window.SITE_PANEL_PREVIEW;
  var phoneMq = window.matchMedia ? matchMedia('(max-width: 640px)') : { matches: false };
  var lookState = null;                           // last state from the server
  var previewSize = null;                         // panel: the size being edited (shown on the button)
  function cachedLook() { try { return JSON.parse(localStorage.getItem(LOOK_KEY) || 'null'); } catch (e) { return null; } }
  function applyLook(st) {
    if (!root || !st) return;
    var size = previewSize || (phoneMq.matches ? 'mobile' : 'web');
    var l = (st.looks && st.looks[size]) || { style: 'old', color: 'blue' };
    var curve = l.style === 'cinema2curve';        // Cinema 2 Curve = Cinema 2 + rounder corners (t801.css)
    if (curve) l = { style: 'cinema2', color: l.color };
    root.setAttribute('data-t8-style', l.style);
    if (curve) root.setAttribute('data-t8-curve', 'on'); else root.removeAttribute('data-t8-curve');
    root.setAttribute('data-t8-color', OWN.indexOf(l.style) >= 0 ? 'own' : l.color);
    var off = st.visible === false;
    root.classList.toggle('t801--off', off && PANEL);
    root.hidden = off && !PANEL;
  }
  function loadLook() {
    applyLook(cachedLook());
    return fetch('/api/settings/t801', { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (st) {
        if (!st || !st.looks) return lookState;
        lookState = st;
        try { localStorage.setItem(LOOK_KEY, JSON.stringify({ looks: st.looks, visible: st.visible })); } catch (e) {}
        applyLook(st);
        return st;
      }, function () { return lookState; });
  }
  if (phoneMq.addEventListener) phoneMq.addEventListener('change', function () { applyLook(lookState || cachedLook()); });

  // ---- Panel only: the chatbot's Control Panel, beside the open chat ----
  var ctl = null;
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function buildControls() {
    var CFG = window.SITE_PANEL || {};
    if (!PANEL || CFG.embed || ctl) return;
    var cat = CFG.catalog || { styles: [], colors: [] };
    ctl = el('aside', 't801-ctl');
    ctl.setAttribute('aria-label', 'T-801 chatbot Control Panel');
    ctl.hidden = true;
    ctl.innerHTML =
      '<div class="t801-ctl-head"><strong>Chatbot Control Panel</strong><small>T-801 on every page</small></div>' +
      '<label class="t801-ctl-switch"><input type="checkbox" class="t801-ctl-vis"><span class="t801-ctl-track" aria-hidden="true"></span><span class="t801-ctl-vis-text"></span></label>' +
      '<div class="t801-ctl-sizes" role="group" aria-label="Size"><button type="button" data-size="web">Website</button><button type="button" data-size="mobile">Mobile</button></div>' +
      '<p class="t801-ctl-label">Style</p><div class="t801-ctl-grid t801-ctl-styles"></div>' +
      '<p class="t801-ctl-label">Colour <small class="t801-ctl-own"></small></p><div class="t801-ctl-grid t801-ctl-colors"></div>' +
      '<p class="t801-ctl-msg" role="status"></p>';
    root.insertBefore(ctl, root.firstChild);
    var size = 'web';
    var msg = ctl.querySelector('.t801-ctl-msg');
    var vis = ctl.querySelector('.t801-ctl-vis');
    function say(t) { msg.textContent = t; }
    function draw() {
      var st = lookState;
      if (!st) { say('Loading…'); return; }
      var cur = st.looks[size];
      vis.checked = st.visible !== false;
      ctl.querySelector('.t801-ctl-vis-text').textContent = vis.checked ? 'Active — shown to visitors' : 'Inactive — hidden from visitors';
      [].forEach.call(ctl.querySelectorAll('[data-size]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.size === size)); });
      var own = OWN.indexOf(cur.style) >= 0;
      ctl.querySelector('.t801-ctl-own').textContent = own ? '(this style keeps its own colours)' : '';
      ctl.querySelector('.t801-ctl-styles').innerHTML = cat.styles.map(function (x) {
        var ok = st.styles.indexOf(x.id) >= 0;
        return '<button type="button" data-style="' + esc(x.id) + '" aria-pressed="' + (x.id === cur.style) + '"' + (ok ? '' : ' disabled title="Not built for the chatbot yet"') + '>' +
          '<i style="background:linear-gradient(135deg,' + esc(x.sw[0]) + ' 50%,' + esc(x.sw[1]) + ' 50%)"></i><span>' + esc(x.name) + '</span></button>';
      }).join('');
      ctl.querySelector('.t801-ctl-colors').innerHTML = cat.colors.filter(function (x) { return x.id !== 'own'; }).map(function (x) {
        var ok = st.colors.indexOf(x.id) >= 0 && !own;
        return '<button type="button" data-color="' + esc(x.id) + '" aria-pressed="' + (!own && x.id === cur.color) + '"' + (ok ? '' : ' disabled') + ' title="' + esc(x.name + ' — ' + x.note) + '">' +
          '<i style="background:linear-gradient(135deg,' + esc(x.sw[0]) + ' 50%,' + esc(x.sw[1]) + ' 50%)"></i><span>' + esc(x.name) + '</span></button>';
      }).join('');
      previewSize = size;
      applyLook(st);
    }
    function send(body, ok) {
      say('Saving…');
      return fetch('/api/settings/t801', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' })
        .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Could not save.'); return d; }); })
        .then(function (d) {
          lookState = d;
          try { localStorage.setItem(LOOK_KEY, JSON.stringify({ looks: d.looks, visible: d.visible })); } catch (e) {}
          draw(); say(ok);
        }, function (err) { draw(); say(err.message); });
    }
    ctl.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button');
      if (!b || b.disabled || !lookState) return;
      var cur = lookState.looks[size];
      if (b.dataset.size) { size = b.dataset.size; draw(); say(''); return; }
      if (b.dataset.style) send({ look: { size: size, style: b.dataset.style, color: cur.color } }, 'Saved: visitors on ' + (size === 'web' ? 'computers' : 'phones') + ' see this style.');
      if (b.dataset.color) send({ look: { size: size, style: cur.style, color: b.dataset.color } }, 'Saved: visitors on ' + (size === 'web' ? 'computers' : 'phones') + ' see this colour.');
    });
    vis.addEventListener('change', function () {
      send({ visible: vis.checked }, vis.checked ? 'The chatbot is shown to visitors.' : 'The chatbot is hidden from visitors (still shown here).');
    });
    lookReady.then(draw);
  }
  var lookReady = null;

  function start() {
    if (document.body.classList.contains('twin-page')) return;
    build();
    lookReady = loadLook();
    if (PANEL) {
      buildControls();
      launcher.addEventListener('click', function () { if (ctl) ctl.hidden = panel.hidden; });
      closeBtn.addEventListener('click', function () { if (ctl) ctl.hidden = true; });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ctl) ctl.hidden = true; });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
