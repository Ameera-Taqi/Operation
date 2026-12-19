# Dashboard Layout Architecture

Status: **approved (M3.5, 2026-12-20)**. Positions are expressed in logical terms (inline-start
/ inline-end). Per DS-01 the whole dashboard layout mirrors between English LTR and Arabic RTL;
the 3D scenes never mirror. Wireframes and pixel tables are drawn for English (inline-start =
left); the Arabic layout is their mirror image (§7, `RESPONSIVE-AND-RTL.md`).

## 1. Regions and content

| Region | Content (all values from `MonitoringStore` unless noted) | Reference |
|---|---|---|
| **Header** | Brand tile + app title + subtitle; navigation (6 items, Dashboard active); clock (date, time, time zone); simulation badge; AR/EN switch; user button | D02 header |
| **Left — System health summary** | Overall health hero: status icon + label (`overallHealth`), health % (`healthPct`) in a donut of `distribution`, distribution legend (count + % per status + total), open incidents by severity, mean service availability (`kpis.availability`) | D02 Overall Health + D03 donut |
| **Left — Infrastructure statistics** | Stat tiles: total systems, network devices, security devices (`systemCounts`); infrastructure areas list: 11 areas (`assets` without parent) with type icon, name, status indicator, area availability (`metrics[areaId].values.availability`); click → `selectAsset` + asset panel | D02 category rows, legacy stats |
| **Centre — Immersive stage** | Three.js canvas (Infrastructure or Live Network mode) + overlays below | D02 centre, D03 globe |
| Stage overlay: mode switcher | Segmented control, top centre | D02 |
| Stage overlay: status strip | Top start: simulation badge (compact), focus chip when an incident is focused | legacy |
| Stage overlay: visualization controls | Vertical stack at the stage's inline-end edge: full screen, reset view, zoom in, zoom out, layers, help | D02 |
| Stage overlay: asset rail | Vertical icon rail at the stage's inline-start edge, Infrastructure mode only; 11 areas + healthy summary | legacy |
| Stage overlay: simulation controls | Bottom start: scenario selector (only when `isSimulated`) | legacy |
| Stage overlay: legend | Bottom centre compact legend chips at lg; moved to the bottom row at xl/xxl | legacy / D02 legend |
| Stage overlay: details panel | Asset or incident details, at the stage's inline-end edge (next to the incident column) | legacy |
| **Right — Live alerts** | Incident feed (`alerts`, most important first): icon tile, title, description, relative time, severity badge, lifecycle and confidence tags; 4 visible at xl; click toggles incident focus | D02 Live Incident Feed |
| **Right — Incident focus context** | Focused incident, else highest-priority active alert (labelled): affected entities (chips, max 4 + "more"), reported path (from → to list, path-kind note), impact statement (`impactKey`); "Details" opens the incident panel | D02 Root Cause + Impact (DS-04) |
| **Right — Recent actions** | Last 3 (xl) / 2 (lg) actions with time | legacy |
| **Bottom — Traffic analytics** | Network traffic area chart (inbound/outbound Mbps, last values in legend) | D02 availability chart slot (DS-05) |
| **Bottom — Attack attempts** | 24 h total, change vs previous 24 h, 24 hourly bars | D03 bar chart |
| **Bottom — Service availability** | Critical services (ERP, documents, e-mail, portal): name, %, status bar | D02 utilization bars / D03 bottom strip |
| **Bottom — KPI indicators** | Three gauges: availability, response time, utilization; status label + threshold tooltip | D03 gauges |
| **Bottom — Legend and data mode** (xl/xxl) | Status legend (healthy, warning, critical, unavailable, traffic, incident path, dependency); "Read-only view" and "Simulated data" statements | D02 Observability + Legend |

## 2. Wireframe — 1920 × 1080 (xl, baseline)

