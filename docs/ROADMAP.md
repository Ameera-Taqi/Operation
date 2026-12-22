# Roadmap

Approved by the owner on 2026-12-19 (M1 corrective-action authorization). It replaces the earlier
evidence-only roadmap and is the governing plan for Phase 04. **Each milestone requires explicit
owner approval before the next one starts.** Functional parity with `legacy/` is mandatory;
pixel-for-pixel reproduction of the legacy dashboard is not required.

## Completed prototype phases (`legacy/`)

| Phase | Content | Evidence |
|---|---|---|
| Phase 01 | Dashboard UI + interactive prototype; visual corrections; Blender Data Center GLB integration and rendering fixes; Blender 11-asset library; single-language interface; final scene composition | `legacy/validation/` (Phase 01 scripts, screenshots), `blender/` |
| Phase 02 | Intelligent visual monitoring & incident awareness (alert focus, incident/asset panels, topology redesign, centralized monitoring state, 10 scenarios) | `validate-phase02.mjs` 69/69 |
| Phase 03 | Dashboard final refinement (framing, KPI thresholds, alerts density, RTL, navigation, data integrity) | `validate-phase03.mjs` 109/109 |
| UI pass | Flaticon UIcons, infrastructure asset rail, label icon badges (logic unchanged) | Included in the M0 baseline and regressions |

Visual approval of the legacy dashboard: **not recorded**. Under the approved vision the legacy app
is the functional reference, not the final visual design.

## Phase 04 — Angular migration

