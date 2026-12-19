# M0 — Backup and checksum verification

Executed 2026-12-19 (Asia/Kuwait, UTC+3), before Git initialisation and before any file move.

## Artefacts (all inside `Operation/backups/`)

| File | Purpose |
|---|---|
| `omc-baseline-2026-12-19.tar.gz` | Complete archive of `prototype/` including `node_modules/`, `.DS_Store`, bytecode caches and Blender autosave. 110,991,210 bytes, 542 entries (540 files + 2 symlinks in `node_modules/.bin`). Not tracked by Git (size); kept on disk. |
| `omc-baseline-2026-12-19.tar.gz.sha256` | Archive checksum: `390cfbe782e7ddd987e971a41138045693021f180c2032e30f10b9880614f9c9`. |
| `omc-baseline-2026-12-19.files.sha256` | SHA-256 manifest of every one of the 540 files (paths relative to `Operation/`). |
| `omc-baseline-2026-12-19.restore-check.log` | Output of `shasum -c` against the restored copy (540 × `OK`). |

## Verification performed

| Check | Result |
|---|---|
| `gzip -t` archive integrity | OK |
| Archive SHA-256 vs recorded checksum | OK |
| Full extraction into a scratch folder | 540 files restored |
| Per-file SHA-256 of restored copy vs manifest | 540 / 540 OK, 0 mismatches |
| Functional restorability: restored copy served on port 4180 and opened in headless Chromium (Playwright 1.66.0) | Booted with scenario `normal`, 3D canvas present, 11 asset-rail entries, KPI cards rendered, `lang=ar dir=rtl`, 0 page errors |
| Repeat of all checks via `tools/backup/verify-backup.sh 2026-12-19` (with `SMOKE=1`) | `backup 2026-12-19: VERIFIED` |

The scratch extraction is deleted automatically after each verification run; no project file was deleted.

## How to re-verify or restore

```bash
cd Operation
tools/backup/verify-backup.sh 2026-12-19            # integrity + checksums
SMOKE=1 tools/backup/verify-backup.sh 2026-12-19    # + functional browser smoke (needs Playwright browsers)

# Full restore of the pre-migration prototype into a new folder:
mkdir restore && tar -xzf backups/omc-baseline-2026-12-19.tar.gz -C restore
# or, from Git (tracked files only, no node_modules):
mkdir restore-git && git archive baseline/pre-angular | tar -x -C restore-git
```
