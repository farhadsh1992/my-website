// Pages that have a private settings panel at /panel/<id>, and the colour styles each one offers.
// `attr` is the <html> attribute the page's own CSS reads; the first style is the default.
// To give another page colour styles: add the CSS for html[<attr>="<style>"], a head script that reads
// /api/settings/<id> (see cv.html or blog.html), and list the styles here and in public/site-panel.js.
export const PAGES = {
  // downloads: what the CV's "Download CV" button gives (first = default): 'page' = print/save-PDF of the page,
  // 'pdf' = the résumé file public/assets/documents/farhad-shadmand-resume.pdf
  // focus: parts of the CV can be added to or removed from a focus area's highlight in the panel
  cv: { path: '/cv', title: 'CV', attr: 'data-cv-accent', styles: ['blue', 'red', 'dune', 'avengers', 'christmas', 'newyear', 'blue-cinema', 'red-cinema', 'dune-cinema', 'avengers-cinema', 'christmas-cinema', 'newyear-cinema'], downloads: ['page', 'pdf'], focus: true },
  'my-projects': { path: '/my-projects', title: 'My Projects', attr: 'data-projects-style', styles: ['blue-glass', 'blue-spotlight', 'wine-glass', 'wine-spotlight'] },
  // Researcher and Image Gallery share portfolio.css and the attribute data-portfolio-style.
  // toggle: the panel can hide the page from the public (hidden by default; worker/index.js answers 404 and
  // site.js hides its menu links). colors: a colour palette on top of the style (first = default), set in
  // html[colorAttr]. gallery: the panel edits the photos (worker/gallery.js). research: the panel edits the table rows (worker/research.js).
  researcher: { path: '/researcher', title: 'Researcher', attr: 'data-portfolio-style', styles: ['arctic', 'signature', 'journal', 'bento', 'cinema', 'atlas', 'swiss', 'masonry'] , toggle: true, colorAttr: 'data-portfolio-color', colors: ['own', 'darkblue', 'lightblue', 'wine', 'black', 'white'] , research: true },
  'image-gallery': { path: '/image-gallery', title: 'Image Gallery', attr: 'data-portfolio-style', styles: ['cinema', 'signature', 'journal', 'bento', 'atlas', 'swiss', 'masonry', 'arctic'] , toggle: true, colorAttr: 'data-portfolio-color', colors: ['own', 'darkblue', 'lightblue', 'wine', 'black', 'white'] , gallery: true },
  blog: { path: '/blog', title: 'Blog', attr: 'data-blog-style', styles: ['navy', 'wine', 'copper'] },
  'ai-twin': { path: '/ai-twin', title: 'AI Twin', attr: 'data-twin-style', styles: ['glass', 'old'] },
  home: { path: '/', title: 'Home', attr: null, styles: [] },
};

// Other spellings people type after /panel/ (my project, myprojects, aitwin, index …): compared without
// spaces, dashes or underscores, case ignored. Returns the PAGES key or ''.
const ALIASES = { myproject: 'my-projects', projects: 'my-projects', project: 'my-projects', twin: 'ai-twin', index: 'home',
  research: 'researcher', gallery: 'image-gallery', images: 'image-gallery', photos: 'image-gallery' };
// Pages the panel can hide, by their public path: { '/researcher': 'researcher', … }.
export const TOGGLED = Object.fromEntries(Object.entries(PAGES).filter(([, p]) => p.toggle).map(([id, p]) => [p.path, id]));

export function pageId(raw) {
  let s = raw;
  try { s = decodeURIComponent(raw); } catch (e) { /* keep raw */ }
  s = s.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const id of Object.keys(PAGES)) if (id.replace(/-/g, '') === s) return id;
  return ALIASES[s] || '';
}
