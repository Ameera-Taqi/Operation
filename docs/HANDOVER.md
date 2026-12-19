# Hand-over

For whoever (person or agent) continues this project from `~/Developer/Operation`.
Read in this order: this file → `PROJECT-CONTEXT.md` → `DECISIONS.md` → `ROADMAP.md` →
`ARCHITECTURE.md` → `migration/relocation/RELOCATION-REPORT.md`.

## Where things stand (2026-12-19)

- Working copy: `~/Developer/Operation` (local, not iCloud-synced). Original:
  `~/Desktop/Operation` (iCloud Desktop), left untouched; deleting it is the owner's manual decision.
- Git: branch `main`, HEAD `b3dc053` ("relocation: replace absolute paths with relative") on top of
  M0 `c7916a8`; tag `baseline/pre-angular` → `e1adf4a`. No remote; nothing has been pushed.
- M0 approved. **M1 paused** (uncommitted Angular scaffold at the root, nothing installed). **M2 not
  started.**
- Legacy dashboard runs from the new location (smoke-tested 2026-12-19). Its final visual approval is
  not recorded; internal pages stay blocked.

## Before doing anything else

Get explicit owner instructions for:

1. Approval of the relocation (`migration/relocation/RELOCATION-REPORT.md`).
2. The revised migration roadmap, M1/M2 scope, the Design System approval milestone, and the
   pending "changes" to the migration plan.
3. Which files are "Design 02" and "Design 03".
4. Whether to commit `docs/` (context set, `design-references/`, `migration/relocation/`,
   `migration/m0/legacy-regression-postmove/`) and, separately, the M1 scaffold.

Until then: no dependency installs, no M1/M2 work, no Blender/GLB changes, no dashboard redesign,
no remote push.

## Opening the project in Cursor

1. In Cursor: **File → Open Folder…** → choose `~/Developer/Operation` (in Finder: Go → Go to
   Folder… → `~/Developer/Operation`). Or in Terminal: `cursor ~/Developer/Operation` (if the
   `cursor` shell command is installed) or `open -a Cursor ~/Developer/Operation`.
2. Close the old `~/Desktop/Operation` window so Cursor stops indexing it. Earlier chats stay
   attached to the old workspace; this `docs/` set replaces them as the project memory.
3. The background Cursor agent worker registered for `~/Desktop/Operation` (started 2026-12-18) still
   points at the old folder. If background/remote agents are used, register a worker for the new
   folder and retire the old one from Cursor's settings.

## Everyday commands (no install needed)

```bash
cd ~/Developer/Operation/legacy && npx --yes serve -l 4173 .   # legacy dashboard → http://localhost:4173
cd ~/Developer/Operation && tools/backup/verify-backup.sh 2026-12-19   # backup integrity (extracts into backups/_restore-test-*, removed afterwards)
cd ~/Developer/Operation && node tools/backup/smoke-restored.mjs legacy   # quick headless smoke on :4180
cd ~/Developer/Operation/legacy && node validation/validate-phase03.mjs   # full Phase 03 regression (server on :4173 required)
```

`npx serve` may download `serve` into the npm cache if it is not cached; `smoke-restored.mjs` uses
only `legacy/node_modules`.

## Known open items

- Disk: ≈3.8 GB free on a ~99 % full volume — free space before any `npm install` (M1).
- `.git/cursor/crepe/e1adf4a…/` carries a stale `com.apple.fileprovider.dir#N` attribute copied from
  the iCloud Desktop. It is a Cursor index folder (not project content) and is inert outside iCloud.
- Historical docs inside `legacy/` and `blender/` still say `prototype/…`; see
  `migration/PATH-MAP.md`.
- Regenerating the contact sheet (`blender/library/run_library.sh`) rewrites
  `contact_sheet.html` with absolute `file://` paths for the current location, and requires a root
  `node_modules/` with Playwright (M1).
