# Architecture

Two applications share this repository root:

1. `legacy/` — the working prototype (functional and visual reference for the migration).
2. Root Angular workspace (`angular.json`, `package.json`, `src/`, `public/`, `e2e/`,
   `tsconfig*.json`) — the Phase 04 migration target: the **M1 Angular foundation** (committed,
   dependencies installed, no domain logic or design yet).

## Repository layout

| Path | Content | Git |
|---|---|---|
| `legacy/` | Prototype app: `index.html`, `scripts/`, `styles/`, `assets/models/` (served GLBs), `vendor/uicons/`, `references/`, `validation/`, `serve.json`, `README.md`, `DESIGN-SPEC.md`. `node_modules/` (Playwright 1.66.0, serve-handler) on disk only. | tracked (except `node_modules/`) |
| `blender/` | Blender sources and outputs: `library/` (11 `.blend`, 11 `.glb`, metadata, renders, showcase, `build.py`, `composition.py`, `lib/`, `assets/`), `assets/data_center/`, `scripts/`, `pipeline/`, `exports/`, `renders/`. | tracked (except `.blend1`, `__pycache__`) |
| `backups/` | M0 archive `omc-baseline-2026-12-19.tar.gz` (on disk only) + `.sha256`, `.files.sha256` (540 entries, `prototype/…` paths), restore-check log. | manifests tracked, archive ignored |
| `docs/` | This context set, `design-references/` (incl. the official Design 02 / Design 03 images), `design-system/` (M3.5 design specification, approved 2026-12-20), `migration/` (M0 evidence, `PATH-MAP.md`, `relocation/`, `m1/` … `m3/`, `m3.5/`). | tracked |
| `tools/backup/` | `verify-backup.sh`, `smoke-restored.mjs`. | tracked |
| Root Angular files | `angular.json`, `package.json`, `package-lock.json`, `src/`, `public/`, `e2e/`, `playwright.config.ts`, `tsconfig*.json`, `.editorconfig`, `.npmrc`, `.prettierrc`, `.vscode/` | tracked (M1); `node_modules/`, `dist/`, `.angular/`, `test-results/` ignored |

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

### Angular foundation (M1)

Toolchain: Node 22.21.0, npm 10.9.4 (`packageManager`), engines `^20.19 || ^22.12 || >=24`.
No Angular, Node or npm upgrade before an explicit decision (D-M1-01).

| Package | Version | Kind |
|---|---|---|
| `@angular/common`, `compiler`, `core`, `forms`, `platform-browser`, `router` | 21.2.28 | runtime |
| `@ngx-translate/core`, `@ngx-translate/http-loader` | 18.2.0 | runtime (M3 localization) |
| `echarts` | 6.1.0 | runtime (M5 charts; tree-shaken, lazy chunk via `shared/charts/echarts-runtime.ts`) |
| `three` | 0.170.0 (same as legacy) | runtime (M6.1 engine; only `visualization/engine/webgl/` imports it, lazy `scene-engine` chunk) |
| `rxjs` / `tslib` | 7.8.2 / 2.8.1 | runtime |
| `@angular/build`, `@angular/cli` | 21.2.34 | dev |
| `@angular/compiler-cli` | 21.2.28 | dev |
| `typescript` | 5.9.3 | dev |
| `vitest` + `jsdom` | 4.1.12 + 28.1.0 | dev (unit tests via `@angular/build:unit-test`) |
| `@playwright/test` | 1.66.0 | dev (E2E) |
| `@types/three`, `prettier` | 0.170.0, 3.10.3 | dev |

All pins are exact (`.npmrc` `save-exact=true`, `engine-strict=true`); `package-lock.json`
(lockfileVersion 3, 588 packages) is committed. `.npmrc` also sets `legacy-peer-deps=true`
temporarily (D-M1-02).

Configuration:

- **TypeScript:** `strict`, `noImplicitOverride`, `noPropertyAccessFromIndexSignature`,
  `noImplicitReturns`, `noFallthroughCasesInSwitch`, `isolatedModules`; Angular `strictTemplates`,
  `strictInjectionParameters`, `strictInputAccessModifiers`. Three projects: `tsconfig.app.json`,
  `tsconfig.spec.json`, `e2e/tsconfig.json`.
- **Bootstrap:** standalone `bootstrapApplication(App, appConfig)`; providers
  `provideBrowserGlobalErrorListeners()`, `provideRouter(routes)` (no routes yet) and, since M3,
  `provideHttpClient(withFetch())`, `provideI18n()` (ngx-translate + language app initializer) and
  `provideMonitoring()` (simulated provider). No NgModules.
- **Change detection:** zoneless (Angular 21 default; `zone.js` not installed, no polyfills); root
  component uses `OnPush`.
- **Styles:** SCSS; global entry `src/styles.scss` → `src/styles/` (design tokens, `_base.scss`,
  `_components.scss`; include path `src/styles`); component prefix `omc`.
- **Build:** `@angular/build:application`; production budgets 500 kB / 1 MB initial, 4 / 8 kB per
  component style; critical-CSS inlining off (D-M4.1-01); `public/` copied to the output except
  `README.md` and `.gitkeep`.
- **App root:** `App` renders the dashboard page (`features/dashboard/`, M4). The M3 integration
  harness was removed in M4.1.
- **Charts (M5):** `shared/charts/` — `[omcChart]` directive (lazy ECharts runtime with the SVG
  renderer, signal-driven `setOption`, `ResizeObserver`, reduced motion, disposal), theme, typed
  options; option builders are pure functions in `features/dashboard/analytics/chart-options.ts`
  (D-M5-01 … 08, `docs/migration/m5/README.md`).

