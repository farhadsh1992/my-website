// Pages that have a Control Panel at /panel/<id>, and the styles and colours each one offers.
//
// Every page shows the same two lists in the Control Panel: STYLES (layout/design) and COLORS (palette).
// A page lists in `styles` / `colors` the ones that are built for it (first = default); the others are shown
// greyed out ("not built for this page yet"). Visitors on phones (640px and narrower) and on computers each get
// their own saved style + colour (worker/site_settings.js). public/site-style.js turns a style + colour into the
// <html> attributes the page's own CSS reads (data-cv-accent, data-blog-style, …): add new pages there too.
//
// To build a style or colour for a page: write its CSS, add its id to the page's list here, and if needed
// teach public/site-style.js how to write it.

// sw = two swatch colours for the Control Panel
export const STYLES = [
  { id: 'old', name: 'Old', note: 'The original version', sw: ['#0b0b0c', '#e63946'] },
  { id: 'classic', name: 'Classic', note: 'Standard layout', sw: ['#18395f', '#a7d0ff'] },
  { id: 'cinema', name: 'Cinema', note: 'Large imagery', sw: ['#281d18', '#e0a45f'] },
  { id: 'cinema2', name: 'Cinema 2', note: 'Full-page cinema, any colour', sw: ['#1a1512', '#fac77e'] },
  { id: 'cinema2curve', name: 'Cinema 2 Curve', note: 'Cinema 2 with round boxes and buttons, any colour', sw: ['#1a1512', '#fac77e'] },
  { id: 'glass', name: 'Glass', note: 'Frosted glass cards', sw: ['#1f304a', '#b4d7ff'] },
  { id: 'spotlight', name: 'Spotlight', note: 'Two wide columns', sw: ['#0c1424', '#b6d8ff'] },
  { id: 'arctic', name: 'Arctic', note: 'Cool tones and space', sw: ['#e6f0f8', '#4a85ac'] },
  { id: 'signature', name: 'Site Signature', note: 'Charcoal and red', sw: ['#1e1b21', '#ff727a'] },
  { id: 'journal', name: 'Paper Journal', note: 'Academic editorial', sw: ['#f3eddf', '#3a633e'] },
  { id: 'bento', name: 'Bento Lab', note: 'Modular cards', sw: ['#183127', '#a9ef94'] },
  { id: 'research', name: 'Research', note: 'Blueprint and timeline', sw: ['#132c48', '#72d9f3'] },
  { id: 'swiss', name: 'Swiss Grid', note: 'Bold type and rules', sw: ['#fffaf7', '#c52b42'] },
  { id: 'masonry', name: 'Studio Masonry', note: 'Asymmetric wall', sw: ['#f6e5e6', '#b26087'] },
  { id: 'copper', name: 'Copper', note: 'Warm rust, own colours', sw: ['#211b1b', '#ffa98e'] },
  { id: 'midnight', name: 'Midnight Glass', note: 'Liquid glass, deep and dark', sw: ['#101b30', '#b0dbff'] },
  { id: 'pearl', name: 'Pearl Glass', note: 'Liquid glass, pale and light', sw: ['#edf2fb', '#3056a2'] },
];

export const COLORS = [
  { id: 'own', name: 'Style colours', note: 'The style’s own palette', sw: ['#5b5b66', '#d9d9de'] },
  { id: 'blue', name: 'Blue', note: 'Navy, light-blue accent', sw: ['#18395f', '#a7d0ff'] },
  { id: 'red', name: 'Red', note: '#701705', sw: ['#701705', '#ffad99'] },
  { id: 'dune', name: 'Dune', note: 'Sand and brown', sw: ['#5b3519', '#f2b766'] },
  { id: 'doomsday', name: 'Doomsday', note: 'Avengers: Doomsday', sw: ['#16231d', '#8ef0b0'] },
  { id: 'christmas', name: 'Christmas', note: 'Red and green', sw: ['#8b1515', '#1f7a45'] },
  { id: 'newyear', name: 'New Year', note: 'Midnight and gold', sw: ['#0b1233', '#f5c451'] },
  { id: 'wine', name: 'Wine red', note: 'Plum and rose', sw: ['#2a1b27', '#ffadc9'] },
  { id: 'white', name: 'White', note: 'White and black', sw: ['#ffffff', '#111111'] },
  { id: 'black', name: 'Black', note: 'Black and white', sw: ['#0a0a0a', '#ffffff'] },
  { id: 'lightblue', name: 'Light blue', note: 'Pale blue, blue accent', sw: ['#eef4fa', '#2a6db3'] },
  { id: 'darkblue', name: 'Dark blue', note: 'Deep navy', sw: ['#0e1a2b', '#7fb6ff'] },
  // the four houses of Hogwarts (Harry Potter)
  { id: 'gryffindor', name: 'Gryffindor', note: 'Scarlet and gold', sw: ['#740001', '#d3a625'] },
  { id: 'hufflepuff', name: 'Hufflepuff', note: 'Yellow and black', sw: ['#372e29', '#ecb939'] },
  { id: 'ravenclaw', name: 'Ravenclaw', note: 'Blue and bronze', sw: ['#0e1a40', '#946b2d'] },
  { id: 'slytherin', name: 'Slytherin', note: 'Green and silver', sw: ['#1a472a', '#aaaaaa'] },
];

