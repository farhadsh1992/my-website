/* Theme (green / blue) and language (English / Portuguese / Farsi) switcher.
   Load it in <head> WITHOUT defer so the theme and text direction are set
   before the page is drawn.

   Translating text: give an element data-pt="…" and data-fa="…" attributes.
   Its original text is the English version. Only put these attributes on
   elements that contain plain text (no child elements).

   Lessons whose body has no Farsi translation stay left-to-right in Farsi mode,
   so English text and formulas are not mirrored. */
(() => {
  'use strict';
  const THEMES = ['green', 'blue'];
  const LANGS = ['en', 'pt', 'fa'];
  const root = document.documentElement;
  const store = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* optional */ } },
  };
  const params = new URLSearchParams(location.search);
  let theme = params.get('theme') || store.get('ml-notes-theme') || 'green';
  let lang = params.get('lang') || store.get('ml-notes-lang') || 'en';
  if (!THEMES.includes(theme)) theme = 'green';
  if (!LANGS.includes(lang)) lang = 'en';

  function setRoot() {
    root.dataset.theme = theme;
    root.lang = lang;
    root.dir = lang === 'fa' ? 'rtl' : 'ltr';
  }
  setRoot();

  const T = {
    theme: { en: 'Colour', pt: 'Cor', fa: 'رنگ' },
    green: { en: 'Green', pt: 'Verde', fa: 'سبز' },
    blue: { en: 'Blue', pt: 'Azul', fa: 'آبی' },
    language: { en: 'Language', pt: 'Idioma', fa: 'زبان' },
  };
  const NAMES = { en: ['EN', 'English'], pt: ['PT', 'Português'], fa: ['فا', 'فارسی'] };

  function translate() {
    for (const el of document.querySelectorAll('[data-pt], [data-fa]')) {
      if (el.dataset.en === undefined) el.dataset.en = el.textContent;
      el.textContent = (lang !== 'en' && el.dataset[lang]) || el.dataset.en;
    }
    // Keep untranslated (English) lesson bodies left-to-right.
    const article = document.querySelector('main article');
    const englishBody = article && !article.querySelector('[data-fa]');
    const keepLtr = lang === 'fa' && englishBody;
    for (const el of document.querySelectorAll('main article, nav[aria-label="Lesson contents"], .sm-list')) {
      if (keepLtr) { el.dir = 'ltr'; el.lang = 'en'; } else { el.removeAttribute('dir'); el.removeAttribute('lang'); }
    }
  }

  let bar;
  function buildBar() {
    bar = document.createElement('div');
    bar.className = 'ui-bar';
    const group = (label, items) => {
      const box = document.createElement('div');
      box.className = 'ui-group';
      box.setAttribute('role', 'group');
      box.dataset.label = label;
      for (const item of items) box.append(item);
      return box;
    };
    const themeButtons = THEMES.map(name => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.uiTheme = name;
      button.innerHTML = '<span class="ui-dot ui-dot-' + name + '" aria-hidden="true"></span><span class="ui-label"></span>';
      button.addEventListener('click', () => { theme = name; store.set('ml-notes-theme', name); refresh(); });
      return button;
    });
    const langButtons = LANGS.map(code => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.uiLang = code;
      button.lang = code;
      button.textContent = NAMES[code][0];
      button.title = NAMES[code][1];
      button.setAttribute('aria-label', NAMES[code][1]);
      button.addEventListener('click', () => { lang = code; store.set('ml-notes-lang', code); refresh(); });
      return button;
    });
    bar.append(group('theme', themeButtons), group('language', langButtons));
    const header = document.querySelector('body > header') || document.querySelector('header');
    if (header) header.prepend(bar); else document.body.prepend(bar);
  }

  function updateBar() {
    if (!bar) return;
    for (const box of bar.querySelectorAll('.ui-group')) box.setAttribute('aria-label', T[box.dataset.label][lang]);
    for (const button of bar.querySelectorAll('[data-ui-theme]')) {
      const name = button.dataset.uiTheme;
      button.querySelector('.ui-label').textContent = T[name][lang];
      button.setAttribute('aria-pressed', String(name === theme));
    }
    for (const button of bar.querySelectorAll('[data-ui-lang]')) {
      button.setAttribute('aria-pressed', String(button.dataset.uiLang === lang));
    }
  }

  function refresh() {
    setRoot();
    translate();
    updateBar();
    window.dispatchEvent(new CustomEvent('ui:change', { detail: { theme, lang } }));
  }

  function start() {
    buildBar();
    refresh();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
