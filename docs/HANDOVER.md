# Hand-over

For whoever (person or agent) continues this project from `~/Developer/Operation`.
Read in this order: this file → `PROJECT-CONTEXT.md` → `DECISIONS.md` → `ROADMAP.md` →
`design-system/README.md` → `ARCHITECTURE.md` → `migration/m6.4a/README.md` → `migration/m6.3/README.md` → `migration/m6.2/README.md` → `migration/m6.1/README.md` → `migration/m5/README.md` → `migration/m4.1/README.md` → `migration/m4/README.md` → `migration/m3/README.md` → `migration/m2/README.md` → `migration/m1/README.md` →
`migration/relocation/RELOCATION-REPORT.md`.

## Where things stand (2026-12-22)

- Working copy: `~/Developer/Operation` (local, not iCloud-synced). Original:
  `~/Desktop/Operation` (iCloud Desktop), left untouched; deleting it is the owner's manual decision.
- M0, M1, M2, M3 and **M3.5 approved** (M3.5 on 2026-12-20); relocation complete. The approved
  design specification is in `docs/design-system/` (decisions DS-01 … DS-18 in `README.md` §5,
  six with conditions).
- **M4 (dashboard shell and widgets):** functional and technical completion approved (`880806c`,
  M4.1 `6503a6a`); evidence in `docs/migration/m4/` and `docs/migration/m4.1/`. Final integrated
  visual acceptance follows M6.
- **M5 (ECharts analytics):** functional and technical completion approved (`9a229b2`); evidence
  in `docs/migration/m5/`. M6 is split into M6.1–M6.4 (see `ROADMAP.md`), each separately
  approved.
- **M6.1 (Three.js engine foundation and asset pipeline):** **approved by the owner** at
  `31d31b6` (2026-12-22); evidence in `docs/migration/m6.1/`. The 11 library GLBs are served from
  `public/assets/models/library/` (`npm run assets:check`); the engine lives in
  `src/app/visualization/engine/` (pure modules + lazy `webgl/` chunk).
- **M6.2 (cinematic Infrastructure scene, Design 02):** technical completion **approved** at
  `809140d` (2026-12-22); final visual acceptance in M6.4. Evidence, Design 02 comparison and
  DS-18 asset reassessment in `docs/migration/m6.2/`. M6.3 authorized 2026-12-22.
- **M6.3 (holographic Live Network and cybersecurity visualization, Design 03):** functional and
  technical completion **approved** at `f3b141a` (2026-12-22); final visual approval pending.
  Evidence, Design 03 comparison, performance and the M6.2 visual issues carried to M6.4 in
  `docs/migration/m6.3/`.
- **M6.4A (cinematic scene composition and visual refinement):** delivered 2026-12-22,
  **awaiting the owner's visual approval**; evidence, before/after and Design 02/03 comparisons,
  orthographic/perspective comparison, recording and performance in `docs/migration/m6.4a/`. No
  asset files changed. **Do not begin M6.4B, M6.4C or M7 until the owner gives visual approval.**
- Official visual references: `docs/design-references/design-02.png` and `design-03.png`
  (committed in `7f88cde`, checksums in `design-system/README.md`), plus the original JPEG
  uploads `design-0{2,3}-original.jpg` (`7e6e3c0`). The approved references take precedence over
  the legacy dashboard appearance; functional parity remains mandatory.
- The legacy domain lives in `src/app/core/{models,domain}` (M2, golden-tested). M3 added the
  replaceable monitoring provider (`core/providers`), Signals stores (`core/state`) and Arabic/
  English localization (`core/i18n`, `public/assets/i18n`); contracts in
  `docs/migration/m3/README.md`.
- The app renders the M4 dashboard (`src/app/features/dashboard/`, `src/app/visualization/components/`)
  on the approved design system (`src/styles/tokens/`). Analytics charts are ECharts (M5,
  `src/app/shared/charts/`). The Infrastructure view is the M6.2 Design 02 scene (plinths, status
  rings and beacons, links, data-flow particles, hover/selection/incident focus); Live Network
  Topology is the M6.3 Design 03 holographic globe (11 hubs, 142 devices, links, pulses,
  cybersecurity incident encoding) above the 11-model infrastructure platform, in the same
  engine; M6.4A refined both (screen-space globe layout, horseshoe platform, obstacle-aware
  labels with leaders, separate incident chips, panel safe-area framing). The M3 integration
  harness was removed in M4.1.
