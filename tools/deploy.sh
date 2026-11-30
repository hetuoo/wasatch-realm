#!/usr/bin/env bash
# Build the public game (no AI chat, no mic) and publish it to the live folder served at wasatchrealm.hetuu.net.
# The live server (systemd user unit wasatch-realm) serves ~/.local/share/wasatch/live, so dev work never touches it.
set -euo pipefail
cd "$(dirname "$0")/.."
LIVE="$HOME/.local/share/wasatch/live"
OUT="$(mktemp -d)"
VITE_PUBLIC=1 npx vite build --outDir "$OUT" --emptyOutDir
mkdir -p "$LIVE"
rsync -a --delete "$OUT"/ "$LIVE"/
# gzipped twins of the map files (the server sends them to browsers that take gzip)
find "$LIVE" -maxdepth 2 \( -name "*.bin" -o -name "*.d16" \) -path "*/data*" -exec gzip -9kf {} \;
rm -rf "$OUT"
systemctl --user daemon-reload 2>/dev/null || true   # pick up any change to the service (sandbox paths)
systemctl --user restart wasatch-realm 2>/dev/null || true
echo "deployed $(git rev-parse --short HEAD)$(git diff --quiet || echo '+changes') to $LIVE"
