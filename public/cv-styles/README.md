# CV styles

One file per CV style chosen in the Control Panel (`/panel/cv`). `public/site-style.js` sets
`html[data-cv-layout="<style>"]` (plus `data-cv-accent` = the colour, used by `cv-exec.css` for the `--x-*` palette).
Every rule here is scoped to `html[data-cv-layout="<style>"] body.cv-exec` and must work on computers and on phones
(`body.cv-m`, the accordion layout for ≤640px), in light and dark theme (`html[data-theme]`).
`classic` (cv-exec.css alone) and `cinema` (cv-exec.css, `data-cv-accent$="-cinema"`) need no file here.
Styles that take the chosen colour read the `--x-*` variables; `old` and `copper` keep their own colours; `midnight` and `pearl` read `html[data-site-color]` in `liquid.css` (Blue = their original palettes).
`liquid.css` holds both Liquid Glass styles, `midnight` (Midnight Glass) and `pearl` (Pearl Glass), after
~/Documents/VisTeamPro/Programming11/Farhad-CV-Liquid-Glass/site (glass.css + midnight.css/pearl.css); they ignore the
site's light/dark switch and are screen-only (printing keeps the classic layout).

`liquid-buttons.css` (loaded after all the others) gives the header buttons of the styles that show the contacts as
icons — Cinema, Cinema 2 / Cinema 2 Curve, Bento, Midnight Glass, Pearl Glass — rising water on hover: Download CV
becomes an icon like the contact icons, and each button grows to show its text (the contact's `aria-label`). A new
style with icon contacts joins by adding its id to the selector lists and setting its `--lb-*` values there.
