#!/usr/bin/env bash
# Rebuild the full asset library, the composition preview and the contact sheet.
#   ./run_library.sh                 # everything
#   ./run_library.sh vpn firewall    # selected assets only (plus showcase)
set -euo pipefail
BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$HERE"

ASSETS="${*:-all}"
"$BLENDER" --background --python build.py -- $ASSETS
"$BLENDER" --background --python composition.py
(cd "$HERE/../.." && node blender/library/showcase/contact_sheet.mjs)
rm -f blend/*.blend1 showcase/*.blend1
