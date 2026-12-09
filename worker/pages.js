// Pages that have a private settings panel at /panel/<id>, and the colour styles each one offers.
// `attr` is the <html> attribute the page's own CSS reads; the first style is the default.
// To give another page colour styles: add the CSS for html[<attr>="<style>"], a head script that reads
// /api/settings/<id> (see cv.html or blog.html), and list the styles here and in public/site-panel.js.
export const PAGES = {
  cv: { path: '/cv', title: 'CV', attr: 'data-cv-accent', styles: ['blue', 'red', 'dune', 'avengers', 'christmas', 'newyear'] },
  blog: { path: '/blog', title: 'Blog', attr: 'data-blog-style', styles: ['navy', 'wine', 'copper'] },
  home: { path: '/', title: 'Home', attr: null, styles: [] },
  'my-projects': { path: '/my-projects', title: 'My Projects', attr: null, styles: [] },
  'ai-twin': { path: '/ai-twin', title: 'AI Twin', attr: null, styles: [] },
};
