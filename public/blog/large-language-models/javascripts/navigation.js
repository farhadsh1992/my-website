(() => {
  'use strict';
  // Shared preferences work by origin on HTTP. Some browsers isolate storage for file URLs.
  // The common sidebar reads its English headings from the lesson article.
  // Source its navigation translations from the parallel table of contents.
  for (const link of document.querySelectorAll('.sm-list a[href^="#"]')) {
    const title = link.querySelector('.sm-text');
    const translated = [...document.querySelectorAll('.toc a')].find(a => a.hash === link.hash);
    if (title && translated) {
      title.dataset.pt = translated.dataset.pt;
      title.dataset.fa = translated.dataset.fa;
    }
  }
  window.addEventListener('ui:change',event=>{
    const {lang, mode, theme}=event.detail;
    for(const nav of document.querySelectorAll('nav.toc,.sm-list')){
      nav.dir=lang==='fa'?'rtl':'ltr';
      nav.lang=lang;
    }
    if(location.protocol!=='file:') return;
    for(const a of document.querySelectorAll('a[href]')){
      if(a.getAttribute('href').startsWith('#')) continue;
      const url=new URL(a.href);
      if(url.protocol!=='file:' || !url.pathname.endsWith('.html')) continue;
      url.search=new URLSearchParams({lang,theme,mode});
      a.href=url.href;
    }
  });
})();
