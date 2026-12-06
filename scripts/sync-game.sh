#!/usr/bin/env bash
# Re-copy the shared game modules from the game's folder (the source of truth is game-generator:
# site/public/arcade/tower-of-anything). Usage: scripts/sync-game.sh <path-to-tower-of-anything-folder>
set -euo pipefail
src="${1:?usage: scripts/sync-game.sh <path to site/public/arcade/tower-of-anything>}"
dest="$(cd "$(dirname "$0")/.." && pwd)/game"
mkdir -p "$dest"
for f in interpreter.js lexicon.js combat.js; do
  [ -f "$src/$f" ] || { echo "missing $src/$f" >&2; exit 1; }
  cp "$src/$f" "$dest/$f"
done
# The modules are CommonJS/UMD; this keeps Node treating them that way whatever the parent package says.
printf '{"type":"commonjs"}\n' > "$dest/package.json"
node -e "const C=require('$dest/combat.js'); const d=C.createDuel({floor:1}); C.cast(d,0,'fireball'); C.tick(d,0.1); console.log('game modules OK')"
