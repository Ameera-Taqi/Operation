# Angular Component Architecture

Status: **approved (M3.5, 2026-12-20)**. Builds on the M3 contracts: `MonitoringStore` (monitoring facts and
selectors), `UIStore` (view mode, details panel, hover), `LanguageService` / `FormatService`
(language, direction, formatting), `MONITORING_PROVIDER` (replaceable source). Folder rules from
`docs/ARCHITECTURE.md`: `features → visualization, shared, core`; `visualization → shared, core`;
`shared → core/models`; `core` depends on nothing outside `core`.

## 1. Rules (no second source of truth)

1. **Containers vs presentational.** Only feature *containers* inject stores. Shared components
   take signal `input()`s and emit `output()`s; they never inject `MonitoringStore` or `UIStore`.
2. **No business rules in components.** Anything that is a monitoring fact or rule (status,
   health, counts, thresholds, incident focus, dependencies, metrics) comes from the domain via
   `MonitoringStore`. New derived values are added as **pure domain selectors with unit tests**
   (`core/domain/selectors.ts`) and exposed as `MonitoringStore` computeds — never computed in a
   template (see §6).
3. **Presentation mappings** (status → token, icon names, 3D colours) live in
   `shared/presentation/` (UI) and `visualization/engine/theme.ts` (3D) and are tested against
   the token maps.
4. **Commands flow one way.** Every interaction calls a store command (`MonitoringStore.selectAsset`,
   `UIStore.openEntity`, `UIStore.toggleAlertFocus`, `UIStore.exitFocus`, `UIStore.closePanel`,
   `UIStore.escape`, `UIStore.setVizMode`, `UIStore.applyScenario`). 3D picks, list clicks, rail
   clicks and panel chips use the same commands, so all entry points behave identically.
5. **Text only through translation keys.** Components display `LanguageService.translate` /
   `translate` pipe output and `FormatService` values; no literal UI strings; new keys are added
   to `tools/i18n/supplementary-translations.json` (D-M3-03) in both languages.
6. **OnPush + signals everywhere**, no manual subscriptions in components except via
   `takeUntilDestroyed`/`DestroyRef`; zoneless remains.

## 2. Component tree

```
AppComponent
└── DashboardPageComponent (features/dashboard)            container
    ├── AppHeaderComponent                                 container
    │   ├── BrandComponent · NavTabsComponent · ClockComponent
    │   ├── SimulationBadgeComponent · LanguageSwitchComponent · UserButtonComponent
    ├── HealthSummaryCardComponent                          container
    │   └── StatusDonutComponent (M5 chart) · DistributionLegendComponent
    ├── SystemStatsComponent                                container → StatTileComponent ×3
    ├── AreaHealthListComponent                             container → EntityRowComponent ×11
    ├── VisualizationStageComponent (visualization)         container
    │   ├── SceneViewportComponent (canvas host, engine lifecycle)
    │   ├── VizModeSwitcherComponent · VizToolbarComponent · LayersMenuComponent
    │   ├── AssetRailComponent · FocusChipComponent · ScenarioSelectorComponent
    │   ├── StageLegendComponent (lg) · SceneTooltipComponent
    │   └── DetailsPanelComponent
    │       ├── AssetDetailsComponent · IncidentDetailsComponent
    ├── IncidentFeedComponent                               container → IncidentRowComponent ×n
    ├── IncidentContextCardComponent                        container
    ├── RecentActionsComponent                              container
    └── AnalyticsRowComponent
        ├── TrafficChartCardComponent (M5) · AttackAttemptsCardComponent (M5)
        ├── ServiceAvailabilityCardComponent · KpiGaugesCardComponent (M5 gauges)
        └── LegendCardComponent
Shared: CardComponent · IconComponent · StatusIndicatorComponent · SeverityBadgeComponent ·
        TagComponent · MetricValueComponent · ProgressBarComponent · EntityChipComponent ·
        IconButtonComponent · SegmentedControlComponent · HelpButtonComponent ·
        TooltipDirective/TooltipService · EmptyStateComponent · OmcChartDirective (M5)
```

## 3. Shared (presentational) components — `src/app/shared`