```
x: 0    12          364 376                                    1464 1476                    1908 1920
y:0 ┌─────────────────────────────────────────────────────────────────────────────────────────────┐
    │ ◈ Operations Monitoring Center   ▣Dashboard ▣Infra ▣Cyber ▣Network ▣Alerts ▣Reports  🕒 Sun 20 Dec│
    │   Monitoring · Visualization                                  ⚗ Simulated  [عربي|EN]  10:45 👤│ 72
 72 ├─────────────────────────────────────────────────────────────────────────────────────────────┤
 84 │┌───────────────┐ ┌───────────────────────────────────────────┐ ┌────────────────────────────┐│
    ││ ♥ Overall     │ │⚗ sim · ◎ Focus: DB outage ✕  [▣ Infra|⋔ Network]               ⤢ │ │🔔 Live incidents  (4)       ││
    ││ ◔ 93%  ✔Healthy│ │▕                                                   ⟲ │ │┌──┐ Database service down  ││
    ││   ● 132 93%   │ │▕▣                                                  + │ ││▣ │ DB cluster unreachable   ││
    ││   ● 2    1%   │ │▕▣              ☁ internet                          − │ │└──┘ 3 min · ●Critical·Active││
    ││   ● 2    1%   │ │▕▣       firewall          ids-ips                  ≋ │ │┌──┐ …  (4 rows × 76 px)      ││
    ││   ● 6    4%   │ │▕▣ core-sys     ▣▣ dc-core ▣▣       vpn             ? │ │└──┘                         ││
    ││ ⚠ 1 critical  │ │▕▣   databases                 corp-network          │ ├────────────────────────────┤│
    ││ 99.1% avail.  │ │▕▣        applications  user-svcs   branches   ┌──────┴─┐│ ◎ Incident context  Details││
    │├───────────────┤ │▕▣                                              │ details ││ ●Critical  DB outage       ││
    ││ 142 │ 98 │ 24 │ │▕▣                                              │ panel   ││ Affected: [DB-01][DB-02]+2 ││
    │├───────────────┤ │▕✔ 9/11                                         │ 380 px  ││ Path: DB → Apps (failed)   ││
    ││ ▦ Areas       │ │                                                │ (when   ││ Impact: ERP, portal …      ││
    ││ ▣ Data Center ✔99.9│ │                                         │  open)  │├────────────────────────────┤│
    ││ ▣ Internet    ✔99.9│ │ ⚙ Scenario [Normal operations ▾]        └────────┘│ ✔ Recent actions            ││
    ││ … 11 rows     │ │                                                          │ 3 rows                     ││
    │└───────────────┘ └───────────────────────────────────────────┘ └────────────────────────────┘│
800 ├─────────────────────────────────────────────────────────────────────────────────────────────┤
812 │┌──────────────────────┐┌───────────────┐┌─────────────────┐┌──────────────────┐┌────────────┐│
    ││ ≈ Network traffic    ││ ⛨ Attack att. ││ ▥ Critical svc. ││ ◠ KPIs            ││ Legend     ││
    ││ area chart, 2 series ││ 1,248  ▼-37%  ││ ERP      100% ██ ││ ◠99.1 ◠132ms ◠47%││ ● healthy …││
    ││                      ││ ▂▃▅▂▆▃ 24 bars││ Portal  95.8% █▌ ││ ✔ok  ✔ok   ✔ok    ││ read-only  ││
    │└──────────────────────┘└───────────────┘└─────────────────┘└──────────────────┘└────────────┘│
1068└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Grid specification (xl: 1600–2199 px wide; reference 1920 × 1080)

```css
.omc-shell {
  display: grid;
  height: 100dvh;
  grid-template-rows: 72px minmax(0, 1fr) 256px;
  grid-template-columns: 352px minmax(0, 1fr) 432px;
  grid-template-areas: "header header header" "start stage end" "bottom bottom bottom";
  /* grid columns follow the inline direction: "start" is left in LTR and right in RTL */
  column-gap: 12px; row-gap: 12px; padding: 0 12px 12px;
}
.omc-bottom { display: grid; gap: 12px;
  grid-template-columns: 1.45fr 1fr 1.1fr 1.35fr 0.8fr; }
