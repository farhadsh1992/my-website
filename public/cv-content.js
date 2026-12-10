// CV content edited in /panel/cv (KV "content:cv" = { hidden: [section ids], text: { <id>: { <lang>|all: text } } }).
// - hidden: sections not shown to visitors (about, experience, skills, languages, education, patents, publications,
//   projects, contacts). They also leave the section bar and the Pages mode (cv-pages.js). The panel shows them dimmed.
// - text: a part's text rewritten in the panel. A part is a piece of text without child elements; its id is a hash
//   of its tag and its English text in cv.html, so editing that text in the HTML drops the change. Translated parts
//   (data-en, data-pt, …) keep one text per language; parts without translations use "all".
// window.cvContent: apply(content, panel), parts(section), idOf(el), lang(), sections(), originals.
(() => {
  const SECTIONS = [...document.querySelectorAll('.cv-content .cv-section[id], .cv-content > .cv-sidebar')];
  const keyOf = (sec) => sec.id || 'contacts';
  const LANGS = ['en', 'pt', 'nl', 'de', 'fr', 'it', 'es'];
  const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const SKIP = 'button, svg, script, style, .cv-hl-toggle, .cvp-secbar, img, input, select, textarea';

  // every text part of a section, read once now, before site.js translates or anything is edited
  const ID = new WeakMap(), ORIG = new WeakMap(), BY_ID = new Map(), PARTS = new Map();
  SECTIONS.forEach(sec => {
    const list = [];
    sec.querySelectorAll('*').forEach(el => {
      if (el.children.length || el.closest(SKIP) || !el.textContent.trim()) return;
      const en = el.getAttribute('data-en') || el.textContent.replace(/\s+/g, ' ').trim();
      const id = hash(el.tagName + '|' + en);
      const orig = {};
      if (el.hasAttribute('data-en')) LANGS.forEach(l => { orig[l] = el.getAttribute('data-' + l) || el.getAttribute('data-en'); });
      else orig.all = el.textContent;
      ID.set(el, id); ORIG.set(el, orig);
      if (!BY_ID.has(id)) BY_ID.set(id, []);
      BY_ID.get(id).push(el);
      list.push(el);
    });
    PARTS.set(sec, list);
  });

  const lang = () => { const l = document.documentElement.getAttribute('lang'); return LANGS.includes(l) ? l : 'en'; };

  // put a part's text back to cv.html's, then lay a saved change over it
  function setText(el, change) {
    const orig = ORIG.get(el);
    if (orig.all !== undefined) { el.textContent = change && typeof change.all === 'string' ? change.all : orig.all; return; }
    LANGS.forEach(l => el.setAttribute('data-' + l, change && typeof change[l] === 'string' ? change[l] : orig[l]));
    el.textContent = el.getAttribute('data-' + lang()) || el.getAttribute('data-en');
  }

  let current = { hidden: [], text: {} };
  function apply(content, panel) {
    current = { hidden: Array.isArray(content && content.hidden) ? content.hidden : [], text: (content && content.text) || {} };
    BY_ID.forEach((els, id) => els.forEach(el => setText(el, current.text[id])));
    SECTIONS.forEach(sec => {
      const off = current.hidden.includes(keyOf(sec));
      sec.classList.toggle('cv-off', off && !panel);       // visitors: not shown
      sec.classList.toggle('cv-off-panel', off && !!panel); // panel: dimmed, marked "hidden"
      if (sec.id) document.querySelectorAll('.section-nav a[href="#' + sec.id + '"]').forEach(a => a.classList.toggle('cv-off', off && !panel));
    });
    if (window.cvPages && window.cvPages.refresh) window.cvPages.refresh();
    if (window.cvFocus) window.cvFocus.refresh();
  }

  window.cvContent = {
    apply,
    current: () => current,
    sections: () => SECTIONS.map(sec => ({ el: sec, key: keyOf(sec) })),
    parts: (sec) => PARTS.get(sec) || [],
    idOf: (el) => ID.get(el),
    original: (el) => ORIG.get(el),
    lang,
  };

  // first paint: the content cached from the last visit; the live one follows from /api/settings/cv (cv.html head)
  if (window.SITE_PANEL_PREVIEW && window.SiteLook) {
    // panel and its phone frame: hidden sections dimmed, edits shown
    window.SiteLook.ready.then(d => { if (d && d.content) apply(d.content, true); });
  } else {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem('cv-content-live') || 'null'); } catch (e) {}
    const c = window.CV_CONTENT || cached;
    if (c) apply(c, false);
  }
})();
