# Run the site locally (http://localhost:8788, panel at /panel/ai-twin)

```bash
cd ~/Documents/VisTeamPro/Programming11/webiste && ./run_local.sh
```

- Password: the one in `.dev.vars` in this folder (`PANEL_PASSWORD=...`, gitignored, never committed).
  To change it, edit that file and run the script again.
- Ctrl+C stops the server. After editing files, run the script again.
- The script copies the project to `~/webiste-dev` (without `public/intro.mp4`, which is over wrangler's 25 MB limit),
  clears any "Too many wrong passwords" lock, and starts `wrangler dev --port 8788`.
- Do NOT write `~/webiste-dev/.dev.vars` by hand: the script overwrites it from this folder.