### Directory structure (M1)

```
src/
  main.ts, index.html, styles.scss
  styles/                 global SCSS: tokens/ (design tokens), _base.scss, _components.scss
  app/
    app.ts|html|scss|spec.ts, app.config.ts, app.routes.ts
    core/                 models/ domain/ providers/ state/ i18n/ debug/
    shared/               components/ directives/ pipes/ presentation/ charts/ (M5)
    visualization/        engine/ (pure: scene-input, framing, layout, config/, governor, motion, declutter; webgl/: Three.js services, M6.1–M6.3) components/ (stage, scene viewport, mode switcher, toolbar, rail, details panel) services/
    features/             dashboard/ (page, header, health, incidents, analytics) infrastructure/ network/ cybersecurity/ alerts/ reports/
public/
  favicon.ico
  assets/                 models/library/ (11 GLBs, M6.1) images/ i18n/ fonts/ (Cairo, Inter) icons/uicons/ (Flaticon)
e2e/                      Playwright tests (*.e2e.ts), tsconfig.json
playwright.config.ts
```

Each area has a README (`src/app/README.md`, `core/`, `shared/`, `visualization/`, `features/`,
`src/styles/`, `public/assets/`) describing its responsibilities, the legacy module it will port
and its milestone; empty leaf folders hold a `.gitkeep`.

Dependency rules (`src/app/README.md`): `features → visualization, shared, core`;
`visualization → shared, core`; `shared → core/models`; `core` → nothing outside `core`. Features
never import each other. `core/models` and `core/domain` stay Angular-free for parity testing.

Mapping of legacy modules: `mock-data.js`, `simulation-engine.js`, `monitoring-state.js`,
`kpi-thresholds.js` → `core/models` + `core/domain` (**done in M2**: pure functions, randomness and
time injected, parity-tested against golden snapshots of the legacy modules — D-M2-01…03; the
engine's listener mechanics move to the M3 provider); `data-provider.js` + `SimulationEngine` →
`core/providers`, `app.js` state and interaction rules → `core/state`, `translations.js` →
`core/i18n` + `public/assets/i18n` (**done in M3** — D-M3-01…06; contracts in
`docs/migration/m3/README.md`); `asset-factory.js` library loading and the renderer/camera parts of
`infrastructure-view.js` → `visualization/engine` (**foundation done in M6.1** — D-M6.1-01…07;
`docs/migration/m6.1/README.md`), library GLBs → `public/assets/models/library` (M6.1, copied
unchanged, `npm run assets:check`); the rest of `infrastructure-view.js` and the infrastructure
part of `path-overlay.js` → `engine/webgl/infrastructure-scene.ts` with `plinths.ts`, `links.ts`,
`particles.ts` and the pure `engine/layout.ts` / `config/scene-style.ts` (**done in M6.2** —
D-M6.2-01…08; `docs/migration/m6.2/README.md`); `network-topology.js` and the network part of
`path-overlay.js` → `engine/webgl/network-scene.ts` with `globe.ts`, `network-nodes.ts` and the
pure `engine/network-layout.ts` / `config/network-style.ts`, network entities mapped in
`scene-input.ts` (**done in M6.3** — D-M6.3-01…10; `docs/migration/m6.3/README.md`). M6.4A
refined the composition without new modules: screen-space globe layout and horseshoe platform in
`network-layout.ts`, obstacle-aware `declutter.ts` fed by projected model boxes from
`label-layer.ts`, per-area incident summaries (`areaIncidents`) in `scene-input.ts`, floor grid
spots in `environment.ts`, panel safe-area fit and a development-only perspective view in
`camera-rig.ts` (D-M6.4A-01…09; `docs/migration/m6.4a/README.md`).

### Testing

| Layer | Tool | Location / pattern | Command |
|---|---|---|---|
| Unit | Vitest 4 via `@angular/build:unit-test` (jsdom) | `src/**/*.spec.ts` | `npm test` |
| Legacy domain parity | Vitest, golden snapshots extracted from `legacy/scripts/` | `src/app/core/domain/parity/` | `npm test`; re-extract with `npm run parity:golden` |
| Translation parity | Vitest, files and golden generated from `legacy/scripts/translations.js` | `src/app/core/i18n/` | `npm test`; regenerate with `npm run i18n:extract` |
| E2E | Playwright 1.66 | `e2e/**/*.e2e.ts` (`testDir` + `testMatch` in `playwright.config.ts`) | `npm run e2e` |
| Legacy regression | Playwright scripts | `legacy/validation/*.mjs` | see `docs/HANDOVER.md` |

The distinct `*.e2e.ts` suffix keeps the two runners from discovering each other's files.
Playwright starts `ng serve` on `OMC_E2E_PORT` (default 4200) or reuses a running server.
Browser resolution needs no download when either `PLAYWRIGHT_BROWSERS_PATH` points at an existing
compatible cache, or `OMC_E2E_CHANNEL=chrome` selects the installed Google Chrome.
`e2e/node-env.d.ts` types `process.env` so `@types/node` is not needed.

## Path couplings

- The legacy app loads GLBs only from `legacy/assets/models/`; it never reads `blender/`.
- `blender/library/run_library.sh` runs the contact-sheet step from the project root and needs
  `playwright` resolvable from the root `node_modules/` (installed in M1; Playwright 1.66.0).
- `blender/library/showcase/contact_sheet.mjs` writes absolute `file://` image paths when
  regenerated (computed at run time, so correct for wherever it runs); the committed
  `contact_sheet.html` uses relative `../renders/` paths since the relocation.
- Historical documents still mention `prototype/…`; read via `docs/migration/PATH-MAP.md`.