// Styles that keep their own colours: the colour choice does not change them (a page can list in `colored` the
// ones it builds in every colour instead: Copper on My Projects).
export const OWN_COLOR_STYLES = ['old', 'copper'];

export const SIZES = ['web', 'mobile']; // computers and phones (640px and narrower)

const ALL_COLORS = ['blue', 'red', 'dune', 'doomsday', 'christmas', 'newyear', 'wine', 'white', 'black', 'lightblue', 'darkblue',
  'gryffindor', 'hufflepuff', 'ravenclaw', 'slytherin'];
const PORTFOLIO = ['arctic', 'signature', 'journal', 'bento', 'cinema', 'research', 'swiss', 'masonry'];

export const PAGES = {
  // downloads: what the CV's "Download CV" button gives (first = default): 'page' = print/save-PDF of the page,
  // 'pdf' = the résumé file public/assets/documents/farhad-shadmand-resume.pdf
  // focus: parts of the CV can be added to or removed from a focus area's highlight in the panel
  cv: { path: '/cv', title: 'CV', styles: ['classic', 'cinema', 'cinema2', 'cinema2curve', 'old', 'glass', 'spotlight', 'arctic', 'signature', 'journal', 'bento', 'research', 'swiss', 'masonry', 'copper', 'midnight', 'pearl'], colors: ALL_COLORS, downloads: ['page', 'pdf'], focus: true, sections: true, mnav: true, content: 'cv', toggle: true, shown: true },
  'my-projects': { path: '/my-projects', title: 'My Projects', content: 'projects', heroMedia: true, styles: ['glass', 'spotlight', 'old', 'classic', 'cinema', 'cinema2', 'cinema2curve', 'arctic', 'signature', 'journal', 'bento', 'research', 'swiss', 'masonry', 'copper', 'midnight', 'pearl'], colors: ALL_COLORS, colored: ['copper'], toggle: true, shown: true },
  // Researcher and Image Gallery share portfolio.css. toggle: the panel can hide the page from the public; shown: public until switched off (otherwise hidden by
  // default; worker/index.js answers 404 and site.js hides its menu links). gallery: the panel edits the photos
  // (worker/gallery.js). research: the panel edits the table rows (worker/research.js).
  researcher: { path: '/researcher', title: 'Researcher', styles: [...PORTFOLIO, 'classic', 'cinema2', 'cinema2curve', 'glass', 'spotlight', 'copper', 'old'], colors: ['own', ...ALL_COLORS], toggle: true, research: true, portrait: true, content: 'researcher' },
  'image-gallery': { path: '/image-gallery', title: 'Image Gallery', styles: ['cinema', ...PORTFOLIO.filter((s) => s !== 'cinema'), 'classic', 'cinema2', 'cinema2curve', 'glass', 'spotlight', 'copper', 'old'], colors: ['own', ...ALL_COLORS], toggle: true, gallery: true },
  blog: { path: '/blog', title: 'Blog', styles: ['classic', 'copper', 'cinema', 'cinema2', 'cinema2curve', 'glass', 'spotlight', 'arctic', 'signature', 'journal', 'bento', 'research', 'swiss', 'masonry'], colors: ALL_COLORS, toggle: true, shown: true, banner: true },
  'ai-twin': { path: '/ai-twin', title: 'AI Twin', compose: true, styles: ['glass', 'old', 'classic', 'cinema', 'cinema2', 'cinema2curve', 'spotlight', 'arctic', 'signature', 'journal', 'bento', 'research', 'swiss', 'masonry', 'copper'], colors: ALL_COLORS, toggle: true, shown: true },
  home: { path: '/', title: 'Home', styles: [], colors: [] },
  // Data: private page, only in the panel (/panel/data); visitors always get 404 at /data (PANEL_ONLY in worker/index.js).
  // T-801 question/answer history and blog community moderation (accounts, comments, likes); public/data.html.
  data: { path: '/data', title: 'Data', panelOnly: true, styles: [], colors: [] },
  // The T-801 chat button on every page (public/t801.js): not a page, so no path and no /panel/t801; its controls
  // open beside the chat when it is clicked in any panel. Default = Old, the widget's original look.
  // trace: the vertical Trajectory strip beside the open chat on computers, shown to visitors or not (KV trace:t801, default off)
  t801: { path: null, title: 'T-801 chatbot', widget: true, trace: true, compose: true, styles: ['old', 'classic', 'cinema', 'cinema2', 'cinema2curve', 'glass', 'spotlight', 'arctic', 'signature', 'journal', 'bento', 'research', 'swiss', 'masonry', 'copper'], colors: ALL_COLORS, toggle: true, shown: true },
};