| Component | Responsibility | Inputs → outputs | State deps | Reuse | Localization | Accessibility | Milestone |
|---|---|---|---|---|---|---|---|
| `CardComponent` | Card frame: header (icon, title, help), body slot, variants | `title: string`, `icon?`, `help?: string`, `variant: 'default'\|'alert'\|'compact'` | none | every card | receives translated text | `<section aria-labelledby>`; heading level input | M4 |
| `IconComponent` | UIcons glyph | `name`, `solid?`, `size?`, `mirrorInRtl?` | none (dir from host CSS) | all | — | `aria-hidden` unless `label` given | M4 |
| `StatusIndicatorComponent` | Status as icon + label (+ dot/badge variants) | `status: OperationalStatus`, `variant`, `label?` | none | everywhere | label from key `health.<status>` passed in | text label always rendered or `aria-label` | M4 |
| `SeverityBadgeComponent` | Severity pill (critical/warning/info/unavailable) | `severity: Severity` | none | feed, panels, context, chip | `severity.*` keys | text in badge | M4 |
| `TagComponent` | Neutral tags (lifecycle, confidence, freshness, simulated) | `kind`, `value`, `dashed?` | none | panels, feed | `alertStatus.*`, `confidence.*`, `freshness.*`, `data.*` | text | M4 |
| `MetricValueComponent` | Metric with missing/unavailable/stale handling (legacy `metricValue`) | `key: MetricKey`, `value: number\|null\|undefined`, `freshness` | `FormatService` | details, area list | units via keys | `dir="ltr"` isolate for values | M4 |
| `ProgressBarComponent` | Horizontal status bar | `value: 0–100`, `status`, `label` | none | services, D03-style rows | — | `role="meter"` + `aria-valuenow`, text value visible | M4 |
| `EntityChipComponent` | Entity name + status, clickable | `id`, `name`, `status` → `select(id)` | none | panels, context card | name passed in | button, status in accessible name | M4 |
| `IconButtonComponent` | Square icon button with tooltip | `icon`, `label`, `pressed?`, `disabled?` → `press` | none | stage tools, header | label passed in | `aria-label`, `aria-pressed`, 36 px target | M4 |
| `SegmentedControlComponent` | Exclusive options | `options`, `value` → `valueChange` | none | mode switcher, language switch | labels passed in | `role="tablist"`/`radiogroup`, arrow keys mirrored in RTL | M4 |
| `HelpButtonComponent` | Info icon opening contextual help tooltip | `text` | none | card headers | text passed in | button + `aria-describedby` | M4 |
| `TooltipDirective` + `TooltipService` | One overlay tooltip; viewport and panel avoidance | `omcTooltip: string \| TemplateRef` | none | all | — | shows on focus, Escape dismisses, `role="tooltip"` | M4 |
| `EmptyStateComponent` | "None" / "not configured" states | `text`, `icon?` | none | panels, lists | key passed in | text | M4 |
| `OmcChartDirective` | In-house ECharts host (approved: tree-shaken `echarts/core`): lazy module registration, theme from tokens, `ResizeObserver`, dispose on destroy, reduced motion | `options: EChartsCoreOption` (signal), `ariaLabel` | none | 4 chart cards | chart labels passed in; locale-aware formatters injected by containers | `role="img"` + `aria-label` summary | M5 |

## 4. Feature containers — `src/app/features/dashboard`

