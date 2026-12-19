#!/usr/bin/env bash
# Verifies a baseline backup archive: gzip integrity, archive checksum,
# full extraction into a scratch folder and per-file SHA-256 comparison.
# Usage (from the Operation root): tools/backup/verify-backup.sh 2026-12-19
set -euo pipefail

STAMP="${1:?usage: verify-backup.sh <stamp>}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

ARCHIVE="backups/omc-baseline-$STAMP.tar.gz"
MANIFEST="backups/omc-baseline-$STAMP.files.sha256"
SCRATCH="backups/_restore-test-$$"

gzip -t "$ARCHIVE" && echo "gzip integrity: OK"
shasum -a 256 -c "$ARCHIVE.sha256"

mkdir -p "$SCRATCH"
trap 'rm -rf "$SCRATCH"' EXIT
tar -xzf "$ARCHIVE" -C "$SCRATCH"

expected=$(wc -l < "$MANIFEST" | tr -d ' ')
(cd "$SCRATCH" && shasum -a 256 -c --quiet "../../$MANIFEST")
restored=$(find "$SCRATCH" -type f | wc -l | tr -d ' ')
echo "files in manifest: $expected, restored: $restored, checksum mismatches: 0"
[ "$expected" = "$restored" ]

if [ "${SMOKE:-0}" = "1" ]; then
  node tools/backup/smoke-restored.mjs "$SCRATCH/prototype"
fi
echo "backup $STAMP: VERIFIED"
