# M4 — Premium Dashboard Shell and Widgets: evidence

Date: 2026-12-20. Scope as authorized after the M3.5 approval (`4b1ea85`): replace the temporary
M3 integration harness with the real dashboard shell and widgets built on the approved design
system (Design 02 primary reference), wired to the existing provider and Signals stores. Charts
(ECharts, M5) and the 3D scene (Three.js, M6) are not implemented; their areas hold labelled
placeholders. No new npm dependencies; Blender, GLB and legacy files untouched.

## Pre-flight

| Check | Result |
|---|---|
| Specification | `docs/design-system/` at `4b1ea85` (DS-01 … DS-18, six with conditions) |
| Git | `main`, clean at `4b1ea85`, no remote |
| References | Design 02 / Design 03 inspected; SHA-256 unchanged (`integrity.log`) |
| Disk | ≥ 8 GiB threshold respected throughout (9.2 GiB at the integrity run, 8.1 GiB at commit time; see Outstanding) |
| Icon licence gate (DS-11, `DESIGN-SYSTEM.md` §6.1) | Passed — see below |

**DS-11 licence gate.** (1) Current terms at <https://www.flaticon.com/legal> re-checked on
2026-12-20: the free-use-with-credit, collaborator credit and resale ("main element") clauses
match the vendored `LICENSE`; the operator is now named Magnific AI, S.L.U. (2) `LICENSE` and
`README.txt` copied unchanged with the CSS and WOFF2 files into `public/assets/icons/uicons/`
(byte-identical to `legacy/vendor/uicons/`). (3) Visible credit: the `viz.help` text plus a
"Uicons by Flaticon" link in the visualization help popover (Arabic and English). (4)
`THIRD-PARTY-NOTICES.md` added. (5) VA-I7: satisfied (E2E `dashboard-layout` checks the link).

## Added assets (no npm dependencies)

| Asset | Source | Size |
|---|---|---|
| Cairo 400–700 WOFF2 (Arabic + Latin) | `@fontsource/cairo` 5.3.1 via `npm pack` (OFL 1.1) | ≈ 0.24 MB total fonts |
| Inter 400–700 WOFF2 (Latin) | `@fontsource/inter` 5.3.2 via `npm pack` (OFL 1.1) | (included above) |
| Flaticon UIcons 3.3.1 regular/solid rounded | copied from `legacy/vendor/uicons/` | ≈ 1.0 MB |

## Implemented

Styles: `src/styles/tokens/` (primitives, semantic, typography, spacing, motion, breakpoints),
`_base.scss`, `_components.scss`; `angular.json` `stylePreprocessorOptions.includePaths`.
`tools/tokens/check-status-tokens.mjs` (`npm run tokens:check`) verifies that the domain
`KPI_STATUS_COLOR` values equal the SCSS status tokens.

| Area | Components (`src/app/…`) | Data source |
|---|---|---|
| Header | `features/dashboard/header/` — `app-header`, `nav-tabs` (Dashboard active; other tabs reserved, M7), `header-clock` (live time + time zone), simulation badge, language switch | `MonitoringStore.isSimulated`, `LanguageService`, `FormatService` |
| Health column | `health-summary-card` (status banner, open incidents by severity, availability, conic donut, distribution table), `system-stats`, `area-health-list` | `overallHealth`, `openAlertCounts`, `distribution(Pct)`, `healthPct`, `systemCounts`, `areaHealthRows` |
| Stage | `visualization/components/visualization-stage` (placeholder floor grid + "available in a later phase" caption), `mode-switcher` (Infrastructure / Live Network radiogroup), `viz-toolbar` (fullscreen, reset/zoom pending, layers, help + credit), `asset-rail`, `focus-chip`, `scenario-selector`, `details-panel` | `UIStore` (vizMode, layers, panel, focus), `MonitoringStore` |
| Incident column | `incident-feed`, `incident-context-card`, `recent-actions` | `alerts`, `contextIncident`, `actions` |
| Analytics row | `traffic-card`, `attack-card` (chart areas pending M5), `service-availability-card`, `kpi-card`, `legend-card` | `traffic`, `attackStats`, `services`, `kpis`, `kpiStatus` |
| Shared | `shared/components/` icon, card, help-button, status-indicator, severity-badge, alert-tags, progress-bar; `shared/directives/tooltip`; `shared/presentation/` (alert category icons, entity name/type) | — |
| Page | `features/dashboard/dashboard-page` — grid shell, landmarks, md incidents drawer, document-level Escape | — |

The app root now renders `<omc-dashboard-page />`. The harness in `src/app/integration-harness/`
is no longer referenced but has not been deleted (owner approval needed; its spec still runs).

### Contract additions (approved in M3.5, additive, no duplicated business logic)

| Addition | Where | Notes |
|---|---|---|
| `openAlertCounts`, `areaHealthRows`, `contextIncident` | `core/domain/selectors.ts`, exposed as `MonitoringStore` computed signals | Read-only projections over existing domain helpers (`alertsFor`, `resolveFocus`, …) |
| `UiState.layers` + `UIStore.toggleLayer` | `core/state/ui-state.ts`, `ui.store.ts` | Layer visibility (grid now; scene layers in M6) |
| `FormatService.timeZoneName` | `core/i18n/format.service.ts` | Header clock zone label |
| New i18n keys | `tools/i18n/supplementary-translations.json` → `npm run i18n:extract` | Legacy keys unchanged (328/328) |