- Root dependencies installed (588 packages) from the committed lockfile; no new dependencies in
  M4–M6.4A. Builds, unit tests (755) and E2E tests (49, development and production) are green.
- Development builds only: `localStorage.setItem('omc.dev.camera', 'persp')` switches the scene to
  the perspective comparison camera (D-M6.4A-08); remove the key to return to orthographic.
- Port 4200 may be held by an unrelated local project's dev server; run this app with
  `npx ng serve --port 4201` and E2E with `OMC_E2E_PORT=4201`. Under heavy iCloud sync load use
  `npx playwright test --workers=2` (M6.2 README §5).
- Bundled third-party assets (fonts, icons) are listed in `THIRD-PARTY-NOTICES.md`; the
  "Uicons by Flaticon" credit in the help popover must stay.

## Git

Branch `main`; remote `origin` = `github.com/Ameera-Taqi/Operation` over SSH
(`git@github.com-ameera:Ameera-Taqi/Operation.git`, key alias in `~/.ssh/config`). Pushed once on
the owner's instruction (2026-12-23, `c58b9db` and the baseline tag); push only when the owner asks.
Tag `baseline/pre-angular` → `e1adf4a` (unchanged); local tag `checkpoint/pre-cleanup-2026-12-23`
→ `c58b9db` (not pushed).

| Commit | Content |
|---|---|
| `e1adf4a` | Baseline: legacy prototype (pre-Angular) |
| `9cb1ee2`, `c7916a8` | M0 backup/verification tooling and legacy reorganisation |
| `b3dc053` | Relocation: absolute → relative paths |
| `1555002` | Relocation records and recovered project context (as recovered) |
| `6b35075` | M1 Angular foundation, `package-lock.json`, `.npmrc` workaround, modular structure, test setup |
| `0fcadb7` | M1 documentation updates and evidence (`docs/migration/m1/`) |
| `ba9d558` | M2 domain models, domain, golden parity harness, goldens, tests, documentation and evidence (`docs/migration/m2/`) |
| `c35610d` | M3 providers, stores, localization, translation files, integration harness, tests, documentation and evidence (`docs/migration/m3/`) |
| `7f88cde` | Approved Design 02 / Design 03 visual references (`docs/design-references/`) |
| `98b32b0` | M3.5 design system and visual architecture proposal (`docs/design-system/`), project documentation updates, integrity log (`docs/migration/m3.5/`) |
| `7e6e3c0` | Original JPEG uploads of Design 02 / Design 03 (`design-0{2,3}-original.jpg`) |
| `4b1ea85` | Design specification revised per the owner's conditions (DS-01, 06, 09, 11, 13, 18); M3.5 marked approved |
| `880806c` | M4 dashboard shell and widgets, tokens, fonts, icons, tests, screenshots and evidence (`docs/migration/m4/`) |
| `6503a6a` | M4.1 harness removal, production E2E, stylesheet warning fix, visual refinement, evidence (`docs/migration/m4.1/`) |
| `9a229b2` | M5 ECharts directive and runtime, analytics charts, tests, screenshots and evidence (`docs/migration/m5/`) |
| `f5bbdf2` | Unused `chart.pending` key removed; M5 approval and M6 split recorded |
| `31d31b6` | M6.1 library GLB copies and `assets:check`, engine foundation, scene viewport, spike, tests, screenshots and evidence (`docs/migration/m6.1/`) |
| `809140d` | M6.1 approval recorded; Design 02 Infrastructure scene (plinths, status indicators, links, particles, emphasis, panel-aware camera), tests, screenshots, close-ups, comparison and evidence (`docs/migration/m6.2/`) |
| `f3b141a` | M6.2 approval recorded; Design 03 Live Network globe, infrastructure platform, cybersecurity incident encoding, network E2E suite, tests, screenshots, comparison and evidence (`docs/migration/m6.3/`) |
| `c58b9db` | M6.3 approval recorded; screen-space globe layout, horseshoe platform, Design 02 refinement, smart labels, incident chips, dashboard fixes, dev perspective comparison, composition E2E suite, screenshots, comparisons, recording and evidence (`docs/migration/m6.4a/`) |
| Cleanup commit | Pre-redesign cleanup: generated outputs removed, obsolete `.gitkeep`, dead `.omc-pending` style and `viz.pending` key removed, `.gitignore` extended, report and evidence (`docs/migration/cleanup-2026-12/`) |