| Component | Responsibility | Inputs / outputs | `MonitoringStore` / `UIStore` dependencies | Reuse | Localization | Accessibility | Milestone |
|---|---|---|---|---|---|---|---|
| `DashboardPageComponent` | Shell grid, breakpoints, global Escape | — | `UIStore.escape` | — | `dir` from `LanguageService` | landmarks: `header`, `nav`, `main`, two `aside`s, analytics `section` | M4 |
| `AppHeaderComponent` | Brand, navigation, clock, badge, language, user | — | `isSimulated`; `LanguageService.language/setLanguage` | — | `app.title`, `nav.*`, new subtitle key | `nav` landmark, `aria-current="page"` | M4 |
| `NavTabsComponent` | 6 legacy items (DS-02); only Dashboard active | `items`, `active` | none | — | `nav.*` | unavailable items: `aria-disabled` + tooltip | M4 |
| `ClockComponent` | Date, time, time-zone label; 1 s tick | — | `FormatService.date/time` | — | locale from M3 | `<time datetime>`; not a live region | M4 |
| `SimulationBadgeComponent` | "Simulation mode · demo data" (only when simulated) | `compact?` | `isSimulated` | header, stage | `sim.badge`, `sim.badgeHelp` | help tooltip | M4 |
| `LanguageSwitchComponent` | `عربي` / `EN` | — | `LanguageService` | — | button text in its own `lang` | `role="group"`, `aria-pressed` | M4 |
| `HealthSummaryCardComponent` | Overall status, health %, distribution, open incidents, mean availability | — | `overallHealth`, `healthPct`, `distribution`, `distributionPct`, `systemCounts.totalSystems`, `kpis.availability`, **new** `openAlertCounts` | — | `health.*`, `dist.*` | donut has text equivalent (legend table) | M4 (donut chart M5) |
| `SystemStatsComponent` | Total / network / security systems | — | `systemCounts` | — | `stats.*` | `dl` semantics | M4 |
| `AreaHealthListComponent` | 11 areas: icon, name, status, availability; selects | — | `assets`, `metrics`, `selectedAreaId`, `focus`; command `UIStore.openEntity` | rows reused by asset rail tooltip | `asset.*`, `health.*` | listbox-like buttons, `aria-pressed` for selection | M4 |
| `IncidentFeedComponent` | Alerts list, focus toggle | — | `alerts`, `focusAlertId`; command `UIStore.toggleAlertFocus` | — | `alert.*`, `severity.*`, `alertStatus.*`, `confidence.*`, `FormatService.minutesAgo` | buttons with legacy accessible names, `aria-pressed`; polite announcement of new critical alerts | M4 |
| `IncidentContextCardComponent` | Focused or highest-priority incident: affected entities, path, impact (DS-04) | — | `focus`, **new** `contextIncident`, `links`, `getEntity` via store; commands `openEntity`, `focusAlert` | — | `incident.*`, `impact.*` | heading reflects "Focused" vs "Highest priority" | M4 |
| `RecentActionsComponent` | Latest actions | `limit` | `actions` | — | `action.*` | list | M4 |
| `TrafficChartCardComponent` | Inbound/outbound area chart | — | `traffic` | — | `traffic.*`, `unit.mbps` | chart summary (legacy aria text) | M5 |
| `AttackAttemptsCardComponent` | Total, delta, hourly bars | — | `attackStats`, `attackBars` | — | `attacks.*` | delta as text (▲/▼ + sign) | M4 (bars M5) |
| `ServiceAvailabilityCardComponent` | Services with status bars | — | `services`, `kpiStatus` (via domain `kpiStatus`) | — | `service.*`, `availability.*` | meters | M4 |
| `KpiGaugesCardComponent` | 3 gauges with state and threshold tooltip | — | `kpis`, `kpiStatus` | — | `kpi.*` incl. `kpi.tip.*` | each gauge: value + state text | M4 (gauges M5) |
| `LegendCardComponent` | Status legend, traffic/path keys, read-only + simulated statements | `compact?` | `isSimulated` | stage legend (lg) | `viz.legend.*`, `details.readonly`, `sim.*` | list | M4 |

## 5. Visualization — `src/app/visualization`

| Component / service | Responsibility | Inputs / outputs | Dependencies | Localization | Accessibility | Milestone |
|---|---|---|---|---|---|---|
| `VisualizationStageComponent` | Stage container: overlays, mode, panel inset measurement | — | `UIStore.vizMode/panel`, `MonitoringStore.focus/selectedAssetId` | — | `role="region"` with label | M4 (shell, empty canvas host) / M6 |
| `SceneViewportComponent` | Owns the single `WebGLRenderer` and the active scene controller; resize, visibility, context loss | `mode`, `sceneInput` (signal), `insets` → `pick(id)`, `hover(id, point)` | `SceneEngine` services | labels translated by `LabelLayer` with `LanguageService` | canvas `role="img"` + live text summary | M6 |
| `VizModeSwitcherComponent` | Infrastructure / Live Network | — | `UIStore.vizMode/setVizMode` | `viz.infra`, `viz.topology` | segmented control | M4 |
| `VizToolbarComponent` | Full screen, reset, zoom in/out, layers, help (DS-07) | → commands to `VisualizationCommands` | `UIStore.layers` (**new**, DS-07) | `viz.reset`, `viz.help`, new keys | icon buttons with labels/shortcuts | M4 (UI) / M6 (effects) |
| `AssetRailComponent` | Area quick access (Infrastructure mode) | — | `assets`, `selectedAreaId`, `focus`; `UIStore.openEntity` | `viz.assetNav`, `viz.railSummary` | buttons with name + status | M4 |
| `FocusChipComponent` | Shows focused incident; exit | — | `focus`; `UIStore.exitFocus`, panel open | `incident.focus`, `incident.exit` | buttons | M4 |
| `ScenarioSelectorComponent` | Simulation controls (only when simulated) | — | `scenarios`, `scenarioId`, `isSimulated`; `UIStore.applyScenario` | `viz.scenario`, `scenario.*` | labelled `select` | M4 |
| `DetailsPanelComponent` / `AssetDetailsComponent` / `IncidentDetailsComponent` | Legacy panel content (rows, metrics, freshness, connected, dependents, related alerts, incident fields, path, evidence, steps, admin links, exit focus) | — | `UIStore.panel`, `selectedEntity`, `focus`, `metrics`, `links`, domain `connectedIds`, `dependentsOf`, `alertsFor` (via store) | all legacy keys | `aria-live="polite"` region, focus moves to title on open and returns on close | M4 (content) / M7 (parity verification) |
| `SceneTooltipComponent` | Hover tooltip for 3D picks | — | `UIStore.hoveredId`, entity via store | `type.*`, `device.*` | not focus-trapping | M6 |
| `SceneInputMapper` (pure) | Maps `MonitoringState` + UI state to a typed `SceneInput` (entities, links, status, emphasis sets) — presentation mapping only | function | domain types | — | — | M6 |
| `SceneEngine` services | `RendererHost`, `InfrastructureSceneController`, `NetworkSceneController`, `AssetLibraryService` (GLB cache), `PostFxPipeline`, `PickingService`, `CameraRig`, `LabelLayer`, `QualityGovernor`, `MotionPolicy`, `VisualizationCommands` | see `THREEJS-VISUAL-ARCHITECTURE.md` | — | — | — | M6 |

