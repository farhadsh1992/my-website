(function () {
  var LANGS = ['en', 'pt', 'nl', 'de', 'fr', 'it', 'es'];

  function storedLang() {
    var stored = localStorage.getItem('lang');
    return LANGS.indexOf(stored) !== -1 ? stored : 'en';
  }

  function applyLanguage(lang) {
    document.querySelectorAll('[data-en]').forEach(function (el) {
      el.textContent = el.getAttribute('data-' + lang) || el.getAttribute('data-en');
    });
    document.documentElement.setAttribute('lang', lang);
  }

  function updateThemeToggle(btn, theme) {
    if (!btn) return;
    btn.textContent = theme === 'dark' ? '☀️' : '🌙';
    btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }

  // Menu links to pages the private panel can hide (a[data-gate="<page>"]: Researcher, Image Gallery) stay
  // hidden (style.css) until /api/pages says the page is public; the last answer is cached so they do not
  // flash. In the panel (window.SITE_PANEL_PREVIEW) they are always shown, to reach those panels.
  // Links to pages that are public until switched off (a[data-hide-gate="<page>"]: CV, My Projects, Blog, AI Twin)
  // show by default and are hidden only when /api/pages says false.
  function openGates(map) {
    document.querySelectorAll('a[data-gate]').forEach(function (a) {
      a.classList.toggle('gate-open', !!window.SITE_PANEL_PREVIEW || !!(map && map[a.getAttribute('data-gate')]));
    });
    document.querySelectorAll('a[data-hide-gate]').forEach(function (a) {
      a.classList.toggle('gate-closed', !window.SITE_PANEL_PREVIEW && !!map && map[a.getAttribute('data-hide-gate')] === false);
    });
  }
  function gates() {
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem('site-pages-live') || 'null'); } catch (e) {}
    openGates(cached);
    fetch('/api/pages', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (map) {
        if (!map) return;
        try { localStorage.setItem('site-pages-live', JSON.stringify(map)); } catch (e) {}
        openGates(map);
      })
      .catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gates); else gates();

  document.addEventListener('DOMContentLoaded', function () {
    // Phone top bar: the page links fold into a three-line menu (.nav-burger + .site-menu; styles in style.css,
    // and in cv-exec.css for the CV page).
    var bar = document.querySelector('.site-nav');
    var burger = bar && bar.querySelector('.nav-burger');
    if (burger) {
      var setMenu = function (open) { bar.classList.toggle('menu-open', open); burger.setAttribute('aria-expanded', String(open)); };
      burger.addEventListener('click', function (e) { e.stopPropagation(); setMenu(!bar.classList.contains('menu-open')); });
      bar.querySelectorAll('.site-menu a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
      document.addEventListener('click', function (e) { if (!bar.contains(e.target)) setMenu(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
      if (window.matchMedia) window.matchMedia('(max-width: 640px)').addEventListener('change', function () { setMenu(false); });
    }

    var themeBtn = document.getElementById('theme-toggle');
    var langSelect = document.getElementById('lang-select');

    var theme = document.documentElement.getAttribute('data-theme') || 'dark';
    updateThemeToggle(themeBtn, theme);

    var lang = storedLang();
    applyLanguage(lang);
    if (langSelect) {
      langSelect.value = lang;
    }

    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        var current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
        var next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('theme', next);
        updateThemeToggle(themeBtn, next);
      });
    }

    if (langSelect) {
      langSelect.addEventListener('change', function () {
        var next = LANGS.indexOf(langSelect.value) !== -1 ? langSelect.value : 'en';
        localStorage.setItem('lang', next);
        applyLanguage(next);
      });
    }

    var videoLink = document.getElementById('video-link');
    if (videoLink) {
      var goToCv = function () {
        window.location.href = 'cv.html';
      };

      videoLink.querySelectorAll('.lang-pick').forEach(function (pick) {
        pick.addEventListener('click', function (e) {
          e.stopPropagation();
          var picked = pick.getAttribute('data-lang');
          localStorage.setItem('lang', LANGS.indexOf(picked) !== -1 ? picked : 'en');
        });
      });

      videoLink.addEventListener('click', function (e) {
        if (e.target.closest('.lang-pick')) return;
        localStorage.setItem('lang', 'en');
        goToCv();
      });

      videoLink.addEventListener('keydown', function (e) {
        if (e.target !== videoLink) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          localStorage.setItem('lang', 'en');
          goToCv();
        }
      });
    }

    var sectionNav = document.querySelector('.section-nav');
    // pages with data-own-spy on body (the CV page) run their own scroll tracking
    if (sectionNav && !document.body.hasAttribute('data-own-spy')) {
      var navLinks = Array.prototype.slice.call(sectionNav.querySelectorAll('a[href^="#"]'));
      var sections = navLinks
        .map(function (link) {
          return document.getElementById(link.getAttribute('href').slice(1));
        })
        .filter(Boolean);

      var setActive = function (id) {
        navLinks.forEach(function (link) {
          link.classList.toggle('active', link.getAttribute('href') === '#' + id);
        });
      };

      var navHeight = sectionNav.getBoundingClientRect().height;
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              setActive(entry.target.id);
            }
          });
        },
        { rootMargin: '-' + (navHeight + 1) + 'px 0px -70% 0px', threshold: 0 }
      );

      sections.forEach(function (section) {
        observer.observe(section);
      });
    }

    // Sections fade/slide into view as you scroll to them, instead of
    // all being visible immediately. The first section ("About me") is
    // already on screen on load, so it's left visible as-is.
    var cvMain = document.querySelector('.cv-main');
    if (cvMain) {
      var revealSections = Array.prototype.slice.call(cvMain.querySelectorAll('.cv-section'));
      if (revealSections.length > 1) {
        var revealObserver = new IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                revealObserver.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.15 }
        );

        revealSections.slice(1).forEach(function (section) {
          revealObserver.observe(section);
        });
      }
    }
  });
})();
