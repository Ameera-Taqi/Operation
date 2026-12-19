# M5 — Premium interactive analytics (ECharts): evidence

Date: 2026-12-20. Scope as instructed after the owner approved M4/M4.1 functional and technical
completion (`6503a6a`): real charts for the analytics row and the health donut through a reusable,
tree-shaken ECharts integration, using the already-approved `echarts` 6.1.0 dependency. No new
dependencies, no Three.js scene or globe (M6), no changes to Blender, GLB or legacy files. Final
integrated visual acceptance follows M6.

## 1. Architecture

| Piece | File | Role |
|---|---|---|
| Runtime | `src/app/shared/charts/echarts-runtime.ts` | The only module that imports ECharts: `echarts/core` + `LineChart`, `BarChart`, `PieChart`, `GaugeChart`, `GridComponent`, `TooltipComponent`, `SVGRenderer`. Tracks live instances (`liveChartCount()` for leak tests) |
| Directive | `src/app/shared/charts/chart.directive.ts` | `[omcChart]` + `[omcChartLabel]`: loads the runtime once by dynamic import (lazy chunk), creates the instance after first render, applies options from a signal `effect`, `ResizeObserver` (rAF-throttled `resize`), reduced motion, `DestroyRef` disposal. Host: `role="img"`, `aria-label` summary, `dir="ltr"`, `data-chart-ready` |
| Types | `src/app/shared/charts/chart-types.ts` | `ChartOption` = `ComposeOption<…>` of the registered series/components only (type-only import) |
| Theme | `src/app/shared/charts/chart-theme.ts` | DESIGN-SYSTEM §10 values: palette colours (verified by `tokens:check`), grid/zero lines, track, motion, fonts, scaled font sizes, escaped tooltip HTML helpers, shared tooltip |
| Motion / scale | `reduced-motion.ts`, `ui-scale.ts` | `prefers-reduced-motion` and `--omc-ui-scale` as signals |
| Option builders | `src/app/features/dashboard/analytics/chart-options.ts` | Pure functions from store data + localized text to options and accessible summaries |
| Chart text | `src/app/features/dashboard/analytics/chart-text.ts` | `computed` `ChartText` (language, direction, UI scale, translate, number and relative-time formatting) |

Data flow: provider → `MonitoringStore` signals → `computed` option in the card → directive
`effect` → `setOption` on the same instance. No business rules are duplicated: statuses come from
`kpiStatus()`, colours from `KPI_STATUS_COLOR`, thresholds from `KPI_THRESHOLDS`, distribution and
percentages from the store, numbers and relative times from `FormatService`.

## 2. Charts and data sources

| Widget | Chart | Data (store) | Notes |
|---|---|---|---|
| Network traffic | Smoothed area lines, inbound violet / outbound cyan | `traffic.inbound`, `traffic.outbound` (45 one-minute Mbps samples) | Axis: relative minutes, oldest left, labels every 15 min ("30 min ago", "15 min ago", "just now"); legacy hard-coded clock labels (22:00–22:45) not reproduced (they were not real times). Axis tooltip: time + both values with unit |
| Attack attempts | 24 hourly bars, current hour emphasised | `attackBars` (relative 0.08–1 values, **not counts**) | Shown as share of the peak hour ("42% of the peak hour"); axis "23 h ago" … "Now". The headline count and delta stay the existing `attackStats` text |
| Health distribution | Donut, fixed order healthy → warning → critical → unavailable | `distribution`, `distributionPct` | Zero slices omitted; empty track when no systems; centre value and table unchanged |
| KPIs (×3) | 270° gauges: status-coloured value arc + thin threshold band | `kpis`, `kpiStatus`, `KPI_THRESHOLDS` | Display ranges: availability 90–100 %, response 0–600 ms (2 × warning threshold), utilization 0–100 %. Values outside the range are clamped on the arc only; text shows the real value |
| Critical service availability | **Kept** as progress bars | `services` | Four labelled percentages read better as bars than as a chart; ECharts adds no value here |
| Overall-health KPI tiles, counts | **Kept** as text | store | Single numbers |

No historical data, metrics or values were generated.

## 3. Localization and direction

- All labels, axis names, tooltips, units and summaries come from translation keys; new keys in
  `tools/i18n/supplementary-translations.json`: `chart.currentHour`, `chart.hoursAgo`, `chart.now`,
  `attacks.activity`, `attacks.relative`, `attacks.currentShare` (regenerated with
  `npm run i18n:extract`).
- Time axes run left-to-right in both languages (DS-16): chart hosts are `dir="ltr"`. Without
  this, the SVG text inherited `rtl` and the right-aligned last axis label was clipped in Arabic.
- Tooltips are appended to `<body>` (never clipped by cards) and set `direction` from the active
  language; values are isolated with `<bdi dir="ltr">`; translated text is HTML-escaped.
- Language switching recomputes the options; the same chart instances are updated (no re-creation,
  store state kept).

