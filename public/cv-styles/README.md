# CV styles

One file per CV style chosen in the Control Panel (`/panel/cv`). `public/site-style.js` sets
`html[data-cv-layout="<style>"]` (plus `data-cv-accent` = the colour, used by `cv-exec.css` for the `--x-*` palette).
Every rule here is scoped to `html[data-cv-layout="<style>"] body.cv-exec` and must work on computers and on phones
(`body.cv-m`, the accordion layout for ≤640px), in light and dark theme (`html[data-theme]`).
`classic` (cv-exec.css alone) and `cinema` (cv-exec.css, `data-cv-accent$="-cinema"`) need no file here.
Styles that take the chosen colour read the `--x-*` variables; `old` and `copper` keep their own colours.
