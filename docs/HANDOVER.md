# Hand-over

For whoever (person or agent) continues this project from `~/Developer/Operation`.
Read in this order: this file → `PROJECT-CONTEXT.md` → `DECISIONS.md` → `ROADMAP.md` →
`ARCHITECTURE.md` → `migration/m1/README.md` → `migration/relocation/RELOCATION-REPORT.md`.

## Where things stand (2026-12-19)

- Working copy: `~/Developer/Operation` (local, not iCloud-synced). Original:
  `~/Desktop/Operation` (iCloud Desktop), left untouched; deleting it is the owner's manual decision.
- M0 approved; relocation complete. **M1 corrective actions complete — awaiting the owner's
  explicit approval.** **M2 must not start** until M1 is approved.
- Root dependencies installed (588 packages) from the committed lockfile; builds, unit tests and
  the E2E smoke test are green.
- The Angular app shows a neutral foundation placeholder; it is not a design. Visual design work
  waits for M3.5 and the original Design 02 / Design 03 images.

## Git

Branch `main`, no remote; nothing has been pushed. Tag `baseline/pre-angular` → `e1adf4a`
(unchanged).

| Commit | Content |
|---|---|
| `e1adf4a` | Baseline: legacy prototype (pre-Angular) |
| `9cb1ee2`, `c7916a8` | M0 backup/verification tooling and legacy reorganisation |
| `b3dc053` | Relocation: absolute → relative paths |
| `1555002` | Relocation records and recovered project context (as recovered) |
| `6b35075` | M1 Angular foundation, `package-lock.json`, `.npmrc` workaround, modular structure, test setup |
| next commit | M1 documentation updates and evidence (`docs/migration/m1/`) |

## Before doing anything else

1. Get the owner's explicit approval of M1 (`docs/ROADMAP.md` → M1 acceptance criteria).
2. Do not begin M2 until that approval; then follow the M2 scope only.
3. Still outstanding from the owner: the original Design 02 / Design 03 images (before M3.5); an
   explicit visual approval of the legacy dashboard is not recorded.
4. Approvals still needed for: a real clean `npm ci`, any dependency/browser download, any Angular,
   Node or npm upgrade, removing `legacy-peer-deps`, deleting files, pushing to a remote.

## Everyday commands

```bash
cd ~/Developer/Operation
npm start                      # Angular dev server → http://localhost:4200
npm run build                  # production build (dist/)
npm run build:dev              # development build
npm test                       # Vitest unit tests (src/**/*.spec.ts)
npx tsc -p tsconfig.app.json --noEmit && npx tsc -p tsconfig.spec.json --noEmit && npx tsc -p e2e/tsconfig.json --noEmit

# E2E (e2e/**/*.e2e.ts). Needs a browser without downloading one — pick one:
OMC_E2E_CHANNEL=chrome npm run e2e                          # installed Google Chrome
PLAYWRIGHT_BROWSERS_PATH=/path/to/ms-playwright npm run e2e  # existing Playwright 1.66 cache

cd ~/Developer/Operation/legacy && npx --yes serve -l 4173 .   # legacy dashboard → http://localhost:4173
cd ~/Developer/Operation && tools/backup/verify-backup.sh 2026-12-19   # backup integrity (extracts into backups/_restore-test-*, removed afterwards)
cd ~/Developer/Operation && node tools/backup/smoke-restored.mjs legacy   # quick headless smoke on :4180
```

Full legacy regression: serve `legacy/` on :4173, **copy** `legacy/validation/*.mjs` into a scratch
directory outside the repository (add a `node_modules` symlink to `legacy/node_modules`) and run the
copies from there. Running the originals overwrites tracked screenshots: `validate-phase01.mjs` and
`capture-i18n.mjs` write next to the script file regardless of the working directory (D-M1-07). Run
on a quiet machine and record the load average.

`npx serve` may download `serve` into the npm cache if it is not cached; `smoke-restored.mjs` uses
only `legacy/node_modules`.

## Opening the project in Cursor

1. In Cursor: **File → Open Folder…** → choose `~/Developer/Operation`, or in Terminal:
   `open -a Cursor ~/Developer/Operation`.
2. Close the old `~/Desktop/Operation` window so Cursor stops indexing it. Earlier chats stay
   attached to the old workspace; this `docs/` set replaces them as the project memory.
3. The background Cursor agent worker registered for `~/Desktop/Operation` (started 2026-12-18) still
   points at the old folder. If background/remote agents are used, register a worker for the new
   folder and retire the old one from Cursor's settings.

## Known open items

- Disk: ≈ 4.2 GB free on a 98 % full volume. Avoid further downloads; free space before the asset-
  and browser-heavy milestones.
- No Playwright browser in the standard cache (`~/Library/Caches/ms-playwright`). Installing
  Chromium there (`npx playwright install chromium`) needs owner approval.
- `legacy-peer-deps=true` is temporary (D-M1-02); 16 dev-tooling audit findings are accepted with
  monitoring (D-M1-03). Re-run `npm audit` and `npm audit --omit=dev` at every milestone gate.
- `.git/cursor/crepe/e1adf4a…/` carries a stale `com.apple.fileprovider.dir#N` attribute copied from
  the iCloud Desktop. It is a Cursor index folder (not project content) and is inert outside iCloud.
- Historical docs inside `legacy/` and `blender/` still say `prototype/…`; see
  `migration/PATH-MAP.md`.
- Regenerating the contact sheet (`blender/library/run_library.sh`) rewrites
  `contact_sheet.html` with absolute `file://` paths for the current location. Do not run it
  unless asked (Blender outputs are protected).