## 4. Visual treatment

Design 02 / DESIGN-SYSTEM §10: transparent backgrounds on the card surface, dashed 0.12-alpha grid
lines, muted caption-size axis text (scaled with `--omc-ui-scale`, 12 px floor), vertical alpha
gradients, status colours only for status, no default ECharts palette, no glow except a soft shadow
on the current attack hour. Gauge value text sizes to the gauge (`cqmin`) so it never touches the
arc. Motion: 400 ms initial draw, 250 ms updates, none with reduced motion.

## 5. Bundle size (production build, budgets unchanged)

| | M4.1 (`6503a6a`) | M5 | Change |
|---|---|---|---|
| Initial total (raw / transfer) | 438.89 kB / 104.02 kB | 453.75 kB / 108.41 kB | +14.86 kB / +4.39 kB (directive, builders, theme, cards) |
| Lazy `echarts-runtime` chunk | — | 560.17 kB / 163.41 kB | loaded after first render |
| Development build initial | 1.87 MB | 1.89 MB | |

Budgets (`angular.json`) unchanged: initial 500 kB warning / 1 MB error; component style 4 kB / 8 kB.
No build warnings. The initial chunks contain no ECharts or zrender code.

## 6. Performance observations

Production build, local static server, Chrome, 1920 × 1080 (scratch script outside the repository):

| Measure | en | ar |
|---|---|---|
| Navigation → all 6 charts ready | 308 ms | 232 ms |
| DOMContentLoaded | 84 ms | 40 ms |
| Scenario switch (average of 50, incl. automation round trip) | 12 ms | 12 ms |
| Long tasks (> 50 ms) during load and 50 switches | one, 62 ms (first chart init) | none |
| Live instances / SVGs / tooltip elements after 50 switches | 6 / 6 / 3 | 6 / 6 / 3 |

JS heap after forced GC, every 50 switches (1,000 total): 9.2 MB → 12.5 MB (first round: compiled
code and chart caches) → plateau 14.6–14.8 MB over the last 400 switches; DOM element count
constant (939). No growth trend indicating a leak.

## 7. Validation (`logs/`)

| Check | Result |
|---|---|
| `tsc --noEmit` (app, spec, e2e), `tokens:check` (status + chart colours) | Pass (`01-typecheck-tokens.log`) |
| Unit tests, TZ Asia/Kuwait and UTC | 16 files, **687/687** each (`02`, `03`): 623 + 64 new (chart options for all 10 scenarios, directive lifecycle/leak/reduced motion, dashboard charts, language switch) |
| Legacy parity goldens | **442/442** (`08-parity-goldens.log`); golden files unchanged vs `6503a6a` |
| Development build | Pass, 1.89 MB (`04-build-dev.log`) |
| Production build | Pass, 453.75 kB initial, no warnings (`05-build-prod.log`) |
| E2E, development server | **22/22** (`06-e2e-dev.log`) — new `e2e/charts.e2e.ts`: rendering, no instance leak over 30 scenario switches, resize, language switch with LTR axes, localized tooltip |
| E2E, production build | **22/22** (`07-e2e-prod.log`) |
| `npm audit --omit=dev` | 0 vulnerabilities; full audit unchanged (16 accepted dev-tooling findings, D-M1-03) |
| Integrity | `integrity.log` — M0 manifest 538/540 (two documented relocation differences), GLB 28/28, `.blend` 13/13, `.blend1` 1/1; `legacy/`, `blender/`, golden snapshots and M4.1 evidence unchanged vs `6503a6a`; icons byte-identical; reference checksums and backup archive OK |

Screenshots: `screenshots/` — same matrix as M4/M4.1 (`09-screenshots.log`): 1920 × 1080,
1440 × 900, 2560 × 1440, 1280 × 720 (normal / focus / asset), 1024 × 768 and 390 × 844 (normal),
Arabic and English, device scale 1. All desktop sizes: both side columns, the stage and the full
analytics row visible, no page overflow; grid tracks unchanged from M4.1 (1920: 352 / 1088 / 432,
rows 72 / 716 / 256; 1440: 296 / 752 / 352, rows 60 / 602 / 208). 1024 × 768 and 390 × 844 scroll
vertically by design. The capture tool now waits for every chart to be ready. Earlier milestone
screenshots are unchanged.

## Outstanding

- `chart.pending` translation key is no longer used by any template; kept until the owner approves
  removing it (same rule as `harness.notice` in M4.1). The stage placeholder text remains (M6).
- At 1440 × 900 the KPI gauges are compact (≈ 70 px); values remain legible and inside the arc.
- At 1440 × 900 the legend card is hidden by the existing lg layout (unchanged from M4.1).
- Tooltips are pointer-driven; the accessible summaries (`aria-label`) carry the same information
  for assistive technology. Keyboard exploration of individual data points is not provided.
- Disk: 8.2–8.6 GiB free during M5 (8 GiB threshold); the M5 screenshots add ≈ 18 MB.