## Before doing anything else

0. The pre-redesign cleanup (`docs/migration/cleanup-2026-12/README.md`) awaits the owner's
   approval; **do not begin the visual redesign before it.**
1. M6.4A awaits the owner's visual approval (M6.3 and M6.2 final visual approval also pending);
   **do not begin M6.4B, M6.4C or M7 until the owner approves.** Remaining compromises in
   `docs/migration/m6.4a/README.md` §8. Asset changes proposed in `docs/migration/m6.2/README.md`
   §7 need separate approval.
2. Later milestones follow `docs/design-system/IMPLEMENTATION-PLAN.md`. Open M4 items are listed
   in `docs/migration/m4/README.md` → Deferred / outstanding.
3. An explicit visual approval of the legacy dashboard is not recorded; the legacy app is the
   functional reference only, and the standing rule "do not proceed to the internal pages until
   the dashboard receives explicit approval" still applies.
4. Approvals still needed for: a real clean `npm ci`, any dependency/browser download, any Angular,
   Node or npm upgrade, removing `legacy-peer-deps`, deleting files, pushing to a remote.

## Everyday commands

```bash
cd ~/Developer/Operation
npm start                      # Angular dev server → http://localhost:4200
npm run build                  # production build (dist/)
npm run build:dev              # development build
npm test                       # Vitest unit tests (src/**/*.spec.ts), incl. legacy parity
npm run parity:golden -- /tmp/golden-check   # re-extract legacy goldens elsewhere, then diff -r with src/app/core/domain/parity/golden
npm run i18n:extract           # regenerate public/assets/i18n/{ar,en}.json + i18n golden from legacy translations.js
npx tsc -p tsconfig.app.json --noEmit && npx tsc -p tsconfig.spec.json --noEmit && npx tsc -p e2e/tsconfig.json --noEmit

# E2E (e2e/**/*.e2e.ts). Needs a browser without downloading one — pick one:
OMC_E2E_CHANNEL=chrome npm run e2e                          # installed Google Chrome
PLAYWRIGHT_BROWSERS_PATH=/path/to/ms-playwright npm run e2e  # existing Playwright 1.66 cache
OMC_E2E_CHANNEL=chrome npm run e2e:prod                     # production build, served by tools/e2e/serve-static.mjs on :4300
npm run tokens:check                                        # status colours: domain vs SCSS tokens
npm run assets:check                                        # library GLB copies vs blender/library/glb and the M0 manifest
OMC_E2E_PORT=4201 OMC_E2E_CHANNEL=chrome npm run e2e        # if :4200 is used by another local server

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

- Disk: 8.2–8.6 GiB free during M5, 12–16 GiB after the 2026-12-22 restart, 11–12 GiB during M6.3, 8.85–10.7 GiB during M6.4A; 8 GiB safety threshold. Avoid further downloads; free
  space before the asset- and browser-heavy milestones. The full legacy regression has been
  deferred since M2; E2E runs against both the development server and the production build (M4.1).
- Translation files are generated (`npm run i18n:extract`); add non-legacy keys to
  `tools/i18n/supplementary-translations.json`, never by editing the JSON output (D-M3-03).
- Golden snapshots (`src/app/core/domain/parity/golden/`) are generated, never hand-edited; parity
  failures mean the TypeScript domain diverged from legacy (D-M2-03).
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