## 6. Additions to the existing contracts (approved 2026-12-20, implemented in M4)

Approved on the condition that they **introduce no duplicated business logic**. They are additive;
no existing behaviour, test or golden changes. Binding rules:

- Each selector is a pure function over `MonitoringState` that only filters, counts or composes
  fields the domain already derives (`alerts` with their `severity`/`status` and existing order,
  `assets` with their derived `status`, `metrics[id].values`, `focusAlertId`). It never
  re-computes a status, health value, threshold, focus set or ordering.
- Existing derivations are reused, not re-implemented: `resolveFocus` for the focused incident,
  `kpiStatus` for KPI states, `deriveMonitoringState` for statuses and alert order.
- Checked on 2026-12-20: `core/domain` has no existing open-alert count, area-row or
  context-incident derivation, so these selectors add none twice. `core/domain/selectors.ts`
  does not exist yet and is created in M4.
- Unit tests assert equality with the underlying derived fields for all 10 scenarios (for
  example, `openAlertCounts().total` equals the number of non-resolved `alerts`).
- `UiState.layers` is presentation state only (no monitoring facts) and never affects
  `MonitoringStore`.

| Addition | Where | Purpose | Rule source |
|---|---|---|---|
| `openAlertCounts(state)` → `{critical, warning, info, unavailable, total}` excluding `resolved` | `core/domain/selectors.ts` + `MonitoringStore.openAlertCounts` | Health hero, incident button badge | Alert severity/lifecycle as defined in M2 |
| `areaHealthRows(state)` → areas with status and `metrics[id]?.values.availability` | same | Area list | Existing derived metrics |
| `contextIncident(state)` → focused alert, else first non-resolved alert (`alerts` is already ordered most important first) | same | Incident context card (DS-04) | Existing ordering |
| `UiState.layers: {labels, traffic, grid, platform}` + `toggleLayer()` | `core/state/ui-state.ts`, `UIStore` | Layers menu (DS-07; `platform` = globe infrastructure platform, DS-06) | Presentation only |

The quality override (*Auto / High / Balanced / Low*, `NETWORK-VISUALIZATION.md` §11) is local
state of `QualityGovernor`, not part of either store.

## 7. Localization requirements (all components)

- Arabic and English receive identical component structure; direction comes from
  `LanguageService.direction()` on `<html dir>` and CSS logical properties.
- All new strings (≈ 25 keys: subtitle, tool labels, layers, area list title, context card
  headings, legend/data-mode statements, unavailable-page tooltip) are added to the supplementary
  file in both languages, then `npm run i18n:extract`; parity tests extended to require both
  languages for every key.
- Numbers, percentages, dates and relative times only via `FormatService` (Latin digits in both
  languages, as M3).
- Entity names from `labelKey`; device labels (e.g. `DB-01`) and acronyms (VPN, IDS/IPS, ERP, IP)
  are language-neutral by design.

## 8. Testing per component (summary)

Shared components: unit tests for inputs/outputs and accessible names. Containers: unit tests with
`SeededSimulation` and `provideI18nTesting` verifying values equal store selectors in both
languages. Visual: Playwright screenshots per breakpoint and language (see
`VISUAL-ACCEPTANCE-CRITERIA.md`).
