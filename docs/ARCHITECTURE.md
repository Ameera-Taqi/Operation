# Architecture

Two applications share this repository root:

1. `legacy/` — the working prototype (functional and visual reference for the migration).
2. Root Angular workspace (`angular.json`, `package.json`, `src/`, `public/`, `tsconfig*.json`) —
   the Phase 04 migration target, currently an **uncommitted, uninstalled scaffold** (M1 paused).

## Repository layout

| Path | Content | Git |
|---|---|---|
| `legacy/` | Prototype app: `index.html`, `scripts/`, `styles/`, `assets/models/` (served GLBs), `vendor/uicons/`, `references/`, `validation/`, `serve.json`, `README.md`, `DESIGN-SPEC.md`. `node_modules/` (Playwright 1.66.0, serve-handler) on disk only. | tracked (except `node_modules/`) |
| `blender/` | Blender sources and outputs: `library/` (11 `.blend`, 11 `.glb`, metadata, renders, showcase, `build.py`, `composition.py`, `lib/`, `assets/`), `assets/data_center/`, `scripts/`, `pipeline/`, `exports/`, `renders/`. | tracked (except `.blend1`, `__pycache__`) |
| `backups/` | M0 archive `omc-baseline-2026-12-19.tar.gz` (on disk only) + `.sha256`, `.files.sha256` (540 entries, `prototype/…` paths), restore-check log. | manifests tracked, archive ignored |
| `docs/` | This context set, `design-references/`, `migration/` (M0 evidence, `PATH-MAP.md`, `relocation/`). | context docs + relocation records currently uncommitted |
| `tools/backup/` | `verify-backup.sh`, `smoke-restored.mjs`. | tracked |
| Root Angular files | `angular.json`, `package.json`, `src/`, `public/`, `tsconfig*.json`, `.editorconfig`, `.npmrc`, `.prettierrc`, `.vscode/` | **untracked** (M1 scaffold) |

## Legacy prototype (`legacy/`)

- Plain ES modules, no build step. Three.js **0.170.0** from CDN via import map (needs network);
  OrbitControls, GLTFLoader, CSS2DRenderer, post-processing (selective bloom).
- Served over HTTP (`npx serve -l 4173` or `npm run legacy:start` from the root once root
  dependencies exist; `serve.json` sets `Cache-Control: no-cache` for html/js/mjs/css).
- Fonts: Cairo (Arabic), Inter (English). Icons: Flaticon UIcons 3.3.1, vendored in
  `legacy/vendor/uicons/` (regular-rounded `fi-rr-*`, solid-rounded `fi-sr-*`; attribution required
  and present in `README.md` and the in-app help text).
- Design tokens: `legacy/styles/tokens.css`; spec in `legacy/DESIGN-SPEC.md`.

### Module responsibilities (`legacy/scripts/`)

| Module | Responsibility |
|---|---|
| `mock-data.js` | Simulated assets, links, groups, alerts, actions, services, KPIs, topology seed. |
| `simulation-engine.js` | `SimulationEngine`: 10 scenarios, tick loop, state mutation, update reasons (`scenario`, `selection`, `focus`, `activate`, `language`). |
| `monitoring-state.js` | `deriveMonitoringState`: single source of truth for health, distribution, KPIs, alerts. |
| `kpi-thresholds.js` | Configurable demo thresholds and status colours. |
| `data-provider.js` | Provider contract: `subscribe(fn(state, reason))`, `getState`, `getScenarioId`, `selectAsset`, `focusAlert`, `applyScenario`, `isSimulated` (property). Only the simulated provider exists. |
| `asset-factory.js` | GLB library loader (template cache) with procedural fallbacks; the Data Center location is never left empty. |
| `infrastructure-view.js` | Orthographic isometric scene, labels/declutter, framing (`_usableRect`, `_refineFit`, `_bestSpread`, panel/rail insets), reset view, `onUserCameraMove`. |
| `network-topology.js` | Perspective topology scene: data-driven nodes/links only, clusters, pulses, incident paths. |
| `path-overlay.js` | Topology path / flow overlay. |
| `icons.js` | UIcons mapping (`TYPE_ICON`, `DEVICE_ICON`, `STATUS_ICON`, `icon()`, `iconNameFor()`). |
| `translations.js` | AR/EN dictionaries (~328 keys each). |
| `app.js` | DOM orchestration: cards, alerts, details panels, asset rail, tooltips, language switch, test hooks (`window.__omc`, `__infraView`, `__topoView`, `__dcStatus`). |

