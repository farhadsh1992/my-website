// CV section menu on phones (≤640px, body.cv-m), in every CV style: a bar that stays at the top over the sections.
// Centre: a wheel ("ring") of section names, the current one in the middle and its neighbours rolling away above and
// below (at rest only the current name with ▲ ▼ arrows; the neighbours' names show while the bar is held and big); drag or swipe it up and down (or use the mouse wheel) to move to another section, tap a neighbour to step
// to it. Right: ☰ opens the list of all sections. Works with Scroll and Pages (cv-pages.js) and skips sections hidden
// by cv-content.js. Switched on/off for visitors in /panel/cv (KV "mnav:cv", html[data-cv-mnav="off"]).
// window.cvMnav.set(true|false) applies the choice.
(() => {
  const root = document.documentElement;
  const nav = document.querySelector('.section-nav');
  const content = document.querySelector('.cv-content');
  if (!nav || !content) return;
  const ICONS = { about: '◎', experience: '▣', skills: '⌘', languages: '文', education: '◇', patents: '✧', publications: '▤', projects: '◈', contacts: '✉' };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 640px)');

  // the sections, in the order a phone shows them (Contacts last)
  const all = [...nav.querySelectorAll('a[href^="#"]')].map(a => {
    const el = document.getElementById(a.getAttribute('href').slice(1));
    return el && { id: el.id, el, name: () => a.textContent.trim() };
  }).filter(Boolean);
  const side = content.querySelector(':scope > .cv-sidebar');
  const sideH = side && side.querySelector('h2');
  if (side && sideH) all.push({ id: 'contacts', el: side, name: () => sideH.textContent.trim() });
  let list = all;
  const refreshList = () => { list = all.filter(s => !s.el.classList.contains('cv-off')); };

  // ---- markup ----
  const bar = document.createElement('div');
  bar.className = 'cv-mnav';
  bar.innerHTML =
    '<div class="cv-mnav-drum" role="slider" tabindex="0" aria-orientation="vertical"><div class="cv-mnav-ring"></div>' +
      '<span class="cv-mnav-arrow cv-mnav-up" aria-hidden="true"></span><span class="cv-mnav-arrow cv-mnav-down" aria-hidden="true"></span></div>' +
    '<button type="button" class="cv-mnav-burger" aria-expanded="false" aria-haspopup="true"><span></span><span></span><span></span></button>' +
    '<div class="cv-mnav-list" role="menu" hidden></div>';
  content.before(bar);
  const drum = bar.querySelector('.cv-mnav-drum');
  const ring = bar.querySelector('.cv-mnav-ring');
  const burger = bar.querySelector('.cv-mnav-burger');
  const menu = bar.querySelector('.cv-mnav-list');
  // labels for screen readers, in the seven site languages (kept here: site.js would overwrite data-en elements' text)
  const WORDS = {
    drum: { en: 'Sections: drag up or down', pt: 'Secções: arraste para cima ou para baixo', nl: 'Secties: sleep omhoog of omlaag',
      de: 'Abschnitte: nach oben oder unten ziehen', fr: 'Sections : faites glisser vers le haut ou le bas', it: 'Sezioni: trascina su o giù', es: 'Secciones: arrastra arriba o abajo' },
    all: { en: 'All sections', pt: 'Todas as secções', nl: 'Alle secties', de: 'Alle Abschnitte', fr: 'Toutes les sections', it: 'Tutte le sezioni', es: 'Todas las secciones' },
  };
  const say = (k) => { const l = (root.getAttribute('lang') || 'en').slice(0, 2); return WORDS[k][l] || WORDS[k].en; };

  // ---- the wheel ----
  const STEP = 40;          // degrees between two names on the ring
  // ring radius follows the wheel's height: small at rest, bigger while a finger or the mouse is on the bar
  let R = 13;
  const sizeRing = () => { R = Math.max(10, drum.clientHeight * .47); ring.style.transform = `translateZ(${-R}px)`; };
  const PX = 20;            // finger travel per section, px
  let pos = 0;              // ring position (float; index = pos mod n)
  let anim = 0, busyUntil = 0;
  const n = () => list.length || 1;
  const mod = (i) => ((Math.round(i) % n()) + n()) % n();
  const cur = () => list[mod(pos)];

  function build() {
    refreshList();
    ring.replaceChildren(...list.map((s, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cv-mnav-item'; b.tabIndex = -1; b.dataset.i = i;
      b.textContent = s.name();
      return b;
    }));
    menu.replaceChildren(...list.map((s, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cv-mnav-opt'; b.setAttribute('role', 'menuitem'); b.dataset.i = i;
      const ic = document.createElement('span'); ic.className = 'cv-mnav-opt-icon'; ic.setAttribute('aria-hidden', 'true'); ic.textContent = ICONS[s.id] || '•';
      const t = document.createElement('span'); t.textContent = s.name();
      b.append(ic, t);
      return b;
    }));
    paint();
  }
  function paint() {
    sizeRing();
    const N = n();
    [...ring.children].forEach((b, i) => {
      let d = i - pos;
      d -= Math.round(d / N) * N;          // shortest way round the ring
      const a = d * STEP;
      const far = Math.abs(a) >= 88;
      b.style.transform = `translate(-50%, -50%) rotateX(${-a}deg) translateZ(${R}px)`;
      b.style.opacity = far ? 0 : Math.max(0, Math.cos(a * Math.PI / 180)) ** 1.6;
      b.style.visibility = far ? 'hidden' : '';
      b.classList.toggle('is-cur', Math.abs(d) < .5);
    });
    const c = cur();
    if (!c) return;
    drum.setAttribute('aria-label', say('drum'));
    drum.setAttribute('aria-valuetext', c.name());
    burger.setAttribute('aria-label', say('all'));
    [...menu.children].forEach((b, i) => b.classList.toggle('is-cur', i === mod(pos)));
  }
  // roll the ring to `to` (float), then call done
  function roll(to, done) {
    cancelAnimationFrame(anim);
    const from = pos, t0 = performance.now(), ms = still.matches ? 0 : Math.min(520, 220 + Math.abs(to - from) * 90);
    const step = (t) => {
      const k = ms ? Math.min(1, (t - t0) / ms) : 1;
      pos = from + (to - from) * (1 - (1 - k) ** 3);
      paint();
      if (k < 1) anim = requestAnimationFrame(step); else { pos = to; paint(); done && done(); }
    };
    anim = requestAnimationFrame(step);
  }

  // ---- going to a section ----
  const barH = () => bar.getBoundingClientRect().height + (parseFloat(getComputedStyle(bar).top) || 0) + 10;
  function open(s) {
    if (!s) return;
    busyUntil = Date.now() + 900;
    if (root.getAttribute('data-cv-nav') === 'pages') {
      // Pages mode turns to the page (Contacts shares About's page)
      const id = s.id === 'contacts' ? 'about' : s.id;
      if (location.hash !== '#' + id) location.hash = '#' + id;
      else if (s.id === 'contacts') side.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' });
      return;
    }
    const d = s.el.querySelector(':scope > details.cv-acc');
    if (d) d.open = true;
    const y = s.el.getBoundingClientRect().top + scrollY - barH();
    scrollTo({ top: Math.max(0, y), behavior: still.matches ? 'auto' : 'smooth' });
    history.replaceState(null, '', '#' + (s.id === 'contacts' ? 'contact-title' : s.id));
  }
  const goIndex = (target) => roll(target, () => open(cur()));
  const stepBy = (k) => goIndex(Math.round(pos) + k);

  // the bar grows while it is touched (or the mouse is over it) and shrinks back a moment after
  let shrinkT = 0, growAnim = 0;
  const repaintWhile = (ms) => {
    cancelAnimationFrame(growAnim);
    const t0 = performance.now();
    const f = (t) => { paint(); if (t - t0 < ms) growAnim = requestAnimationFrame(f); };
    growAnim = requestAnimationFrame(f);
  };
  const grow = () => { clearTimeout(shrinkT); if (!bar.classList.contains('is-big')) { bar.classList.add('is-big'); repaintWhile(320); } };
  const shrink = (ms = 700) => {
    clearTimeout(shrinkT);
    shrinkT = setTimeout(() => {
      if (drag || bar.matches(':hover') && matchMedia('(hover: hover)').matches || !menu.hidden) return;
      bar.classList.remove('is-big'); repaintWhile(320);
    }, ms);
  };
  bar.addEventListener('pointerdown', grow);
  bar.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') grow(); });
  bar.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') shrink(300); });
  addEventListener('pointerup', () => { if (bar.classList.contains('is-big')) shrink(); });

  // drag / swipe on the ring
  let drag = null;
  drum.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    cancelAnimationFrame(anim);
    drag = { y: e.clientY, p: pos, moved: false, last: e.clientY, t: performance.now(), v: 0 };
    drum.setPointerCapture(e.pointerId);
  });
  drum.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    if (Math.abs(dy) > 4) drag.moved = true;
    if (!drag.moved) return;
    const now = performance.now();
    drag.v = (e.clientY - drag.last) / Math.max(1, now - drag.t);   // px per ms
    drag.last = e.clientY; drag.t = now;
    pos = drag.p - dy / PX;   // finger up = the next section rolls in from below
    paint();
  });
  const end = (e) => {
    if (!drag) return;
    const g = drag; drag = null;
    if (!g.moved) {
      // a tap: on a neighbour = step to it; in the middle = go to the section shown
      const r = drum.getBoundingClientRect(), off = e.clientY - (r.top + r.height / 2);
      if (Math.abs(off) < r.height * .2) open(cur()); else stepBy(off < 0 ? -1 : 1);
      return;
    }
    const fling = Math.max(-3, Math.min(3, -g.v * 140 / PX));
    goIndex(Math.round(pos + (performance.now() - g.t < 90 ? fling : 0)));
  };
  drum.addEventListener('pointerup', end);
  drum.addEventListener('pointercancel', () => { if (drag) { drag = null; goIndex(Math.round(pos)); } });
  // mouse wheel / trackpad
  let acc = 0, wheelT = 0;
  drum.addEventListener('wheel', (e) => {
    e.preventDefault();
    acc += e.deltaY;
    if (Math.abs(acc) < 30) return;
    const k = acc > 0 ? 1 : -1; acc = 0;
    cancelAnimationFrame(anim);
    pos = Math.round(pos) + k; paint();
    clearTimeout(wheelT);
    wheelT = setTimeout(() => open(cur()), 380);
  }, { passive: false });
  drum.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { stepBy(1); e.preventDefault(); }
    if (e.key === 'ArrowUp') { stepBy(-1); e.preventDefault(); }
    if (e.key === 'Enter' || e.key === ' ') { open(cur()); e.preventDefault(); }
  });

  // ☰ list
  const showMenu = (on) => {
    menu.hidden = !on;
    if (!on) shrink();
    burger.setAttribute('aria-expanded', on);
    bar.classList.toggle('is-open', on);
  };
  // The bar grows on pointerdown, so the ☰ button moves under the finger and the browser's click may never reach it:
  // toggle on the pointer's release instead, so one tap grows the bar AND opens the list.
  let burgerDown = false, skipClick = false;
  burger.addEventListener('pointerdown', (e) => { if (!e.button) burgerDown = true; });
  addEventListener('pointerup', () => {
    if (!burgerDown) return;
    burgerDown = false; skipClick = true; setTimeout(() => { skipClick = false; }, 400);
    showMenu(menu.hidden);
  }, true);
  addEventListener('pointercancel', () => { burgerDown = false; }, true);
  burger.addEventListener('click', (e) => { if (skipClick) return; if (e.detail === 0) showMenu(menu.hidden); });   // keyboard
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('.cv-mnav-opt');
    if (!b) return;
    showMenu(false);
    const i = +b.dataset.i, N = n();
    let d = i - mod(pos); d -= Math.round(d / N) * N;
    goIndex(Math.round(pos) + d);
  });
  document.addEventListener('click', (e) => { if (!skipClick && !menu.hidden && !bar.contains(e.target)) showMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { showMenu(false); burger.focus(); } });

  // ---- follow the page: the section in view sits in the middle of the ring ----
  function inView() {
    if (root.getAttribute('data-cv-nav') === 'pages') {
      const i = list.findIndex(s => s.el.classList.contains('is-page') && s.id !== 'contacts');
      return i;
    }
    const line = barH() + 30;
    let at = 0;
    list.forEach((s, i) => { if (s.el.getBoundingClientRect().top <= line) at = i; });
    return at;
  }
  let tick = false;
  const follow = () => {
    tick = false;
    if (drag || Date.now() < busyUntil || !document.body.classList.contains('cv-m')) return;
    const i = inView();
    if (i < 0 || i === mod(pos)) return;
    const N = n();
    let d = i - mod(pos); d -= Math.round(d / N) * N;
    roll(Math.round(pos) + d);
  };
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(follow); } }, { passive: true });
  addEventListener('hashchange', () => setTimeout(follow, 400));

  // names follow the language; hidden sections (cv-content.js) leave the ring
  new MutationObserver(() => setTimeout(() => { const keepId = cur() && cur().id; build(); const i = list.findIndex(s => s.id === keepId); if (i >= 0) { pos = i; paint(); } }))
    .observe(root, { attributes: true, attributeFilter: ['lang'] });
  all.forEach(s => new MutationObserver(() => {
    const was = list.length; refreshList();
    if (list.length !== was) { const id = cur() && cur().id; build(); const i = list.findIndex(s => s.id === id); pos = i < 0 ? 0 : i; paint(); }
  }).observe(s.el, { attributes: true, attributeFilter: ['class'] }));
  phone.addEventListener('change', () => { showMenu(false); setTimeout(follow, 50); });

  // look like the top section card of whatever style is shown: copy the first card's background and corners
  // (walking up to the first painted background when the cards themselves are transparent)
  const paintOf = (el) => {
    for (let e = el; e && e !== document; e = e.parentElement) {
      const c = getComputedStyle(e).backgroundColor;
      // alpha of rgb(a)(…) or color(srgb … / a); transparent = skip
      const m = c.match(/(?:,\s*|\/\s*)([\d.]+)\)$/);
      const alpha = c === 'transparent' ? 0 : m ? parseFloat(m[1]) : 1;
      if (alpha > .05) return c;
    }
    return '';
  };
  function match() {
    const card = list.map(s => s.el).find(el => el.offsetParent) || all[0].el;
    if (!card) return;
    const cs = getComputedStyle(card);
    const bg = paintOf(card);
    if (bg) bar.style.setProperty('--mn-card', bg); else bar.style.removeProperty('--mn-card');
    // gradients / glass sheen of the card too
    bar.style.setProperty('--mn-img', cs.backgroundImage && cs.backgroundImage !== 'none' ? cs.backgroundImage : 'none');
    bar.style.setProperty('--mn-r', cs.borderTopLeftRadius || '13px');
    // same left and right edges as the cards
    bar.style.marginLeft = bar.style.marginRight = '';
    const b = bar.getBoundingClientRect(), c = card.getBoundingClientRect();
    if (c.width && b.width) {
      bar.style.marginLeft = Math.max(0, Math.round(c.left - b.left)) + 'px';
      bar.style.marginRight = Math.max(0, Math.round(b.right - c.right)) + 'px';
    }
  }
  let matchT = 0;
  const rematch = () => { clearTimeout(matchT); matchT = setTimeout(match, 60); };
  new MutationObserver(rematch).observe(root, { attributes: true, attributeFilter: ['data-cv-layout', 'data-cv-accent', 'data-theme', 'data-site-style', 'data-site-color', 'data-site-curve'] });
  phone.addEventListener('change', rematch);
  addEventListener('load', match);
  // shadow only while the bar floats over the cards
  const stuck = () => bar.classList.toggle('is-stuck', bar.getBoundingClientRect().top <= (parseFloat(getComputedStyle(bar).top) || 0) + .5 && content.getBoundingClientRect().top < bar.getBoundingClientRect().bottom - 2);
  addEventListener('scroll', stuck, { passive: true });

  window.cvMnav = {
    set(on) { root.setAttribute('data-cv-mnav', on === false ? 'off' : 'on'); if (on === false) showMenu(false); },
  };
  let saved = null;
  try { saved = localStorage.getItem('cv-mnav-live'); } catch (e) {}
  if (window.CV_MNAV !== undefined && !window.SITE_PANEL_PREVIEW) saved = window.CV_MNAV ? 'on' : 'off';
  window.cvMnav.set(saved !== 'off');
  build();
  pos = Math.max(0, inView()); paint();
  match(); stuck();
})();