// Before the Control Panel, each page stored one combined value in KV "style:<page>" (and "color:<page>").
// Turns such a value into { style, color } so old settings and schedules keep working.
export function fromOld(id, value, color) {
  const p = PAGES[id];
  if (!p || !p.styles.length) return null;
  const def = { style: p.styles[0], color: p.colors[0] };
  const v = String(value || '');
  let out = null;
  if (id === 'cv') {
    const m = v.match(/^(blue|red|dune|avengers|christmas|newyear)(-cinema)?$/);
    if (m) out = { style: m[2] ? 'cinema' : 'classic', color: m[1] === 'avengers' ? 'doomsday' : m[1] };
  } else if (id === 'my-projects') {
    const m = v.match(/^(blue|wine)-(glass|spotlight)$/);
    if (m) out = { style: m[2], color: m[1] };
  } else if (id === 'blog') {
    if (v === 'navy') out = { style: 'classic', color: 'blue' };
    else if (v === 'wine') out = { style: 'classic', color: 'wine' };
    else if (v === 'copper') out = { style: 'copper', color: 'blue' };
  } else if (id === 'ai-twin') {
    if (v === 'glass' || v === 'old') out = { style: v, color: 'blue' };
  } else if (p.colors.includes('own')) {
    const s = v === 'atlas' ? 'research' : v;
    if (p.styles.includes(s)) out = { style: s, color: p.colors.includes(color) ? color : 'own' };
  }
  return out || (v ? null : def);
}

// Other spellings people type after /panel/ (my project, myprojects, aitwin, index …): compared without
// spaces, dashes or underscores, case ignored. Returns the PAGES key or ''.
const ALIASES = { tracking: 'data', track: 'data', history: 'data', insights: 'data', stats: 'data', myproject: 'my-projects', projects: 'my-projects', project: 'my-projects', twin: 'ai-twin', index: 'home',
  research: 'researcher', gallery: 'image-gallery', images: 'image-gallery', photos: 'image-gallery' };
// Pages the panel can hide, by their public path: { '/researcher': 'researcher', … }.
// Panel-only pages, by their public path (and .html): visitors always get 404 there.
export const PANEL_ONLY = Object.fromEntries(Object.entries(PAGES).filter(([, p]) => p.panelOnly && p.path)
  .flatMap(([id, p]) => [[p.path, id], [p.path + '.html', id]]));
export const TOGGLED = Object.fromEntries(Object.entries(PAGES).filter(([, p]) => p.toggle && p.path).map(([id, p]) => [p.path, id]));

export function pageId(raw) {
  let s = raw;
  try { s = decodeURIComponent(raw); } catch (e) { /* keep raw */ }
  s = s.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const id of Object.keys(PAGES)) if (!PAGES[id].widget && id.replace(/-/g, '') === s) return id;
  return ALIASES[s] || '';
}
