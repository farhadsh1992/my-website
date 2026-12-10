// Researcher content edited in /panel/researcher (KV "content:researcher", worker/site_settings.js):
// { hidden: [section keys], text: { <id>: { <lang>|all: text } }, rows: { removed: [row ids], added: [{ area, date, focus, work }] } }
// - sections: hero (top with the photo), areas (Main research areas), research (Papers). Hidden ones are not shown
//   to visitors and are dimmed in the panel.
// - text: like the CV (cv-content.js): a part = a piece of text without child elements, id = hash of its tag and
//   English text in researcher.html; translated parts keep one text per language, others "all".
// - rows: the Main research areas table. removed = ids of rows written in researcher.html (hash of the area name),
//   added = rows written in the panel (plain text, the same in every language).
// The Papers rows are not here: they are the list of /api/research (worker/research.js), edited in the panel too.
// window.pfContent: apply(content, panel), sections(), parts(sec), idOf(el), original(el), lang(), areaRows(), rowId(tr).
(() => {
  const hero = document.querySelector('.research-hero');
  if (!hero) return;
  const SECTIONS = [[hero, 'hero'], [document.getElementById('areas'), 'areas'], [document.getElementById('research'), 'research']].filter(s => s[0]);
  const LANGS = ['en', 'pt', 'nl', 'de', 'fr', 'it', 'es'];
  const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  // Papers rows are dynamic (portfolio.js), cell labels are copies of the headers, added rows are the panel's own
  const SKIP = 'button, svg, script, style, img, input, select, textarea, .cvp-secbar, .port-cell-label, #research tbody, tr[data-added], .port-results, [data-research-empty]';

  const ID = new WeakMap(), ORIG = new WeakMap(), BY_ID = new Map(), PARTS = new Map();
  SECTIONS.forEach(([sec]) => {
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

  // rows of the Main research areas table written in researcher.html, keyed by the hash of the area's English name
  const areasBody = document.querySelector('#areas tbody');
  const ROW_ID = new WeakMap();
  const STATIC_ROWS = areasBody ? [...areasBody.rows] : [];
  STATIC_ROWS.forEach(tr => {
    const name = tr.querySelector('th strong');
    ROW_ID.set(tr, hash('area|' + (name ? name.getAttribute('data-en') || name.textContent.trim() : tr.textContent.trim())));
  });
  const heads = [...document.querySelectorAll('#areas thead th span[data-en]')];

  const lang = () => { const l = document.documentElement.getAttribute('lang'); return LANGS.includes(l) ? l : 'en'; };
  function setText(el, change) {
    const orig = ORIG.get(el);
    if (orig.all !== undefined) { el.textContent = change && typeof change.all === 'string' ? change.all : orig.all; return; }
    LANGS.forEach(l => el.setAttribute('data-' + l, change && typeof change[l] === 'string' ? change[l] : orig[l]));
    el.textContent = el.getAttribute('data-' + lang()) || el.getAttribute('data-en');
  }
  function label(i) {
    if (!heads[i]) return '';
    const l = heads[i].cloneNode(true);
    l.className = 'port-cell-label';
    l.setAttribute('aria-hidden', 'true');
    return l.outerHTML;
  }
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // a row written in the panel; data-f names the field each editable piece holds
  function addedRow(r) {
    const tr = document.createElement('tr');
    tr.setAttribute('data-added', '');
    tr.innerHTML = '<th scope="row"><strong data-f="area">' + esc(r.area) + '</strong><span class="port-research-meta" data-f="date">' + esc(r.date) + '</span></th>' +
      '<td>' + label(1) + '<span data-f="focus">' + esc(r.focus) + '</span></td>' +
      '<td>' + label(2) + '<span class="port-area-line" data-f="work">' + esc(r.work) + '</span></td>';
    return tr;
  }

  let current = { hidden: [], text: {}, rows: { removed: [], added: [] } };
  function apply(content, panel) {
    const rows = (content && content.rows) || {};
    current = {
      hidden: Array.isArray(content && content.hidden) ? content.hidden : [],
      text: (content && content.text) || {},
      rows: { removed: Array.isArray(rows.removed) ? rows.removed : [], added: Array.isArray(rows.added) ? rows.added : [] },
    };
    BY_ID.forEach((els, id) => els.forEach(el => setText(el, current.text[id])));
    SECTIONS.forEach(([sec, key]) => {
      const off = current.hidden.includes(key);
      sec.classList.toggle('pf-off', off && !panel);
      sec.classList.toggle('pf-off-panel', off && !!panel);
    });
    if (areasBody) {
      STATIC_ROWS.forEach(tr => {
        const gone = current.rows.removed.includes(ROW_ID.get(tr));
        tr.hidden = gone && !panel;
        tr.classList.toggle('pf-row-off', gone && !!panel);
      });
      areasBody.querySelectorAll('tr[data-added]').forEach(tr => tr.remove());
      current.rows.added.forEach(r => areasBody.appendChild(addedRow(r)));
    }
    // the hero CTA leads to the first table that is shown
    const cta = hero.querySelector('.port-cta[href^="#"]');
    if (cta) cta.setAttribute('href', current.hidden.includes('areas') && !panel ? '#research' : '#areas');
  }

  window.pfContent = {
    apply,
    current: () => current,
    sections: () => SECTIONS.map(([el, key]) => ({ el, key })),
    parts: sec => PARTS.get(sec) || [],
    idOf: el => ID.get(el),
    original: el => ORIG.get(el),
    lang,
    areaRows: () => (areasBody ? [...areasBody.rows] : []),
    rowId: tr => ROW_ID.get(tr),
    addedRow,
  };

  if (window.SITE_PANEL_PREVIEW) return; // the panel applies it (site-panel.js) once it has the live settings
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem('researcher-content-live') || 'null'); } catch (e) {}
  if (cached) apply(cached, false);
  if (window.SiteLook && window.SiteLook.ready) {
    window.SiteLook.ready.then(d => {
      if (!d || !d.content) return;
      try { localStorage.setItem('researcher-content-live', JSON.stringify(d.content)); } catch (e) {}
      apply(d.content, false);
    }, () => {});
  }
})();