| Milestone | Scope | Status |
|---|---|---|
| **M0 — Safety baseline and backup** | Git baseline, tag, archive, checksum manifest, legacy reorganisation | **Completed and approved** (2026-12-19) |
| **Workspace relocation** | `~/Desktop/Operation` → `~/Developer/Operation` with verification | **Completed** (`docs/migration/relocation/RELOCATION-REPORT.md`) |
| **M1 — Angular Foundation** | See [M1 acceptance criteria](#m1--angular-foundation-acceptance-criteria) | **Completed and approved** (2026-12-19, with documented limitations) |
| **M2 — Domain and Simulation Migration** | See [M2 acceptance criteria](#m2--domain-and-simulation-migration-acceptance-criteria) | **Completed and approved** (2026-12-19, `ba9d558`) |
| **M3 — Providers, State and Localization** | See [M3 acceptance criteria](#m3--providers-state-and-localization-acceptance-criteria) | **Completed and approved** (2026-12-20, `c35610d`) |
| **M3.5 — Design System and Visual Architecture Approval** | Original approved visual references (Design 02 / Design 03 images); design tokens; typography; colour palette; layout and spacing; navigation; cards and charts; Three.js visual direction; lighting and materials; motion and animation; responsive layouts; Arabic and English layouts; **explicit visual approval before implementation** | **Completed and approved (2026-12-20).** References committed (`7f88cde`, original JPEGs `7e6e3c0`); specification in `docs/design-system/` (`98b32b0`, revised per the owner's conditions in the M3.5 approval commit); decisions DS-01 … DS-18 approved (six with conditions). See [M3.5 acceptance criteria](#m35--design-system-and-visual-architecture-acceptance-criteria) |
| **M4 — New Dashboard Shell and Widgets** | Design tokens, fonts, icons (DS-11 gate), header, health column, visualization stage shell and controls, incident column, analytics row, responsive and RTL/LTR layouts; charts and 3D scene as placeholders | **Functional and technical completion approved** (`880806c`, M4.1 `6503a6a`: harness removed, production E2E, refinements against Design 02; `docs/migration/m4.1/README.md`). Final integrated visual acceptance after M6 |
| **M5 — ECharts Integration** | In-house directive over tree-shaken `echarts/core` | **Functional and technical completion approved** (`9a229b2`; final integrated visual acceptance after M6; `docs/migration/m5/README.md`): lazy SVG runtime, `[omcChart]` directive, traffic, attack, distribution and three KPI gauge charts from store data; Arabic/English with LTR axes; 687 unit / 22 E2E tests; initial bundle +14.86 kB, budgets unchanged. M6 not started |
| **M6 — Immersive Three.js Integration** | Existing GLB assets, unchanged. Four separately approved milestones: **M6.1** engine foundation and asset pipeline; **M6.2** cinematic infrastructure scene (Design 02); **M6.3** holographic network and cybersecurity scene (Design 03); **M6.4** cinematic refinement, integrated visual acceptance, performance validation | **M6.1 approved** (2026-12-22, `31d31b6`; `docs/migration/m6.1/README.md`): 11 library GLBs copied unchanged (`assets:check`), pure engine modules (scene-input mapper, framing, presets, quality governor, motion policy, declutter), lazy WebGL engine (renderer host, HDR bloom chain, camera rig, picking, labels, asset library, environment, disposal), foundation Infrastructure scene with toolbar camera controls and click-to-select; spike adopted Neutral tone mapping and luminance bloom; 720 unit / 30 E2E tests; initial bundle +11.41 kB, budgets unchanged. **M6.2 technical completion approved** (2026-12-22, `809140d`; final visual acceptance in M6.4; `docs/migration/m6.2/README.md`): Design 02 Infrastructure scene — round two-tier plinths, floor status rings and critical beacons, batched links and shader particles at legacy counts, incident path, hover/selection/focus with dimming, panel-aware camera, label badges; Design 02 side-by-side comparison; DS-18 reassessment (no asset changes, improvements need approval); 739 unit / 34 E2E tests; 167 draw calls / 241 k triangles; `scene-engine` +52.26 kB, budgets unchanged. **M6.3 functional and technical completion approved** (2026-12-22, `f3b141a`; final visual approval pending; `docs/migration/m6.3/README.md`): Design 03 holographic globe (fresnel shell, atmosphere, graticule, point lattice, orbit rings; no geography) with 11 hubs and 142 devices at deterministic positions, defined links and pulses, the 11 library models on a platform arc beneath it, cybersecurity incident encoding (suspected / confirmed, critical / asset failure, contained / unresolved, detection points from the alert source), orbit/zoom/focus/fullscreen/layers/asset rail in both modes; Design 03 side-by-side comparison; 751 unit / 45 E2E tests; 183 draw calls / 318 k triangles, 60 FPS at 1920 × 1080, ≈ 50 FPS fullscreen at 2560 × 1440 (*Low* tier); `scene-engine` +46.51 kB, budgets unchanged. M6.4 split by the owner into M6.4A, M6.4B and M6.4C. **M6.4A delivered, awaiting visual approval** (2026-12-22; `docs/migration/m6.4a/README.md`): screen-space globe layout over the visible hemisphere, softer shell, stronger links with depth fade, projection base and two-row horseshoe platform with the Data Center as focal point, Design 02 refinement (framing, local grid glow, contact shadows, hierarchy), obstacle-aware labels with leaders, separate incident chips (health unchanged), focus banner / panel safe-area / four-alert fixes, development-only perspective comparison (recommended for later; orthographic kept); 755 unit / 49 E2E tests; ≤ 196 draw calls / 321 k triangles, 60 FPS at 1920 × 1080 (DPR 1 and 2), ≥ 49 FPS at 2560 × 1440; `scene-engine` +9.31 kB, budgets unchanged. M6.4B, M6.4C not started |
| **M7 — Interaction and Functional Parity** | — | Not started |
| **M8 — Full Validation and Performance Testing** | — | Not started |
| **M9 — Final Cutover** | — | Not started |

### M1 — Angular Foundation: acceptance criteria

Criteria as approved by the owner; status as of the M1 corrective actions (2026-12-19).

| # | Criterion | Status | Evidence |
|---|---|---|---|
| 1 | Compatible pinned dependencies | Met | 21 direct dependencies pinned exactly; `package.json` = lockfile = installed; all required peer ranges satisfied (`npm ls` exit 0) |
| 2 | Reproducible dependency configuration | Met (dry-run) | `.npmrc` `legacy-peer-deps=true`; `npm ci --dry-run` succeeds; lockfile regenerated from scratch is byte-identical (SHA-256 `d5de6fc1…`). A real clean `npm ci` was **not** run (no reinstall authorized) |
| 3 | Strict TypeScript | Met | `strict` + `strictTemplates` etc.; `tsc --noEmit` 0 errors for app, spec and e2e configs |
| 4 | Standalone components | Met | No NgModules; `bootstrapApplication` |
| 5 | Zoneless change detection | Met | No `zone.js` installed or bundled; `Zone` undefined in unit and E2E tests |
| 6 | SCSS foundation | Met | `src/styles.scss` → `src/styles/_base.scss`; component SCSS; tokens deferred to M3.5 |
| 7 | Modular directory structure | Met | `src/app/{core,shared,visualization,features}`, `src/styles/`, `public/assets/{models,images,i18n}`, `e2e/` (see `docs/ARCHITECTURE.md`) |
| 8 | Development and production builds | Met | Both green; production initial bundle 187.7 kB raw / 51.3 kB transfer (budget 500 kB) |
| 9 | Unit and E2E testing foundation | Met | Vitest 3/3; Playwright smoke 1/1 (`npm run e2e`) |
| 10 | Updated project documentation | Met | This file, `PROJECT-CONTEXT.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `HANDOVER.md` |
| 11 | Validated Git commits | Met | See `docs/HANDOVER.md` → Git |

Evidence: `docs/migration/m1/`.

### M2 — Domain and Simulation Migration: acceptance criteria

Scope: typed domain models, the existing mock data, all ten simulation scenarios, monitoring-state
derivation, selectors and KPI thresholds, golden snapshot parity tests against the legacy
implementation. No providers, state, localization, widgets, charts, Three.js or redesign.

| # | Criterion | Status | Evidence |
|---|---|---|---|
| 1 | Strict TypeScript, 0 errors | Met | app, spec and e2e configs |
| 2 | All required entities represented | Met | `src/app/core/models/` (assets, devices, connections, status, alerts/incidents, severity, services, KPIs, metrics, scenarios, derived state, selection and focus) |
| 3 | All ten scenarios implemented | Met | `core/domain/simulation.ts` |
| 4 | Golden parity tests pass | Met | 442/442, first run, no discrepancies; sensitivity verified with planted defects |
| 5 | Domain unit tests pass | Met | 28/28 |
| 6 | Development and production builds | Met | Both green |
| 7 | Existing M1 tests pass | Met | Unit 3/3, E2E smoke 1/1 |
| 8 | Legacy, Blender and GLB integrity | Met | No changes; legacy domain hashes unchanged (full legacy regression not run — disk below 10 GiB, owner approved) |
| 9 | Documentation updated | Met | This file, `DECISIONS.md` D-M2-01…04, `ARCHITECTURE.md`, `HANDOVER.md`, `PROJECT-CONTEXT.md`, `src/app/core/README.md` |
| 10 | Dedicated local M2 commit | Met | See `docs/HANDOVER.md` → Git |

Evidence: `docs/migration/m2/`.

### M3 — Providers, State and Localization: acceptance criteria

Scope: replaceable monitoring provider (interface, token, simulated RxJS provider), Signals stores
(`MonitoringStore`, `UIStore`), Arabic/English localization (ngx-translate, `ar.json`/`en.json`,
`LanguageService`, `FormatService`), minimal integration validation. No dashboard design, widgets,
ECharts, Three.js, topology/cybersecurity UI, backend or real integrations.

| # | Criterion | Status | Evidence |
|---|---|---|---|
| 1 | Provider architecture | Met | `core/providers` (D-M3-01); 19 provider tests incl. legacy goldens for all 10 scenarios |
| 2 | Provider replaceable through DI | Met | Fake live provider test; UI depends only on `MONITORING_PROVIDER` |
| 3 | Signals stores, separation of domain and presentation state | Met | `core/state` (D-M3-02); 40 store tests |
| 4 | Localization (files, services, persistence, RTL/LTR, formatting, plurals, no startup flash) | Met | `core/i18n`, `src/index.html` (D-M3-03, D-M3-04); 38 i18n tests; E2E startup/flash, switching and persistence |
| 5 | Translation key parity | Met | 328/328 legacy keys in both languages; legacy outputs reproduced exactly |
| 6 | Integration validation | Met | Temporary harness (D-M3-06); 4 unit + 4 E2E tests |
| 7 | Existing tests and golden parity preserved | Met | 473/473 existing (442 golden comparisons) within 574/574; E2E smoke kept |
| 8 | Strict TypeScript, dev and prod builds | Met | 0 errors; both builds green |
| 9 | Legacy, Blender and GLB integrity | Met | M0 manifest 538/540 (expected relocation fixes), GLB 28/28, `.blend` 13/13 |
| 10 | Documentation and dedicated local commit | Met | This file, `DECISIONS.md`, `ARCHITECTURE.md`, `HANDOVER.md`, `PROJECT-CONTEXT.md`, READMEs; see `HANDOVER.md` → Git |

Deferred: production-bundle E2E, full legacy regression (from M2). Evidence: `docs/migration/m3/`.

### M3.5 — Design System and Visual Architecture: acceptance criteria

Scope: design and planning only. No application code, token files, components, charts, Three.js
scenes, asset changes, dependencies or M4 work.

| # | Criterion | Status | Evidence |
|---|---|---|---|
| 1 | Original references in the project with checksums, dedicated commit | Met | `docs/design-references/design-0{2,3}.png`, `7f88cde`; `docs/design-system/README.md` §1 |
| 2 | Reference analysis and reference-vs-proposal comparison | Met | `docs/design-system/README.md` §2–§4 |
| 3 | Design system with proposed SCSS tokens / CSS custom properties (documentation only) | Met | `DESIGN-SYSTEM.md` |
| 4 | Layout for 1920 × 1080, 1440 × 900, 2560 × 1440 and smaller screens | Met | `DASHBOARD-LAYOUT.md`, `RESPONSIVE-AND-RTL.md` |
| 5 | Three.js and network/cybersecurity visual plans; asset limitations and separate improvement proposals | Met | `THREEJS-VISUAL-ARCHITECTURE.md`, `NETWORK-VISUALIZATION.md` |
| 6 | Angular component architecture on the M3 contracts | Met | `COMPONENT-ARCHITECTURE.md` |
| 7 | Measurable visual acceptance criteria and implementation plan | Met | `VISUAL-ACCEPTANCE-CRITERIA.md`, `IMPLEMENTATION-PLAN.md` |
| 8 | No code, asset, legacy or dependency changes; tests and goldens untouched | Met | Commit contains documentation only; integrity log `docs/migration/m3.5/integrity.log` |
| 9 | **Owner design approval** (including decisions DS-01 … DS-18) | **Met** (2026-12-20) | Owner approval: DS-02/03/04/05/07/08/10/12/14/15/16/17 as proposed; DS-01, DS-06, DS-09, DS-11, DS-13, DS-18 with conditions; contract additions approved provided they introduce no duplicated business logic. Recorded in `docs/design-system/README.md` §5 and `DECISIONS.md` |

## Known risks

| Risk | Detail | Mitigation |
|---|---|---|
| Disk space | ≈ 8.56 GiB free at the end of M3; ≈ 9.3 GiB during M3.5; 8.1 GiB at the M4 commit; 8.2–8.6 GiB during M5; 12–16 GiB during M6.1 after the restart; 10–11 GiB during M6.2; 11–12 GiB during M6.3; 8.85–10.7 GiB during M6.4A (8 GiB safety threshold). | No further downloads without approval; free space before M6 (assets, browsers). The original Desktop copy (≈ 0.4 GB) can be removed by the owner. |
| Playwright browsers | No browser in the standard Playwright cache. E2E currently uses an existing compatible Chromium via `PLAYWRIGHT_BROWSERS_PATH` (a temporary cache path) or the installed Google Chrome via `OMC_E2E_CHANNEL=chrome`. | Owner to approve `npx playwright install chromium` into the standard cache when disk allows. |
| npm peer-resolver workaround | `legacy-peer-deps=true` disables automatic peer installation. | Removal criteria in `docs/DECISIONS.md` D-M1-02. |
| Dev-tooling vulnerabilities | 16 (15 moderate, 1 high) in Angular CLI/build tooling; production 0. | Accepted with monitoring, D-M1-03. |
| Visual originals at low resolution | Design 02 / Design 03 supplied at 1024 × 576 (committed `7f88cde`); fine details are inferred. | Owner review checkpoints in M4 (screenshots in `docs/migration/m4/screenshots/`) and M6; higher-resolution originals welcome; no substitutes generated. |
| Two copies of the project | `~/Desktop/Operation` (original, iCloud) and `~/Developer/Operation` (working copy) can drift. | Work only in `~/Developer/Operation`; deleting the original is the owner's decision. |
| CDN dependency of legacy | Three.js loads from CDN; offline runs fail. | Angular target bundles `three` 0.170.0 locally. |
| Regression flakiness under load | Legacy `capture-i18n` / `validate-phase03` have timed out at high system load. | Run on a quiet machine; record load average; run copies of the scripts outside the repo so tracked screenshots are not overwritten (D-M1-07). |
| Node version | Node 22.21.0 blocks Angular 22 (needs ≥ 22.22.3). | Angular 21.2 now; no Angular/Node/npm upgrades without approval. |
| Simulated data | Must never be presented as live. | Simulation badge and `isSimulated` flag preserved. |
