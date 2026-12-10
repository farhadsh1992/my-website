// CV "Pages" mode (html[data-cv-nav="pages"], chosen in /panel/cv per size: KV "sections:cv" = {web, mobile},
// each 'scroll' or 'pages'). Instead of one long page, one section is shown at a time and the CV turns left and
// right between them: the section bar, the ← → buttons, the arrow keys and a swipe on touch screens. About and
// Contacts share the first page. Works with every CV style (it only hides sections); printing shows everything.
// window.cvPages: set({web, mobile}) applies a choice, reveal(el) turns to the page holding el.
(() => {
  const root = document.documentElement;
  const nav = document.querySelector('.section-nav');
  const content = document.querySelector('.cv-content');
  if (!nav || !content) return;
  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const pages = links.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
  const sidebar = content.querySelector(':scope > .cv-sidebar');
  const phone = matchMedia('(max-width: 640px)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let modes = { web: 'scroll', mobile: 'scroll' };
  let cur = 0, busy = false;

  // label = a copy of the section bar link's text in every language (site.js translates it)
  const label = (i) => {
    const s = document.createElement('span');
    s.className = 'cv-pager-name';
    for (const at of links[i].attributes) if (at.name.startsWith('data-')) s.setAttribute(at.name, at.value);
    s.textContent = links[i].textContent;
    return s;
  };
  const pager = document.createElement('nav');
  pager.className = 'cv-pager';
  pager.setAttribute('aria-label', 'CV pages');
  pager.innerHTML = '<button type="button" class="cv-pager-btn cv-pager-prev"><span aria-hidden="true">←</span><span class="cv-pager-to"></span></button>' +
    '<span class="cv-pager-dots" role="tablist"></span>' +
    '<button type="button" class="cv-pager-btn cv-pager-next"><span class="cv-pager-to"></span><span aria-hidden="true">→</span></button>';
  content.after(pager);
  const prevBtn = pager.querySelector('.cv-pager-prev');
  const nextBtn = pager.querySelector('.cv-pager-next');
  const dots = pager.querySelector('.cv-pager-dots');
  pages.forEach((p, i) => {
    const d = document.createElement('button');
    d.type = 'button'; d.className = 'cv-pager-dot'; d.setAttribute('role', 'tab');
    d.setAttribute('aria-label', links[i].textContent.trim());
    d.addEventListener('click', () => go(i));
    dots.append(d);
  });
  // big side arrows on computers
  const side = ['prev', 'next'].map(k => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cv-side-arrow cv-side-' + k;
    b.setAttribute('aria-label', k === 'prev' ? 'Previous section' : 'Next section');
    b.textContent = k === 'prev' ? '‹' : '›';
    b.addEventListener('click', () => go(cur + (k === 'prev' ? -1 : 1)));
    document.body.append(b);
    return b;
  });
  prevBtn.addEventListener('click', () => go(cur - 1));
  nextBtn.addEventListener('click', () => go(cur + 1));

  const on = () => root.getAttribute('data-cv-nav') === 'pages';
  // sections hidden from visitors (cv-content.js) are skipped
  const ok = (i) => i >= 0 && i < pages.length && !pages[i].classList.contains('cv-off');
  const near = (i, dir) => { while (i >= 0 && i < pages.length && !ok(i)) i += dir; return ok(i) ? i : -1; };
  const first = () => near(0, 1);
  const shown = (i) => [pages[i], ...(pages[i].id === 'about' && sidebar ? [sidebar] : [])];

  function paint() {
    [...pages, sidebar].forEach(el => el && el.classList.remove('is-page'));
    shown(cur).forEach(el => el.classList.add('is-page'));
    links.forEach((a, i) => { a.classList.toggle('active', i === cur); a.toggleAttribute('aria-current', i === cur); });
    [...dots.children].forEach((d, i) => { d.classList.toggle('is-on', i === cur); d.setAttribute('aria-selected', i === cur); d.hidden = !ok(i); });
    const set = (btn, i) => {
      btn.disabled = i < 0 || i >= pages.length;
      const to = btn.querySelector('.cv-pager-to');
      to.replaceChildren(...(btn.disabled ? [] : [label(i)]));
    };
    set(prevBtn, near(cur - 1, -1)); set(nextBtn, near(cur + 1, 1));
    side[0].disabled = near(cur - 1, -1) < 0; side[1].disabled = near(cur + 1, 1) < 0;
    // phones: the section's fold-open card is always open in this mode
    shown(cur).forEach(el => el.querySelectorAll(':scope > details.cv-acc').forEach(d => { d.open = true; }));
  }

  // keep the top of the new page in view (just under the sticky section bar)
  function toTop() {
    // computers: the sticky section bar at the top; phones (no section bar): the content, below the top bar
    const want = Math.max(0, (phone.matches ? content : nav).getBoundingClientRect().top + scrollY - (phone.matches ? 70 : 0));
    if (scrollY > want + 4 || content.getBoundingClientRect().top > innerHeight * .8) scrollTo({ top: want, behavior: still.matches ? 'auto' : 'smooth' });
  }

  function go(i, opts = {}) {
    if (opts.step !== false && i !== cur) i = near(i, i > cur ? 1 : -1);
    if (!on() || busy || i < 0 || i >= pages.length || i === cur) return;
    const dir = i > cur ? 1 : -1;
    const out = shown(cur);
    cur = i;
    const swap = () => {
      paint();
      if (!opts.keepHash) history.replaceState(null, '', '#' + pages[cur].id);
      toTop();
      if (still.matches) return;
      shown(cur).forEach(el => el.animate([{ transform: `translateX(${dir * 60}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 340, easing: 'cubic-bezier(.2,.7,.2,1)' }));
    };
    if (still.matches) return swap();
    busy = true;
    const anims = out.map(el => el.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-dir * 60}px)`, opacity: 0 }],
      { duration: 170, easing: 'ease-in', fill: 'forwards' }));
    Promise.all(anims.map(a => a.finished)).catch(() => {}).then(() => {
      anims.forEach(a => a.cancel());
      busy = false;
      swap();
    });
  }

  // the section bar turns pages instead of scrolling
  links.forEach((a, i) => a.addEventListener('click', e => { if (!on()) return; e.preventDefault(); go(i); }));
  // arrow keys (not while typing or when a modifier is held)
  addEventListener('keydown', e => {
    if (!on() || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable], .proj-table-wrap')) return;
    if (e.key === 'ArrowRight') { go(cur + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { go(cur - 1); e.preventDefault(); }
  });
  // swipe left / right on touch screens (not on things that scroll sideways themselves)
  let sx = 0, sy = 0, st = 0, track = false;
  content.addEventListener('touchstart', e => {
    if (!on() || e.touches.length !== 1 || e.target.closest('.proj-table-wrap, input, textarea')) { track = false; return; }
    track = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
  }, { passive: true });
  content.addEventListener('touchend', e => {
    if (!track) return; track = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6 && Date.now() - st < 800) go(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });

  function apply() {
    const mode = modes[phone.matches ? 'mobile' : 'web'] === 'pages' ? 'pages' : 'scroll';
    root.setAttribute('data-cv-nav', mode);
    if (mode === 'pages') {
      const h = location.hash.slice(1);
      const at = pages.findIndex(p => p.id === h || (h && p.contains(document.getElementById(h))));
      if (at >= 0) cur = at;
      if (!ok(cur)) cur = Math.max(0, first());
      paint();
    } else {
      [...pages, sidebar].forEach(el => el && el.classList.remove('is-page'));
      dispatchEvent(new Event('scroll'));
    }
  }
  phone.addEventListener('change', apply);
  addEventListener('hashchange', () => {
    if (!on()) return;
    const at = pages.findIndex(p => '#' + p.id === location.hash);
    if (at >= 0 && at !== cur) go(at, { keepHash: true });
  });

  window.cvPages = {
    set(m) { if (m && typeof m === 'object') modes = { web: m.web === 'pages' ? 'pages' : 'scroll', mobile: m.mobile === 'pages' ? 'pages' : 'scroll' }; apply(); },
    reveal(el) {
      if (!on() || !el) return;
      const at = pages.findIndex(p => p.contains(el));
      if (at >= 0 && at !== cur) { cur = at; paint(); history.replaceState(null, '', '#' + pages[cur].id); }
    },
    get on() { return on(); },
    refresh() { if (!on()) return; if (!ok(cur)) cur = Math.max(0, first()); paint(); },
  };
  // first paint: the choice cached from the last visit; the live one follows from /api/settings/cv (cv.html head)
  try { modes = Object.assign(modes, JSON.parse(localStorage.getItem('cv-sections-live') || '{}')); } catch (e) {}
  if (window.CV_SECTIONS && !window.SITE_PANEL_PREVIEW) modes = Object.assign(modes, window.CV_SECTIONS);
  apply();
})();
