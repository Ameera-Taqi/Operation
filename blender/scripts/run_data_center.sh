#!/usr/bin/env bash
# Run Data Center generation in Blender background mode.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BLENDER="${BLENDER_BIN:-/Applications/Blender.app/Contents/MacOS/Blender}"
SCRIPT="$ROOT/scripts/generate_data_center.py"

if [[ ! -x "$BLENDER" ]]; then
  echo "Blender not found at: $BLENDER" >&2
  exit 1
fi

echo "Using: $BLENDER"
"$BLENDER" --background --python "$SCRIPT"