### Validation

`legacy/validation/validate-phase01.mjs`, `capture-i18n.mjs`, `validate-phase02.mjs` (69 checks),
`validate-phase03.mjs` (109 checks); run from `legacy/` against `http://localhost:4173/` with
Playwright (`--use-angle=metal` on this Mac). Evidence in `docs/migration/m0/legacy-regression*`.

## Angular target (Phase 04) — what is actually recorded

### Decisions recorded from the migration questionnaire (2026-12-19)

Selected option labels, verbatim:

| Question | Selected option |
|---|---|
| "Which Angular version? Angular 22 needs Node 22.22.3 or newer, but this machine has Node 22.21.0." | "Angular 21.2 with the current Node, upgrading to 22 later" |
| "Where should the current prototype live during and after the migration?" | "Rename prototype/ to legacy/ after the git baseline, and move blender/ to the project root later with checksum checks" (done in M0) |
| "May Milestone 0 initialize git at the project root with a baseline tag, an archive and a checksum manifest?" | "Yes, initialize git and create the baseline" (done in M0) |
| "How should ECharts be integrated?" | "A small in-house directive using tree-shaken echarts/core, with fewer dependencies" (rejected alternative: the `ngx-echarts` 21 wrapper) |
| "Do you approve the migration plan?" | "Not yet: I have changes to the plan" (alternative was "Approved: start with M0 and M1, then stop for review"). The requested changes were never recorded. |

### Observed in the uncommitted scaffold (not separately approved)

These values come from the files written during M1; they are facts about the scaffold, not
decisions recovered from the plan.

- `package.json` `operations-monitoring-center` v0.4.0, exact pins (`.npmrc`: `save-exact=true`,
  `engine-strict=true`), `packageManager: npm@10.9.4`, engines `^20.19 || ^22.12 || >=24`.
- Runtime: `@angular/*` 21.2.28, `@ngx-translate/core` + `http-loader` 18.2.0, `echarts` 6.1.0,
  `three` 0.170.0 (same as legacy), `rxjs` 7.8.2, `tslib` 2.8.1.
- Dev: `@angular/build` + `@angular/cli` 21.2.34, `typescript` 5.9.3, `vitest` 4.1.12 + `jsdom`
  28.1.0 (unit tests via `@angular/build:unit-test`), `@playwright/test` 1.66.0, `@types/three`,
  `prettier` 3.10.3.
- `angular.json`: application builder, SCSS, component prefix `omc`, production budgets 500 kB /
  1 MB initial, 4/8 kB per component style.
- `src/`: default standalone bootstrap (`App` with `RouterOutlet`, empty `routes`,
  `provideBrowserGlobalErrorListeners`, no zone provider), CLI placeholder template.
- Root scripts: `start`, `build`, `test`, `e2e`, `legacy:start`, `legacy:validate`, `backup:verify`.
- No root `package-lock.json` and no root `node_modules/` exist.

### Not recoverable

The approved target architecture beyond the above (module/feature boundaries, state management,
how the Three.js scenes, data provider and translations are ported, Design System structure) was
defined in the migration plan, which is not available. See `docs/PROJECT-CONTEXT.md`.

## Path couplings

- The legacy app loads GLBs only from `legacy/assets/models/`; it never reads `blender/`.
- `blender/library/run_library.sh` runs the contact-sheet step from the project root and needs
  `playwright` resolvable from a root `node_modules/` (planned for M1).
- `blender/library/showcase/contact_sheet.mjs` writes absolute `file://` image paths when
  regenerated (computed at run time, so correct for wherever it runs); the committed
  `contact_sheet.html` uses relative `../renders/` paths since the relocation.
- Historical documents still mention `prototype/…`; read via `docs/migration/PATH-MAP.md`.