```

| Box | x | y | width | height |
|---|---|---|---|---|
| Header | 0 | 0 | 1920 | 72 |
| Start column (health; left in EN) | 12 | 84 | 352 | 716 |
| Stage | 376 | 84 | 1088 | 716 |
| End column (incidents; right in EN) | 1476 | 84 | 432 | 716 |
| Bottom row | 12 | 812 | 1896 | 256 |
| Bottom cards (5) | — | 812 | 470 / 324 / 357 / 438 / 259 (± 1) | 256 |
| Left: health hero / stat tiles / areas | — | — | 352 | 212 / 76 / 404 (gaps 12) |
| Right: incidents / context / actions | — | — | 432 | 360 / 220 / 112 (gaps 12) |
| Details panel (in stage) | stage right − 16 − 380 | stage top + 16 | 380 | 684 |
| Mode switcher | centred | stage top + 14 | auto (≈ 420) | 40 |
| Tool stack | stage right − 14 − 36 | stage top + 64 | 36 | 6 × 36 + 5 × 6 |
| Asset rail | stage left + 14 | stage top + 64 | 44 | ≤ stage height − 140 |
| Scenario selector | stage left + 14 | stage bottom − 14 − 36 | auto (≤ 340) | 36 |

Stage share of the viewport: 1088 × 716 = 37.6 % of the screen area (Design 02: ≈ 31 %) —
the stage is deliberately larger than the reference because the 3D visualization is the focal
point.

## 3. Wireframe — 1440 × 900 (lg: 1280–1599 px)

```
┌──────────────────────────────────────────────────────────────────────────────┐ 60
│ ◈ Operations Monitoring Center  ▣Dash ▣Infra ▣Cyber ▣Net ▣Alerts ▣Rep ⚗ AR|EN 🕒 👤│
├─────────────┬──────────────────────────────────────────┬─────────────────────┤
│ Health hero │ [Infra|Network]                       ⤢ │ Live incidents (4)  │
│ (donut 96)  │▕▣                                     ⟲ │ 4 rows × 68 px      │
├─────────────┤▕▣          3D stage 752 × 602          + │                     │
│ 142│98│24   │▕▣                                     − │─────────────────────│
├─────────────┤▕▣                                     ≋ │ Incident context    │
│ Areas (11,  │                                          │ (compact)           │
│ scrolls 1)  │ ⚙ Scenario ▾   ● ● ● ● ● legend chips    │ Recent actions (2)  │
├─────────────┴──────────┬──────────┬───────────┬───────┴─────────────────────┤ 208
│ Network traffic        │ Attacks  │ Services  │ KPIs                        │
└────────────────────────┴──────────┴───────────┴─────────────────────────────┘
```

```css
@media (min-width: 1280px) and (max-width: 1599px) {
  .omc-shell { grid-template-rows: 60px minmax(0, 1fr) 208px;
               grid-template-columns: 296px minmax(0, 1fr) 352px;
               column-gap: 10px; row-gap: 10px; padding: 0 10px 10px; }
  .omc-bottom { grid-template-columns: 1.4fr 1fr 1.1fr 1.3fr; gap: 10px; }
}
```

| Box | x | y | width | height |
|---|---|---|---|---|
| Header | 0 | 0 | 1440 | 60 |
| Left / stage / right | 10 / 316 / 1078 | 70 | 296 / 752 / 352 | 602 |
| Bottom row | 10 | 682 | 1420 | 208 |
| Left: hero / tiles / areas | — | — | 296 | 184 / 64 / 334 (areas list scrolls) |
| Right: incidents / context / actions | — | — | 352 | 316 / 176 / 90 |
| Details panel | stage right − 12 − 340 | stage top + 12 | 340 | 578 |

Navigation labels shorten to icon + label at ≥ 1400 px and icon-only with tooltips below 1400 px.
The legend leaves the bottom row and becomes compact chips at the stage's bottom centre (legacy
placement).

## 4. Wireframe — 2560 × 1440 (xxl: ≥ 2200 px)

Same structure as xl with `--omc-ui-scale: 1.25` (all type and component sizes × 1.25) and wider
columns — the extra pixels go to the stage, not to bigger empty cards.

```css
@media (min-width: 2200px) {
  .omc-shell { grid-template-rows: 88px minmax(0, 1fr) 336px;
               grid-template-columns: 448px minmax(0, 1fr) 544px;
               column-gap: 16px; row-gap: 16px; padding: 0 16px 16px; }
  .omc-bottom { grid-template-columns: 1.45fr 1fr 1.1fr 1.35fr 0.8fr; gap: 16px; }
}
```

| Box | x | y | width | height |
|---|---|---|---|---|
| Header | 0 | 0 | 2560 | 88 |
| Left / stage / right | 16 / 480 / 2000 | 104 | 448 / 1504 / 544 | 968 |
| Bottom row | 16 | 1088 | 2528 | 336 |
| Right: incidents / context / actions | — | — | 544 | 6 rows (500) / 280 / 156 |
| Details panel | stage right − 20 − 440 | stage top + 20 | 440 | 928 |

The incident feed shows 6 alerts; the renderer's pixel-ratio cap keeps GPU cost bounded
(see `THREEJS-VISUAL-ARCHITECTURE.md` §15).

## 5. Smaller screens (summary; full rules in `RESPONSIVE-AND-RTL.md`)

| Width | Layout | What stays visible without scrolling |
|---|---|---|
| 1024–1279 (md) | Start (health) column becomes a horizontal **health strip** above the stage (hero condensed, 3 stats, area count); end (incident) column becomes a **slide-over drawer** from the inline-end opened from a header "Incidents (n)" button that is badged with the open critical count; bottom row is a 2 × 2 grid below the stage (page scrolls vertically) | Header, health strip, stage, incident button with count |
| 768–1023 (sm) | Single column: header (navigation in a menu), health strip, stage (16:10, min 360 px tall), incidents list (inline, 4), KPIs, services, traffic, attacks | Overall health, open incidents, stage |
| < 768 (xs) | Monitoring-only stack: health hero, incidents list, KPIs, services; the stage stays available as a reduced-quality block (no static image) with mode switcher and reset; details open as full-screen sheets | Overall health, incidents |

Essential functions that never disappear at any size: overall health, open incidents with severity,
incident details and focus, KPIs, language switch, simulation badge, both visualization modes.

## 6. Overlay rules inside the stage

- Overlays never cover the area reserved for the scene's framing: the camera fit uses the measured
  overlay rectangles (ResizeObserver) instead of hard-coded pixel bands (legacy used 58/56/16 px).
- When the details panel opens, the camera pans so the subject stays in the remaining area (legacy
  panel-aware framing, 550 ms).
- The asset rail and tool stack keep 14 px from the stage edge (xl), 12 px (lg), 20 px (xxl).
- Focus chip and simulation badge share the top-start strip; the mode switcher stays centred; on
  narrow stages (< 820 px) the switcher shows icons + short labels.

## 7. Arabic layout (DS-01, approved: mirror the layout, never the 3D scene)

The Arabic layout is the mirror image of the English wireframes:

```
English (LTR)                                    Arabic (RTL)
┌ brand · nav ·················· actions ┐       ┌ actions ·················· nav · brand ┐
│ health │        stage        │ alerts  │       │ alerts  │        stage        │ health │
│ stats  │ rail▕   3D   ▏tools │ context │       │ context │ tools▕   3D   ▏rail │ stats  │
│ areas  │        [panel→]     │ actions │       │ actions │     [←panel]        │ areas  │
├ traffic · attacks · services · KPIs · legend ┤ ├ legend · KPIs · services · attacks · traffic ┤
```

- No separate RTL template is needed: CSS grid places column 1 at the inline-start, so the
  `start` area (health column, 352 px at xl) moves to the right and the `end` area (incident
  column, 432 px) to the left when `dir="rtl"`.
- Header, bottom-row order, stage overlays (rail, tool stack, focus chip, scenario selector,
  details panel) and in-card content follow the reading direction; progress bars fill from the
  inline-start.
- **The 3D scenes do not mirror:** the camera, asset positions, globe sectors and particle
  directions are identical in both languages. The camera framing re-computes from the mirrored
  overlay rectangles, so the scene stays fully visible.
- Charts: time axis left → right in both languages (DS-16); gauges and donut clockwise; legends
  and titles follow RTL.
- Pixel tables in §2–§4 apply with x mirrored: `x_ar = viewportWidth − x_en − width`.
