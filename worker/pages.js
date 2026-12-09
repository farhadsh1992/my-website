// Pages that have a private settings panel at /panel/<id>, and the colour styles each one offers.
// `attr` is the <html> attribute the page's own CSS reads; the first style is the default.
// To give another page colour styles: add the CSS for html[<attr>="<style>"], a head script that reads
// /api/settings/<id> (see cv.html or blog.html), and list the styles here and in public/site-panel.js.
export const PAGES = {
  // downloads: what the CV's "Download CV" button gives (first = default): 'page' = print/save-PDF of the page,
  // 'pdf' = the résumé file public/assets/documents/farhad-shadmand-resume.pdf
  // focus: parts of the CV can be added to or removed from a focus area's highlight in the panel
  cv: { path: '/cv', title: 'CV', attr: 'data-cv-accent', styles: ['blue', 'red', 'dune', 'avengers', 'christmas', 'newyear'], downloads: ['page', 'pdf'], focus: true },
  'my-projects': { path: '/my-projects', title: 'My Projects', attr: 'data-projects-style', styles: ['blue-glass', 'blue-spotlight', 'wine-glass', 'wine-spotlight'] },
  blog: { path: '/blog', title: 'Blog', attr: 'data-blog-style', styles: ['navy', 'wine', 'copper'] },
  'ai-twin': { path: '/ai-twin', title: 'AI Twin', attr: 'data-twin-style', styles: ['glass', 'old'] },
  home: { path: '/', title: 'Home', attr: null, styles: [] },
};

// Other spellings people type after /panel/ (my project, myprojects, aitwin, index …): compared without
// spaces, dashes or underscores, case ignored. Returns the PAGES key or ''.
const ALIASES = { myproject: 'my-projects', projects: 'my-projects', project: 'my-projects', twin: 'ai-twin', index: 'home' };
export function pageId(raw) {
  let s = raw;
  try { s = decodeURIComponent(raw); } catch (e) { /* keep raw */ }
  s = s.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const id of Object.keys(PAGES)) if (id.replace(/-/g, '') === s) return id;
  return ALIASES[s] || '';
}
