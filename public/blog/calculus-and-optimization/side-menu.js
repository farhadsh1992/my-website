/* Side menu for lesson pages.
   Once the reader scrolls past the "Contents" box at the top of a lesson,
   a menu of every section (and its subsections) appears on the left.
   The menu starts with a "Back to top" link and highlights the section and
   subsection currently on screen. On narrow screens it becomes a drawer
   opened by a floating "Contents" button. Pages without a contents box are
   left untouched. */
(() => {
  'use strict';

  const contents = document.querySelector('nav[aria-label="Lesson contents"]');
  const article = document.querySelector('main article');
  if (!contents || !article) return;

  const sections = [...article.querySelectorAll('section.level2[id]')];
  if (!sections.length) return;

  const LANGS = ['pt', 'fa'];
  const copyText = (from, to) => {
    // Copy translations (data-pt / data-fa) so ui.js can switch the menu language.
    const source = from && (from.matches('[data-pt],[data-fa]') ? from : from.querySelector('[data-pt],[data-fa]'));
    if (!source) return;
    for (const code of LANGS) if (source.dataset[code]) to.dataset[code] = source.dataset[code];
  };
  const label = heading => {
    const text = heading.textContent.replace(/\s+/g, ' ').trim();
    return text.replace(/^\d+(\.\d+)*\.?\s+/, '');
  };
  const number = heading => {
    const match = heading.textContent.trim().match(/^(\d+(\.\d+)*)\.?\s/);
    return match ? match[1] : '';
  };

  /* ---- Build the menu ---- */
  const aside = document.createElement('aside');
  aside.className = 'sm-menu';
  aside.id = 'sm-menu';
  aside.setAttribute('aria-label', 'Lesson sections');

  const top = document.createElement('a');
  top.className = 'sm-top';
  top.href = '#';
  top.innerHTML = '<span aria-hidden="true">↑</span> <span data-pt="Voltar ao topo" data-fa="بازگشت به بالا">Back to top</span>';
  top.addEventListener('click', event => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    history.replaceState(null, '', location.pathname + location.search);
    closeDrawer();
  });

  const title = document.createElement('p');
  title.className = 'sm-title';
  const pageTitle = document.querySelector('h1');
  title.textContent = pageTitle?.dataset.en ?? pageTitle?.textContent.trim() ?? 'Contents';
  copyText(pageTitle, title);

  const list = document.createElement('ol');
  list.className = 'sm-list';

  const entries = []; // { id, link, level, parent, item }
  for (const section of sections) {
    const heading = section.querySelector(':scope > h2');
    if (!heading) continue;
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = '#' + section.id;
    const num = number(heading);
    link.innerHTML = (num ? '<span class="sm-num">' + num + '</span>' : '') +
      '<span class="sm-text"></span>';
    link.querySelector('.sm-text').textContent = label(heading);
    copyText(heading, link.querySelector('.sm-text'));
    item.append(link);
    const entry = { id: section.id, link, level: 2, item, target: section };
    entries.push(entry);

    const subs = [...section.querySelectorAll(':scope > section.level3[id]')];
    if (subs.length) {
      item.classList.add('sm-has-subs');
      const subList = document.createElement('ol');
      subList.className = 'sm-sublist';
      for (const sub of subs) {
        const subHeading = sub.querySelector(':scope > h3');
        if (!subHeading) continue;
        const subItem = document.createElement('li');
        const subLink = document.createElement('a');
        subLink.href = '#' + sub.id;
        subLink.textContent = label(subHeading);
        copyText(subHeading, subLink);
        subItem.append(subLink);
        subList.append(subItem);
        entries.push({ id: sub.id, link: subLink, level: 3, parent: entry, target: sub });
      }
      item.append(subList);
    }
    list.append(item);
  }

  aside.append(top, title, list);
  document.body.append(aside);

  /* Floating button + backdrop for the narrow-screen drawer. */
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'sm-toggle';
  toggle.setAttribute('aria-controls', 'sm-menu');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.innerHTML = '<span aria-hidden="true">☰</span> <span data-pt="Conteúdo" data-fa="فهرست">Contents</span>';
  const backdrop = document.createElement('div');
  backdrop.className = 'sm-backdrop';
  document.body.append(backdrop, toggle);

  function openDrawer() {
    document.body.classList.add('sm-open');
    toggle.setAttribute('aria-expanded', 'true');
    current?.link.scrollIntoView({ block: 'center' });
  }
  function closeDrawer() {
    document.body.classList.remove('sm-open');
    toggle.setAttribute('aria-expanded', 'false');
  }
  toggle.addEventListener('click', () =>
    document.body.classList.contains('sm-open') ? closeDrawer() : openDrawer());
  backdrop.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeDrawer(); });
  list.addEventListener('click', event => { if (event.target.closest('a')) closeDrawer(); });

  /* ---- Layout: docked in the left margin when there is room ---- */
  const main = document.querySelector('main');
  const MENU_WIDTH = 248, GAP = 28;
  // The menu sits on the left (right in right-to-left languages).
  const rtl = () => document.documentElement.dir === 'rtl';
  const roomFor = box => rtl() ? document.documentElement.clientWidth - box.right : box.left;
  function layout() {
    main.style.marginLeft = main.style.marginRight = main.style.width = '';
    let room = roomFor(main.getBoundingClientRect());
    const needed = MENU_WIDTH + GAP + 12;
    const viewport = document.documentElement.clientWidth;
    // Wide screen but a wide lesson column: move the column over to make room.
    if (room < needed && viewport >= 1100) {
      const width = Math.min(main.getBoundingClientRect().width, viewport - needed - 24);
      const side = Math.max(needed, (viewport - width) / 2) + 'px';
      main.style.width = width + 'px';
      main.style.marginLeft = rtl() ? 'auto' : side;
      main.style.marginRight = rtl() ? side : 'auto';
      room = roomFor(main.getBoundingClientRect());
    }
    document.body.classList.toggle('sm-docked', room >= needed);
    if (document.body.classList.contains('sm-docked')) {
      aside.style.width = Math.min(room - GAP - 12, 300) + 'px';
      closeDrawer();
    } else {
      aside.style.width = '';
    }
  }

  /* ---- Visibility and scroll-spy ---- */
  let current = null;
  function update() {
    const passed = contents.getBoundingClientRect().bottom < 0;
    document.body.classList.toggle('sm-visible', passed);

    const line = Math.min(window.innerHeight * 0.33, 260);
    let active = null;
    for (const entry of entries) {
      if (entry.target.getBoundingClientRect().top - line <= 0) active = entry;
    }
    // At the very bottom of the page, light up the last section.
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      const lastTop = entries.filter(entry => entry.level === 2).pop();
      if (lastTop && (!active || (active.parent || active) !== lastTop)) active = lastTop;
    }
    if (active === current) return;
    current = active;

    for (const entry of entries) {
      entry.link.removeAttribute('aria-current');
      entry.link.classList.remove('sm-parent-active');
      if (entry.item) entry.item.classList.remove('sm-expanded');
    }
    if (!active) return;
    active.link.setAttribute('aria-current', 'location');
    const parent = active.parent || active;
    parent.item.classList.add('sm-expanded');
    if (active.parent) parent.link.classList.add('sm-parent-active');

    // Keep the highlighted link visible inside the menu.
    const box = aside.getBoundingClientRect();
    const linkBox = active.link.getBoundingClientRect();
    if (linkBox.top < box.top + 60 || linkBox.bottom > box.bottom - 20) {
      aside.scrollTop += linkBox.top - box.top - box.height / 3;
    }
  }

  let queued = false;
  window.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  }, { passive: true });
  window.addEventListener('resize', () => { layout(); update(); });
  window.addEventListener('hashchange', update);
  window.addEventListener('ui:change', () => { layout(); current = null; update(); });
  layout();
  update();
})();