### Test ids

`app-title`, `nav-menu`, `nav-tab`, `clock`, `sim-badge`, `lang-ar`, `lang-en`, `health-card`,
`overall-health`, `open-incidents`, `mean-availability`, `health-pct`, `distribution`,
`total-systems`, `system-stats`, `area-list`, `area-row`, `viz-stage`, `scene-host`, `mode-infra`,
`mode-topo`, `viz-fullscreen`, `viz-layers`, `viz-help`, `icon-credit`, `asset-rail`, `asset`,
`focus`, `exit-focus`, `scenario-select`, `panel`, `panel-close`, `panel-metrics`,
`panel-exit-focus`, `incident-feed`, `alert`, `incident-context`, `context-details`,
`recent-actions`, `incidents-toggle`, `traffic-latest`, `attack-total`, `attack-delta`,
`chart-pending`, `services`, `kpi-availability`, `kpi-response`, `kpi-utilization`, `legend`,
`selection`.

## Functional validation

Preserved from M3 (unit + E2E): scenario switching, entity selection and details panel, alert
focus toggle / exit, Escape (popover first, then drawer, then the legacy `UIStore.escape` order), focus dimming,
language switch with state kept and persisted (`omc.lang`), document `lang`/`dir`.
New: keyboard mode switching (arrows mirrored in RTL, Home/End), layers toggle, disabled
pending controls announced, context card → incident details, drawer at md, icon credit.

No monitoring values or root-cause claims were invented: every number comes from the store; the
Design 02 "Root Cause Analysis" card is implemented as **Incident context** (the source data has
no root cause); impact text and affected-path notes appear only when present in the data.
Identifier values (asset codes, evidence values) carry `translate="no"`.

## Visual acceptance (against Design 02)

Screenshots: `screenshots/<viewport>-<ar|en>-<normal|focus|asset>.png` — 1920×1080, 1440×900,
2560×1440 and 1280×720 in three states; 1024×768 and 390×844 normal. Captured with
`tools/screenshots/capture-dashboard.mjs` (refuses to overwrite without `OMC_SHOTS_OVERWRITE=1`).

| Criterion | Result |
|---|---|
| Composition: health column / dominant central stage / incident column / analytics row | Matches Design 02 at xl, lg, xxl |
| Visualization dominance | Stage is the largest area at every desktop size |
| Dark cinematic identity, glass cards, cyan accent, status colours | Token-driven; `tokens:check` passes |
| Arabic RTL mirrors the layout; scene host stays LTR (DS-01) | E2E-verified |
| No page scroll at 1280×720 and above; no horizontal overflow | E2E-verified at 1280, 1440, 1920, 2560 |
| md (1024): incidents become a drawer; sm/xs: single-column stack | E2E-verified at 1024 and 390 |
| Fonts (Cairo / Inter) and icon font loaded | E2E-verified |
| Arabic text has no untranslated English except approved names and identifiers | E2E-verified across all scenarios |

Deliberate differences from Design 02: placeholders instead of the 3D scene and charts (M5/M6);
"Incident context" instead of root-cause analysis; navigation tabs follow the legacy page set;
no reference image is used as a background.

## Test and build results (`logs/`)

| Check | Result |
|---|---|
| `tsc --noEmit` (app, spec, e2e) and `tokens:check` | Pass (`01-typecheck-tokens.log`) |
| Unit tests, TZ Asia/Kuwait and UTC | 15 files, **626/626** each, incl. 442/442 golden comparisons and the 574 pre-M4 tests (`02`, `03`) |
| Development build | Pass, 1.87 MB initial (`04-build-dev.log`) |
| Production build | Pass, 437.56 kB initial (103.88 kB transfer), no budget warnings (`05-build-prod.log`) |
| E2E (Playwright 1.66, local Chrome) | **17/17**, three consecutive runs (`06-e2e.log`) |
| Integrity | `integrity.log` — M0 manifest 538/540 (two documented relocation differences), GLB 28/28, `.blend` 13/13, `.blend1` 1/1; `legacy/` and `blender/` unchanged vs `4b1ea85`; icons byte-identical; reference checksums and backup archive OK |

Harness tests replaced: `dashboard-page.spec.ts` (14 tests) covers every behaviour of the former
harness spec; `app.spec.ts` and `e2e/app-smoke.e2e.ts` now target the dashboard;
`e2e/m3-integration.e2e.ts` keeps its file name (history) and now tests the dashboard;
`e2e/dashboard-layout.e2e.ts` adds layout, RTL, fonts, attribution and responsive checks.

## Deferred / outstanding

- Charts (traffic, attacks) — M5. 3D scene, camera reset/zoom, hover tooltips on scene objects — M6.
  Reset/zoom are visible but `aria-disabled` with a "later phase" tooltip.
- `src/app/integration-harness/` and `harness.notice` remain until the owner approves deletion.
- Production build prints a benign Beasties (critical CSS) warning "Unable to locate stylesheet
  /assets/icons/uicons/css/…" — the files are emitted to `dist/browser/assets/`; icons load (E2E).
- Screenshot clock values differ between runs (live clock).
- At md/sm the area list is replaced by the asset rail; at lg the area list and recent actions scroll
  inside their cards.
- E2E runs against the development server only; the full legacy regression remains deferred.
- Disk 8.1 GiB free at commit time (system fluctuation; project caches ≈ 9 MB). Close to the
  8 GiB threshold — free space before M5/M6.
