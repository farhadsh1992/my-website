#!/bin/bash
# Run the whole site locally at http://localhost:8788 (wrangler dev), with /panel working.
# Usage: ./run_local.sh        (Ctrl+C stops it; run it again after editing files)
# The local panel password lives in .dev.vars in this folder (gitignored): PANEL_PASSWORD=...
set -e
SRC="$(cd "$(dirname "$0")" && pwd)"
DEV="$HOME/webiste-dev"

if ! grep -q '^PANEL_PASSWORD=.' "$SRC/.dev.vars" 2>/dev/null; then
  echo "No local password: create $SRC/.dev.vars with a line PANEL_PASSWORD=yourpassword"; exit 1
fi

# 1. copy the project without intro.mp4 (> 25 MB, wrangler refuses it) and folders the site does not need;
#    .wrangler is kept so local saved settings survive
rsync -a --delete \
  --exclude 'public/intro.mp4' --exclude '.wrangler' --exclude '.git' --exclude 'node_modules' \
  --exclude 'add_to_blogs' --exclude 'archive' --exclude 'farhad_digital_twin' \
  "$SRC/" "$DEV/"

# 2. the password always comes from this folder's .dev.vars (copied above), so it can never go stale
echo "Local panel password: $(sed -n 's/^PANEL_PASSWORD=//p' "$DEV/.dev.vars")"

# 3. clear any "Too many wrong passwords" lock left in the local store
cd "$DEV"
for k in "fail:::1" "fail:unknown" "fail:127.0.0.1"; do
  npx --yes wrangler kv key delete "$k" --binding CV_SETTINGS --local >/dev/null 2>&1 || true
done

# 4. stop an older local server on 8788, then start
lsof -ti tcp:8788 | xargs kill 2>/dev/null || true
exec npx --yes wrangler dev --port 8788
