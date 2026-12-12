/* T-802 project popup (My Projects page): the "Workflow of the RAG agent" graph from the app's
   Settings → Workflow tab (T802 src/ui/graph.js), drawn as a static SVG. Click a node to read what it
   does in the panel under the graph. Keep NODES / EDGES in step with the app when its workflow changes. */
(function () {
  var W = 1240, HGT = 840, NW = 124, NH = 52, BUS = 800, RETRY = 850;

  var NODES = {
    question: { x: 70, y: 115, label: 'Question', sub: 'you ask', info: 'Your message, plus the last turns of the chat for follow-ups.' },
    intent:   { x: 70, y: 250, label: 'Intent router', sub: 'rules · context', info: 'Whole-message rules first, then the selected model for ambiguous requests. Invalid classifications ask for clarification.' },
    retrieval:{ x: 205, y: 250, label: 'Retrieval gate', sub: 'evidence needed?', info: 'Only evidence requests can start the source router, embeddings and adaptive search. Each part of a mixed question is checked separately.' },
    utility:  { x: 70, y: 420, label: 'Local reply', sub: 'identity · utilities', info: 'Assistant configuration, date, time zones, arithmetic and conversions run without a model or search.' },
    router:   { x: 205, y: 115, label: 'Source router', sub: 'plan sources', info: 'For questions: decides which sources they need. Words like “latest”, “news” or a year ask for the web; “my files”, “downloads” for the device; “how many”, “total”, “average” for SQL over your tables. In Hybrid mode only the knowledge base is used.' },
    embed:    { x: 350, y: 115, label: 'Embed', sub: 'MiniLM-L12 · 384d', info: 'The question becomes a 384-dimension vector with paraphrase-multilingual-MiniLM-L12-v2, on the device (the same model as the website index).' },
    keyword:  { x: 350, y: 250, label: 'Keyword', sub: 'BM25', info: 'BM25 over every passage’s title and text: rewards rare words of the question that appear often in a passage.' },
    semantic: { x: 500, y: 115, label: 'Semantic', sub: 'cosine · vectors', info: 'Cosine similarity between the question vector and every ~450-character window vector in SQLite; best window per passage.' },
    fusion:   { x: 500, y: 250, label: 'Fusion', sub: 'RRF k=60', info: 'Reciprocal Rank Fusion: score = Σ 1/(60 + rank) over the keyword and semantic rankings.' },
    gate:     { x: 645, y: 250, label: 'Relevance', sub: 'cosine gates', info: 'Keeps a passage only if it is close in meaning (cosine ≥ 0.33) or a strong keyword match (most of the question’s words) with cosine ≥ 0.25.' },
    grade:    { x: 790, y: 250, label: 'Grade / Plan', sub: 'enough? · LLM plan', info: 'Is the local evidence strong enough? With a model and Agentic planning on, the model decides: it reads the question, the chat and the best passages, says whether that is enough, picks the tools (knowledge base again, web, device, MCP, SQL) and writes a standalone search query. Without a model, fixed rules decide.' },
    rewrite:  { x: 790, y: 395, label: 'Rewrite', sub: 'LLM query', info: 'The language model turns the question (and the chat so far) into a short search query. Without a model, the keywords are used.' },
    web:      { x: 940, y: 340, label: 'Web', sub: 'search + read', info: 'Searches the internet (DuckDuckGo, SearXNG, Brave or Wikipedia) and reads the top pages. Pages are untrusted data: instructions inside them are ignored.' },
    device:   { x: 940, y: 410, label: 'Device', sub: 'files by name', info: 'Finds files on the computer whose names match the query (Documents, Desktop, Downloads or chosen folders) and reads them.' },
    mcp:      { x: 940, y: 480, label: 'MCP', sub: 'tool servers', info: 'Calls the search tool of each enabled MCP server (e.g. the farhadshad.com MCP) and uses its results as passages. Tools switched off in Settings → MCP are not called.' },
    sql:      { x: 940, y: 550, label: 'SQL', sub: 'tables · LLM', info: 'The model writes a read-only SQLite query over the tables made from your spreadsheets; the result becomes a passage.' },
    calendar: { x: 940, y: 620, label: 'Calendar', sub: 'this device', info: 'Reads the events in the days the question is about from every calendar on the Mac or iPhone (iCloud, Google, Outlook). Used whenever a question is about your schedule, in every mode.' },
    mail:     { x: 940, y: 690, label: 'Mail', sub: 'Gmail · Outlook', info: 'Searches your connected Gmail and Outlook mailboxes and uses the matching messages as passages. Used whenever a question is about your mail.' },
    merge:    { x: 940, y: 250, label: 'Merge', sub: 'score + RRF', info: 'New passages are scored against the question (cosine), weak ones dropped, and all sources are fused into one ranking.' },
    generate: { x: 1085, y: 250, label: 'Generate', sub: 'LLM · cites [n]', info: 'The chosen language model writes the answer from the numbered passages only, citing them.' },
    check:    { x: 1085, y: 395, label: 'Self-check', sub: 'not found?', info: 'If the answer says “not found”, try the sources not used yet once, then answer again.' },
    direct:   { x: 205, y: 420, label: 'Direct LLM', sub: 'chat · text · history', info: 'Conversation, general knowledge, follow-ups and transformations of text you gave (translate, proofread, shorten, change the tone): the model only, no retrieval and no tools. The text is treated as content, so “send an email…” inside it is translated, never done.' },
    draft:    { x: 340, y: 420, label: 'Draft card', sub: 'email · event', info: 'A request to write an email or add a calendar event: the model prepares it as an editable card. Nothing is created or sent until you press its button.' },
    plan:     { x: 475, y: 420, label: 'Planner', sub: 'DAG · arguments', info: 'Turns the request into a plan of steps with dependencies (“summarise this PDF and send it to Sara on Telegram” = two steps, the second waits for the first). Arguments come from rules first, then the model; every plan is saved, so an approved step never runs twice.' },
    scheduler:{ x: 610, y: 420, label: 'Scheduler', sub: 'reminders · jobs', info: 'Reminders, recurring agent jobs, website monitors, file watches and event triggers. They run while the app is open, wait while a chat answer is being written, and use the same registry and permissions as chat requests.' },
    tools:    { x: 475, y: 540, label: 'Tool registry', sub: 'check · permit', info: 'Every tool call goes through the central registry: the arguments are checked against the tool’s schema, its authentication and the autonomy level are applied, duplicate actions are refused, and the call is written to the execution history.' },
    approval: { x: 610, y: 540, label: 'Approval', sub: 'card · you decide', info: 'Steps that send, change or delete something stop here as a card in the chat with a preview and editable fields. Nothing happens until you press “Approve & run”; “Decline” cancels the step.' },
    run:      { x: 475, y: 660, label: 'Run tool', sub: 'connectors · MCP', info: 'The tool runs with its timeout (reads are retried, writes never): Telegram, Pushover, files and documents, links (SSRF-safe fetch), system status, contacts and memory, the RAG agent itself, or a tool of an MCP server. Its result feeds the next steps of the plan.' },
    answer:   { x: 1170, y: BUS, label: 'Answer', sub: '+ sources · cards', info: 'The answer with its sources (web pages, files, website pages), or the result of the tool agents with any cards that wait for you.' }
  };

  var EDGES = [
    ['question', 'intent'], ['intent', 'retrieval'], ['retrieval', 'router'], ['retrieval', 'utility'], ['retrieval', 'direct'], ['retrieval', 'draft'], ['retrieval', 'plan', '', 'down'],
    ['router', 'embed'], ['router', 'keyword'], ['embed', 'semantic'],
    ['keyword', 'fusion'], ['semantic', 'fusion'], ['fusion', 'gate'], ['gate', 'grade'],
    ['grade', 'merge', 'enough'], ['grade', 'rewrite', 'not enough'], ['grade', 'sql', '', 'curve'], ['grade', 'calendar', '', 'curve'], ['grade', 'mail', '', 'curve'],
    ['rewrite', 'web'], ['rewrite', 'device'], ['rewrite', 'mcp'],
    ['web', 'merge'], ['device', 'merge'], ['mcp', 'merge'], ['sql', 'merge'], ['calendar', 'merge'], ['mail', 'merge'],
    ['merge', 'generate'], ['generate', 'check'], ['check', 'rewrite', 'retry when “not found”', 'dashed'], ['generate', 'answer', '', 'curve2'], ['check', 'answer'],
    ['plan', 'tools'], ['scheduler', 'tools'], ['tools', 'approval'], ['tools', 'run'], ['approval', 'run'],
    ['utility', 'answer', '', 'bus'], ['direct', 'answer', '', 'bus'], ['draft', 'answer', '', 'bus'], ['run', 'answer', '', 'bus']
  ];

  var NS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, text) {
    var el = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
    if (text != null) el.textContent = text;
    return el;
  }

  function edgePath(a, b, kind) {
    var A = NODES[a], B = NODES[b];
    if (kind === 'curve') return 'M' + (A.x - NW / 2 + 12) + ',' + (A.y + NH / 2) + ' C' + (A.x - 95) + ',' + (A.y + 140) + ' ' + (A.x - 95) + ',' + B.y + ' ' + (B.x - NW / 2) + ',' + B.y;
    if (kind === 'curve2') return 'M' + (A.x + NW / 2) + ',' + A.y + ' C' + (W - 14) + ',' + A.y + ' ' + (W - 14) + ',' + (B.y - 90) + ' ' + (B.x + 30) + ',' + (B.y - NH / 2);
    if (kind === 'dashed') return 'M' + A.x + ',' + (A.y + NH / 2) + ' C' + A.x + ',' + RETRY + ' ' + B.x + ',' + RETRY + ' ' + B.x + ',' + (B.y + NH / 2);
    if (kind === 'bus') return 'M' + A.x + ',' + (A.y + NH / 2) + ' C' + A.x + ',' + BUS + ' ' + A.x + ',' + BUS + ' ' + (A.x + 30) + ',' + BUS + ' L' + (B.x - NW / 2) + ',' + B.y;
    if (kind === 'down') return 'M' + A.x + ',' + (A.y + NH / 2) + ' C' + A.x + ',' + (A.y + 100) + ' ' + B.x + ',' + (A.y + 70) + ' ' + B.x + ',' + (B.y - NH / 2);
    var dx = B.x - A.x, dy = B.y - A.y, x1, y1, x2, y2;
    if (Math.abs(dx) >= Math.abs(dy) * 1.2) {
      x1 = A.x + Math.sign(dx) * NW / 2; y1 = A.y; x2 = B.x - Math.sign(dx) * NW / 2; y2 = B.y;
      var mx = (x1 + x2) / 2;
      return 'M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + x2 + ',' + y2;
    }
    x1 = A.x; y1 = A.y + Math.sign(dy) * NH / 2; x2 = B.x; y2 = B.y - Math.sign(dy) * NH / 2;
    var my = (y1 + y2) / 2;
    return 'M' + x1 + ',' + y1 + ' C' + x1 + ',' + my + ' ' + x2 + ',' + my + ' ' + x2 + ',' + y2;
  }

  function render(container) {
    container.textContent = '';
    var head = document.createElement('div');
    head.className = 'wf-head';
    head.innerHTML = '<strong>Workflow of the RAG agent</strong><span>From Settings → Workflow in the T-802 app. Every message passes the intent router first. The retrieval gate sends only evidence questions down the RAG path (top); identity and utilities get a local reply, conversation and text work go to the Direct LLM, and tasks to the tool agents (bottom left: plan → registry → your approval → run).</span>';

    var wrap = document.createElement('div');
    wrap.className = 'wf-wrap';
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + HGT, class: 'wf-svg', role: 'img', 'aria-label': 'T-802 workflow: intent router, RAG agent and tool agents' });
    var defs = s('defs', {});
    [['wf-arrow', 'wf-arrowhead'], ['wf-arrow-on', 'wf-arrowhead is-on']].forEach(function (m) {
      var marker = s('marker', { id: m[0], viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
      marker.appendChild(s('path', { d: 'M0,0 L10,5 L0,10 z', class: m[1] }));
      defs.appendChild(marker);
    });
    svg.appendChild(defs);

    svg.appendChild(s('rect', { x: 278, y: 62, width: 440, height: 230, rx: 16, class: 'wf-group' }));
    svg.appendChild(s('text', { x: 292, y: 284, class: 'wf-group-label' }, 'HYBRID RAG · local SQLite knowledge base'));
    svg.appendChild(s('rect', { x: 690, y: 315, width: 326, height: 275, rx: 16, class: 'wf-group wf-group--active' }));
    svg.appendChild(s('text', { x: 704, y: 580, class: 'wf-group-label' }, 'ACTIVE RAG · tools'));
    svg.appendChild(s('rect', { x: 135, y: 340, width: 548, height: 400, rx: 16, class: 'wf-group wf-group--agents' }));
    svg.appendChild(s('text', { x: 672, y: 730, class: 'wf-group-label', 'text-anchor': 'end' }, 'TOOL AGENTS · plans'));

    EDGES.forEach(function (e) {
      var a = e[0], b = e[1], label = e[2], kind = e[3];
      svg.appendChild(s('path', { d: edgePath(a, b, kind), class: 'wf-edge' + (kind === 'dashed' ? ' is-dashed' : ''), 'data-edge': a + '>' + b, 'marker-end': 'url(#wf-arrow)' }));
      if (label) {
        var A = NODES[a], B = NODES[b];
        var tx = kind === 'dashed' ? (A.x + B.x) / 2 : A.x === B.x ? A.x + 8 : (A.x + B.x) / 2 + (A.y === B.y ? 0 : 8);
        var ty = kind === 'dashed' ? RETRY - 92 : A.x === B.x ? (A.y + B.y) / 2 + 4 : A.y === B.y ? A.y - NH / 2 - 6 : (A.y + B.y) / 2 + 4;
        svg.appendChild(s('text', { x: tx, y: ty, class: 'wf-edge-label', 'text-anchor': A.y === B.y ? 'middle' : 'start' }, label));
      }
    });

    var info = document.createElement('div');
    info.className = 'wf-info';
    info.setAttribute('aria-live', 'polite');
    info.innerHTML = '<p class="wf-hint">Click a node to see what it does.</p>';

    function select(id) {
      var n = NODES[id];
      svg.querySelectorAll('.wf-node').forEach(function (g) { g.classList.toggle('is-selected', g.getAttribute('data-node') === id); });
      svg.querySelectorAll('.wf-edge').forEach(function (p) {
        var ab = p.getAttribute('data-edge').split('>');
        var on = ab[0] === id || ab[1] === id;
        p.classList.toggle('is-on', on);
        p.setAttribute('marker-end', on ? 'url(#wf-arrow-on)' : 'url(#wf-arrow)');
      });
      info.textContent = '';
      var t = document.createElement('strong');
      t.textContent = n.label + ' · ' + n.sub;
      var p = document.createElement('p');
      p.textContent = n.info;
      info.appendChild(t);
      info.appendChild(p);
    }

    Object.keys(NODES).forEach(function (id) {
      var n = NODES[id];
      var g = s('g', { class: 'wf-node', 'data-node': id, tabindex: 0, role: 'button', 'aria-label': n.label + ': ' + n.sub });
      g.appendChild(s('rect', { x: n.x - NW / 2, y: n.y - NH / 2, width: NW, height: NH, rx: 12 }));
      g.appendChild(s('text', { x: n.x, y: n.y - 3, class: 'wf-label', 'text-anchor': 'middle' }, n.label));
      g.appendChild(s('text', { x: n.x, y: n.y + 14, class: 'wf-sub', 'text-anchor': 'middle' }, n.sub));
      g.addEventListener('click', function () { select(id); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(id); } });
      svg.appendChild(g);
    });

    wrap.appendChild(svg);
    container.appendChild(head);
    container.appendChild(wrap);
    container.appendChild(info);
  }

  window.T802Graph = { render: render };
})();
