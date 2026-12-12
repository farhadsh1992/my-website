// Phones (body.cv-m): the contact buttons of the CV's profile card, and the Download CV icon button, grow like honey and show their name while a finger
// or the mouse stays on them (CSS: cv-styles/honey-buttons.css). A short tap still opens the link; a hold longer than
// half a second only shows the name (the link does not open, no long-press menu).
(() => {
  const links = [...document.querySelectorAll('.cv-header .profile-links a, .cv-header .js-cv-print')];
  // Download CV: its name for the honey pill, kept in step with the button's text (site.js translates it)
  document.querySelectorAll('.cv-header .js-cv-print').forEach(b => {
    const sync = () => { const t = b.textContent.trim(); if (b.getAttribute('data-hn-label') !== t) b.setAttribute('data-hn-label', t); if (!b.hasAttribute('aria-label') || b.getAttribute('aria-label') !== t) b.setAttribute('aria-label', t); };
    sync();
    new MutationObserver(sync).observe(b, { childList: true, characterData: true, subtree: true });
  });
  if (!links.length) return;
  const phone = () => document.body.classList.contains('cv-m');
  // Download CV on phones: the same look as the contact buttons of the style shown (background, colour, border,
  // corners, size, icon size), copied from them into --dl-* (honey-buttons.css)
  const dl = document.querySelector('.cv-header .js-cv-print');
  const contacts = [...document.querySelectorAll('.cv-header .profile-links a')];
  function matchDl() {
    if (!dl || !contacts.length) return;
    const keys = ['--dl-bg', '--dl-img', '--dl-ink', '--dl-border', '--dl-r', '--dl-w', '--dl-h', '--dl-shadow', '--dl-blur', '--dl-icon'];
    keys.forEach(k => dl.style.removeProperty(k));
    if (!phone()) return;
    const a = contacts[Math.min(1, contacts.length - 1)];          // a middle one: its own border, not the row's ends
    const c = getComputedStyle(a), first = getComputedStyle(contacts[0]);
    const r = a.getBoundingClientRect(), svg = a.querySelector('svg');
    const radius = [first.borderTopLeftRadius, first.borderBottomLeftRadius, c.borderTopLeftRadius].map(parseFloat).reduce((m, v) => Math.max(m, v || 0), 0);
    // border: the first button's top edge (the lines between joined buttons are not a border of the button)
    const has = (x) => x.borderTopWidth !== '0px' && x.borderTopStyle !== 'none';
    const row = getComputedStyle(contacts[0].parentElement);
    const around = (x) => ['Top', 'Right', 'Bottom', 'Left'].every(k => x['border' + k + 'Width'] !== '0px' && x['border' + k + 'Style'] !== 'none');
    const edge = has(first) ? first : around(row) ? row : null;   // Swiss draws the outline on the row (all four sides; Arctic's top line is a divider)
    dl.style.setProperty('--dl-bg', c.backgroundColor);
    dl.style.setProperty('--dl-img', c.backgroundImage);
    dl.style.setProperty('--dl-ink', c.color);
    dl.style.setProperty('--dl-border', edge ? `${edge.borderTopWidth} ${edge.borderTopStyle} ${edge.borderTopColor}` : '0');
    dl.style.setProperty('--dl-r', radius + 'px');
    if (r.width && r.height) { dl.style.setProperty('--dl-w', Math.round(Math.min(r.width, 64)) + 'px'); dl.style.setProperty('--dl-h', Math.round(r.height) + 'px'); }
    dl.style.setProperty('--dl-shadow', c.boxShadow);
    if (c.backdropFilter && c.backdropFilter !== 'none') dl.style.setProperty('--dl-blur', c.backdropFilter);
    if (svg) { const w = svg.getBoundingClientRect().width; if (w) dl.style.setProperty('--dl-icon', Math.round(w) + 'px'); }
  }
  let mT = 0;
  const rematch = () => { clearTimeout(mT); mT = setTimeout(matchDl, 80); };
  new MutationObserver(rematch).observe(document.documentElement, { attributes: true, attributeFilter: ['data-cv-layout', 'data-cv-accent', 'data-theme', 'data-site-style', 'data-site-color', 'data-site-curve'] });
  new MutationObserver(rematch).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  addEventListener('load', matchDl);
  matchDl();
  const timers = new WeakMap();
  const open = (a) => {
    if (!phone()) return;
    clearTimeout(timers.get(a));
    links.forEach(b => { if (b !== a && b.classList.contains('is-honey')) close(b, 0); });
    a.classList.remove('is-honey-out');
    if (a.matches('.js-cv-print')) {
      // grow towards the side with room: left when the button is on the right of the card, else right
      const card = a.closest('.cv-header') || document.body, c = card.getBoundingClientRect(), r = a.getBoundingClientRect();
      a.classList.toggle('hn-right', r.left + r.width / 2 < c.left + c.width / 2);
    }
    a.classList.add('is-honey');
  };
  const close = (a, wait) => {
    clearTimeout(timers.get(a));
    timers.set(a, setTimeout(() => {
      if (!a.classList.contains('is-honey')) return;
      a.classList.remove('is-honey');
      a.classList.add('is-honey-out');
      timers.set(a, setTimeout(() => a.classList.remove('is-honey-out'), 340));
    }, wait));
  };
  links.forEach(a => {
    let down = 0, held = false;
    a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') open(a); });
    a.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') close(a, 120); });
    a.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { down = Date.now(); held = false; open(a); } });
    a.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') { held = Date.now() - down > 500; close(a, 1100); } });
    a.addEventListener('pointercancel', () => close(a, 600));
    a.addEventListener('contextmenu', (e) => { if (phone()) e.preventDefault(); });
    // capture: runs before the button's own click handler (Download CV), so a long hold does nothing but show the name
    a.addEventListener('click', (e) => { if (held && phone()) { e.preventDefault(); e.stopImmediatePropagation(); held = false; } }, true);
  });
})();
