# Path map — legacy prototype reorganisation (M0)

Performed with `git mv` on 2026-12-19, after the backup archive and checksum manifest were verified.
No file was deleted or modified by the move; all 540 files were re-verified against the baseline
SHA-256 manifest at their new locations (540 / 540 OK). Git records 271 pure renames.

| Before (baseline tag `baseline/pre-angular`) | After |
|---|---|
| `prototype/` (dashboard app, scripts, styles, assets, references, vendor, validation) | `legacy/` |
| `prototype/blender/` | `blender/` |

Notes

- Historical documents inside `legacy/` and `blender/` still mention `prototype/...` paths
  (e.g. `blender/README.md`, `blender/DATA_CENTER_DELIVERABLES.md`, `legacy/validation/*.md`).
  They are records of earlier phases and were intentionally not rewritten. Read
  `prototype/blender/…` as `blender/…` and any other `prototype/…` as `legacy/…`.
- `blender/library/run_library.sh` runs the contact-sheet step from `blender/..`, which is now the
  project root; `playwright` resolves from the root `node_modules/` installed in M1.
- The legacy app is self-contained in `legacy/` (its GLBs live in `legacy/assets/models/`), so the
  move did not change any runtime path.
