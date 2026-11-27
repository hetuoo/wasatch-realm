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
rm -rf "$OUT"
systemctl --user restart wasatch-realm 2>/dev/null || true
echo "deployed $(git rev-parse --short HEAD)$(git diff --quiet || echo '+changes') to $LIVE"
