# M0 — Baseline structure of the legacy prototype

Recorded on 2026-12-19, before any Phase 04 (Angular migration) change.
Git baseline: commit `e1adf4a01170fd5616a3493b22ce2a19b00b8a16`, annotated tag `baseline/pre-angular`.
Backup: `backups/omc-baseline-2026-12-19.tar.gz` (see `BACKUP-VERIFICATION.md`).

At baseline the project root `Operation/` contained only `prototype/` (plus a macOS `.DS_Store`).
`prototype/` held 540 files / 138 MB (293 files excluding `node_modules/`).

## `prototype/` at baseline

| Path | Content |
|---|---|
| `index.html` | Dashboard entry. Three.js 0.170.0 via CDN import map, Flaticon UIcons stylesheets. |
| `model-preview.html` | Standalone GLB preview page. |
| `serve.json` | `serve` config (no-cache headers). |
| `package.json`, `package-lock.json` | Dev tooling only: `playwright`, `serve-handler`. `npm start` → `npx serve -l 4173`. |
| `README.md`, `DESIGN-SPEC.md` | Prototype documentation and design spec. |
| `scripts/` | 12 ES modules (see below). |
| `styles/` | `tokens.css`, `dashboard.css`, `components.css`. |
| `assets/models/` | Served GLBs: `data_center_v01.glb`, `server-rack*.glb`, `desk-workstation.glb`, `library/*_v01.glb` (11 Blender library GLBs), `LICENSE.txt`, `DATA_CENTER_ASSET.md`. |
| `references/` | `approved-dashboard.png/.webp` (Phase 01 visual reference). |
| `vendor/uicons/` | Flaticon UIcons 3.3.1 (CSS + fonts + LICENSE). |
| `blender/` | Blender sources: `library/` (11 `.blend`, 11 `.glb`, metadata JSON, renders, showcase/contact sheet, `build.py`, `composition.py`, `lib/`, `assets/`, `run_library.sh`), `assets/data_center/*.blend`, `scripts/` (data-center generator), `pipeline/common.py`, `exports/data_center_v01.glb`, `renders/`. |
| `validation/` | Regression scripts (`validate-phase01/02/03.mjs`, `capture-i18n.mjs`, capture/diagnostic helpers), result JSON, reports (`VALIDATION-REPORT.md`, `DATA-CENTER-GLB-REPORT.md`), `screenshots/` (~60 MB), `backup/` (historic stub + Phase 02 file backups). |

### `prototype/scripts/` (functional reference for the migration)

| Module | Responsibility |
|---|---|
| `mock-data.js` | Simulated assets, links, alerts, KPIs, network topology seed data. |
| `simulation-engine.js` | `SimulationEngine`: 10 scenarios, tick loop, mutates state in place. |
| `monitoring-state.js` | `deriveMonitoringState`: health, KPI, alert aggregation. |
| `kpi-thresholds.js` | KPI threshold rules. |
| `data-provider.js` | Replaceable provider contract: `subscribe(fn(state, reason))`, `getState`, `getScenarioId`, `selectAsset`, `focusAlert`, `applyScenario`, `isSimulated`. |
| `asset-factory.js` | GLB library loader (module-level template cache), procedural fallbacks. |
| `infrastructure-view.js` | Three.js infrastructure scene (labels, declutter, camera, reset view). |
| `network-topology.js` | Three.js live network topology scene. |
| `path-overlay.js` | Topology path / flow overlay. |
| `icons.js` | UIcons mapping helpers. |
| `translations.js` | Arabic / English dictionaries (~328 keys each, 18 function-valued). |
| `app.js` | DOM orchestration: KPIs, health, alerts, details panel, asset rail, tooltips, language switch, test hooks (`window.__omc`, `__infraView`, `__topoView`, `__dcStatus`). |

## Files not tracked by Git (kept on disk and inside the backup archive)

`node_modules/` (247 files), `.DS_Store` (2), Python bytecode `__pycache__/*.pyc` (18), Blender autosave `data_center_v01.blend1` (1).

## Path couplings identified

- `blender/library/run_library.sh` runs `node blender/library/showcase/contact_sheet.mjs` from `blender/..`, so it resolves `playwright` from the `node_modules/` of the folder that contains `blender/`.
- Legacy validation scripts resolve output paths relative to the current working directory (`validation/...`) and must be run from the legacy app folder against `http://localhost:4173/`.
- The legacy app loads GLBs only from its own `assets/models/`; it does not read from `blender/`.
- Historical documents (`blender/README.md`, `blender/DATA_CENTER_DELIVERABLES.md`, `assets/models/DATA_CENTER_ASSET.md`, `validation/*.md`) mention `prototype/...` paths. They are historical records and were intentionally left unchanged; see `docs/migration/PATH-MAP.md`.
