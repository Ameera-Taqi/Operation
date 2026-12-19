# M3.5 — Design System and Visual Architecture

**Status: approved by the owner on 2026-12-20, with the conditions recorded in §5.** This folder is
the governing design specification for M4–M9. M4 implemented the tokens, typography, icons and
dashboard layout (`src/styles/tokens/`, `docs/migration/m4/`); M5 implemented the chart theme
(DESIGN-SYSTEM §10, `src/app/shared/charts/`, `docs/migration/m5/`); the Three.js sections apply
from M6.

**Precedence:** the approved visual references (Design 02, Design 03) take precedence over the
appearance of the legacy dashboard. `legacy/` remains the functional reference only.

| Document | Content |
|---|---|
| [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) | Visual identity, colour, typography, spacing, grid, radius, borders, shadows, glow, iconography, controls, status and severity, cards, tooltips, details panels, charts, motion, accessibility; proposed SCSS tokens and CSS custom properties |
| [DASHBOARD-LAYOUT.md](DASHBOARD-LAYOUT.md) | Region-by-region layout, wireframes and exact grid specifications for 1920 × 1080, 1440 × 900 and 2560 × 1440 |
| [COMPONENT-ARCHITECTURE.md](COMPONENT-ARCHITECTURE.md) | Angular components: responsibility, inputs/outputs, state dependencies, reuse, localization, accessibility, milestone |
| [THREEJS-VISUAL-ARCHITECTURE.md](THREEJS-VISUAL-ARCHITECTURE.md) | Infrastructure view (Design 02): renderer, camera, scene, assets, materials, lighting, shadows, bloom, links, particles, status, labels, interaction, focus, performance, lifecycle; existing asset limitations |
| [NETWORK-VISUALIZATION.md](NETWORK-VISUALIZATION.md) | Network and cybersecurity view (Design 03): globe, mesh, nodes, arcs, data flow, states, threats, focus, selection, camera, budgets |
| [RESPONSIVE-AND-RTL.md](RESPONSIVE-AND-RTL.md) | Breakpoints, smaller screens, Arabic RTL and English LTR rules |
| [VISUAL-ACCEPTANCE-CRITERIA.md](VISUAL-ACCEPTANCE-CRITERIA.md) | Measurable acceptance criteria and how each is verified |
| [IMPLEMENTATION-PLAN.md](IMPLEMENTATION-PLAN.md) | Work breakdown for M4–M9, approvals needed, risks and deferred items |

## 1. Approved visual references

| Reference | File | SHA-256 | Pixels |
|---|---|---|---|
| Design 02 — main dashboard | `docs/design-references/design-02.png` | `4d9efa0f704f8f8c1e6433c598589afb036dee541f3c26caa51864bde5f144ed` | 1024 × 576 |
| Design 03 — network and cybersecurity | `docs/design-references/design-03.png` | `b8aa251603a3cf51c9e077e909a935c516072a0d2c82923082343f3a162ec9b9` | 1024 × 576 |

| Design 02 — original upload | `docs/design-references/design-02-original.jpg` | `73d5c880a62f7be1e4bbf4e9be2022bb4a9e31d4dd1044345a3f4a25ea685f52` | 1024 × 576 JPEG |
| Design 03 — original upload | `docs/design-references/design-03-original.jpg` | `8a412f836d8a02256cc80f9037d70aa691553bd2333610e9906c29ab2621e2cc` | 1024 × 576 JPEG |

Provenance: the owner supplied two JPEG files and asked for them to be saved as
`design-02.png` / `design-03.png`. They were converted with macOS `sips`; each PNG is
pixel-identical (maximum channel difference 0) to the macOS decoding of its JPEG, with the ICC
profile preserved (PNGs committed in `7f88cde`). At the owner's request the original uploads are
preserved byte-for-byte alongside the PNGs (`*-original.jpg`, committed in `7e6e3c0`).

Earlier references (`legacy/references/approved-dashboard.*` "Reference A", the Blender render
"Reference B", the asset-library concept sheet and the topology mesh reference) remain historical
inputs. Design 02 and Design 03 now govern the visual design; `legacy/` remains the functional
reference.

## 2. Reference image analysis

Measurements are taken from the 1024 × 576 images (± 3 px) and scaled to 1920 × 1080 where stated.
Colours were measured by median-cut quantisation and by sampling vivid pixels (saturation > 0.6,
value > 0.75).

### Design 02 — main dashboard

```
┌───────────────────────────────────────────────────────────────────────────────────────────┐
│ ◈ IT Operations Command Center   [Home] Network Servers Databases Apps Cyber Incid Reports │ 8 %
│   Real-time Monitoring · Unified Observability              📅 date · 10:45 PM (Asia/Kuwait) 👤│
├──────────────┬──────────────────────────────────────────────┬─────────────────────────────┤
│ Overall      │ [Infrastructure Overview][Live Network Topo.] ⤢│ Live Incident Feed (3) View→│
│ Health       │                    ☁ Internet                ⟳│ ▣ DB service down   Critical│
│ ✔ Services   │       Firewall ✔            Databases ⚠      +│ ▣ High CPU usage    Warning │
│   operational│  Network ✔      ▣▣ Data Center ▣▣    Servers ✔ −│ ▣ Latency increase  Warning │
│ Network 99.6 │       Applications ✔       Cybersecurity ✔   ≋├─────────────────────────────┤
│ Servers 98.9 │                 Users ✔                       │ Root Cause Analysis  Details│
│ Databases ⚠  │   isometric 3D, round lit platforms,          │ ▣ Root cause: DB-01         │
│ Apps   99.2  │   green/red links with flow dots              │ APP-01 · APP-02 · REP-01    │
│ Cyber  99.8  │                                               ├─────────────────────────────┤
│ Incidents 12 │                                               │ Impact Analysis   3 / 124 / H│
├──────────────┴───────┬──────────────┬─────────────────┬──────┴──────────┬──────────────────┤
│ Service Availability │ Incidents    │ Key Resource    │ Observability   │ Legend           │ 27 %
│ (24 h, 4 lines)      │ (7 d donut)  │ Utilization ███ │ read-only etc.  │ status · traffic │
└──────────────────────┴──────────────┴─────────────────┴─────────────────┴──────────────────┘
   19 %                         52 % (centre)                          26 %
```

- **Composition.** Header ≈ 8.3 % of height; main row ≈ 60 %; bottom row ≈ 27 %. Columns
  ≈ 19.5 % / 52 % / 25.5 %. The 3D scene is the focal point but the right column is wide.
- **Identity.** Very dark navy surfaces (dominant `#000812`–`#001d35`), thin cyan-tinted borders,
  rounded cards (≈ 6 px at 1024 → ≈ 10–12 px at 1920), restrained glow on the active navigation
  item, segmented control and lit 3D platforms. Typography: one sans family, semibold headings,
  large tabular numbers for KPIs.
- **Accents measured.** Cyan `#28caf0` / blue `#1d9edf` (most frequent vivid hues), green
  `#18d92c`–`#51e44d`, yellow-amber `#f6c408` / `#fbaf0c`, red `#ec4450`.
- **3D scene.** Orthographic-looking isometric view, Data Center centred on a raised round platform,
  eight areas on round platforms in a ring with status check badges, labels in dark pills below
  each platform, links as glowing tubes with flow dots (green healthy, red failing), dark floor with
  faint grid, dim city/server-hall backdrop, cyan rim lighting.
- **Controls.** Mode switcher centred at the top of the scene; vertical tool stack at the scene's
  end edge (full screen, reset, zoom in, zoom out, layers).
- **Data shown that the monitoring state does not contain** (see §4): 24-hour availability history
  per category, incidents of the last 7 days, storage and DB-connection utilization, affected-user
  estimate, "business impact" rating, root-cause assertions, category availability for
  "Servers/Network/…" groupings.

### Design 03 — network and cybersecurity

```
┌───────────────────────────────────────────────────────────────────────────────────────────┐
│ ⛨                       [⌂]  ≋  ⛨  ⋔  🔔  ▥  ▤                                          👤│
├────────────┬───────────────────────────────────────────────────────────┬──────────────────┤
│ ◔ donut +  │              ◯ holographic globe: dot lattice,           │ ⚠ ▬▬▬▬ (red)      │
│   legend   │                graticule, nodes (green/amber/red),        │ ⚠ ▬▬▬▬ (amber)    │
├────────────┤                arcs, one critical node                    │ ⚠ ▬▬▬▬ (amber)    │
│ ▣ ▬▬▬▬     │                                                           │ ✔ ▬▬▬▬            │
│ ⋔ ▬▬▬▬     │      ═══ circular platform with infrastructure models ═══ │ ✔ ▬▬▬▬            │
│ ⛨ ▬▬▬▬     │          (racks, DB, cloud, shield, lock, buildings)      ├──────────────────┤
│ ▣ ▬▬▬▬     │                                                           │ world map + arcs │
├────────────┤                                                           ├──────────────────┤
│ area chart │  ┌──────────────── bottom strip ────────────────┐         │ ◠ ◠ ◠  3 gauges  │
├────────────┤  │ ≋ ▬▬▬▬ (green)   ✉ ▬▬▬▬ (amber)              │         │ green amber red  │
│ bar chart  │  │ ▣ ▬▬▬▬ (cyan)    👥 ▬▬▬▬ (red)                │         │                  │
└────────────┴──┴───────────────────────────────────────────────┴─────────┴──────────────────┘
```

- **Composition.** Full-height side columns (≈ 22 % each) framing a centre stage; the globe sits
  above a circular platform; one bottom strip under the stage. Panels have chamfered/angled frame
  corners and luminous cyan edges.
- **Identity.** Same navy base (dominant `#010a14`–`#01354e`); stronger teal-cyan holographic
  accents (`#20caea`, `#27e2c5`, green `#12e996`), yellow-amber `#f7cf43`, red `#ec555b`.
- **Content.** Placeholder bars only (no readable text or values). Widget types are recognisable:
  status donut + legend, icon rows with progress bars, area chart, bar chart, alert list with
  severity icons and bars, world map with arcs, three radial gauges, bottom strip of four
  icon + bar rows (layers, database, mail, users).

### What both share (the design system)

Dark navy surface ramp, cyan as the identity accent, green/amber/red/grey status semantics,
rounded dark cards with thin luminous borders, icon-led rows, radial gauges, donut, area and bar
charts, a central immersive 3D stage with overlays, one header with icon navigation and a user
avatar.

## 3. Proposed visual identity (summary)

"Calm command centre": a deep navy, low-glare canvas where light is reserved for meaning. Cyan is
the identity and *normal traffic* colour; green, amber, red and grey carry status only; glow is
used on at most three kinds of element at a time (active navigation item, the selected entity, and
critical activity). Cards are opaque and quiet; translucency is limited to overlays floating over
the 3D stage. The 3D scene carries the cinematic quality: physically based materials, a single
key light with soft shadows, luminance-selective bloom on emissive details, animated data flow and
smooth camera choreography. Both visualization modes share the same tokens, status colours, label
style, overlay controls and motion language. Full detail in [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md).

## 4. Reference vs proposed implementation

| Reference element | Proposal | Difference and reason |
|---|---|---|
| D02 header: brand + subtitle, 8 icon tabs, date/time with time-zone, avatar | Brand + subtitle, legacy 6 navigation items in D02 tab style, clock with time-zone, AR/EN switch, simulation badge, avatar | Tabs: decision **DS-02**. AR/EN switch and simulation badge are required functionality not shown in D02 |
| D02 Overall Health card | Overall health hero: status icon + label, health %, open critical/warning counts, mean service availability, status donut and distribution legend (D03 donut) | Donut merged in to keep the legacy distribution widget without a separate card |
| D02 category rows (Network 99.6 %…) | Infrastructure areas list: 11 real areas, status icon + label, area availability (derived metric), click selects area | Category groupings do not exist in the data; areas do (**DS-03**) |
| D02 "Incidents 12 Open" row | Open-incident count in the health hero | Derived from alerts |
| — (legacy) System statistics | Three compact stat tiles (total / network / security systems) | Legacy feature kept |
| D02 central 3D (isometric, round lit platforms, badges, flow links) | Same composition using the 11 existing GLBs, runtime round plinths, status badges in labels, fat-line links with GPU particles; configurable cinematic isometric camera validated against D02 (**DS-13**) | Positions from the domain data (already a ring around the Data Center) |
| D02 backdrop (dim server hall / city, haze, grid) | Subtle cinematic environment: depth haze, horizon glow, detailed floor grid with soft reflections, ambient and rim lighting (**DS-09**) | No skyline or building silhouettes (distracting decoration) |
| D02 mode switcher + tool stack | Same placement; tools: full screen, reset, zoom in/out, layers, help | Full screen, zoom and layers are new presentation-only controls (**DS-07**) |
| — (legacy) asset rail, focus chip, scenario selector, simulation badge | Kept as scene overlays | Legacy features |
| D02 Live Incident Feed | Incident feed: severity icon tile, title, description, time, severity badge, lifecycle and confidence tags; 4 visible | "View all" omitted (internal Alerts page out of scope) |
| D02 Root Cause Analysis | Incident context: focused (or highest-priority active) incident's affected entities, reported path and path kind | No root-cause claims; only reported facts (**DS-04**) |
| D02 Impact Analysis (3 apps / 124 users / High) | Impact statement from the alert (`impactKey`) inside incident context | No user counts or ratings exist (**DS-04**) |
| — (legacy) Recent actions | Compact card at the bottom of the right column | Legacy feature kept |
| D02 Service Availability (24 h lines) | Network traffic area chart (inbound/outbound, Mbps) | No availability history exists (**DS-05**) |
| D02 Incidents last 7 days donut | Attack attempts: 24 h total, change vs previous 24 h, hourly bars (D03 bar chart) | No 7-day history exists (**DS-05**) |
| D02 Key Resource Utilization bars | Critical services availability bars (ERP, documents, e-mail, portal) | Storage/DB-connection metrics do not exist (**DS-05**) |
| D03 three radial gauges | KPI gauges: availability, response time, utilization with legacy thresholds | Direct match |
| D02 Observability + Legend | "Legend and data mode": status legend, traffic/path keys, read-only statement, simulation state | D02's "Data from monitored systems" would be false while simulated |
| D03 globe with continents, world map panel | Abstract holographic globe without geographic data; no world map | The data has no locations (**DS-06**) |
| D03 platform of infrastructure models under the globe | **Retained (DS-06):** circular infrastructure platform beneath the globe with the 11 existing area GLBs, status rings and the defined area connections; each model is linked to its hub on the globe on hover/selection | Same entities and statuses as the globe — one data source; adaptive quality tiers |
| D03 / D02 panel arrangement in Arabic | Whole dashboard layout mirrors in RTL (**DS-01**); 3D scenes never mirror | Owner decision |
| D03 chamfered panel frames, luminous edges | Rounded cards with 1 px luminous top edge; no chamfers | Restraint rule; chamfers optional (**DS-10**) |
| D03 placeholder bars | Replaced by real widgets listed above | Placeholders are guidance only |

## 5. Approved design decisions (owner, 2026-12-20)

| ID | Subject | Approved decision | Where specified |
|---|---|---|---|
| DS-01 | Layout direction | **Approved with condition:** the dashboard layout mirrors appropriately between Arabic RTL and English LTR (header, columns, bottom-row order, stage overlays, details panel, in-card content). **The 3D scenes are never mirrored.** Supersedes the earlier rule "panel physical positions do not mirror" | `DASHBOARD-LAYOUT.md` §7, `RESPONSIVE-AND-RTL.md` §3 |
| DS-02 | Navigation items | Approved: legacy six items in D02 tab style; non-dashboard items visibly unavailable | `DASHBOARD-LAYOUT.md` §1 |
| DS-03 | Left-column rows | Approved: 11 infrastructure areas with derived availability | `DASHBOARD-LAYOUT.md` §1 |
| DS-04 | Incident context card | Approved: focused incident, otherwise the highest-priority active alert, labelled; reported facts only | `COMPONENT-ARCHITECTURE.md` §6 |
| DS-05 | D02 widgets without data | Approved: replaced by the data-backed legacy widgets in D02/D03 styling | §4 above |
| DS-06 | Design 03 globe | **Approved with conditions:** abstract holographic globe without invented geographic data; **the infrastructure platform beneath the globe is retained as in Design 03**; adaptive quality settings | `NETWORK-VISUALIZATION.md` §3, §5a, §11 |
| DS-07 | Scene controls | Approved: full screen, zoom in/out, layers menu (presentation only) | `COMPONENT-ARCHITECTURE.md` §5–§6 |
| DS-08 | Fonts | Approved: self-hosted Cairo and Inter WOFF2 (download in M4) | `DESIGN-SYSTEM.md` §3 |
| DS-09 | 3D environment | **Approved with condition:** subtle cinematic environment with depth, grid details and ambient lighting; no distracting decorative elements | `THREEJS-VISUAL-ARCHITECTURE.md` §7 |
| DS-10 | Panel frames | Approved: rounded corners, 1 px border with luminous top edge | `DESIGN-SYSTEM.md` §5, §9 |
| DS-11 | Icons | **Approved with condition:** licensing and attribution are verified before reuse (M4 gate) | `DESIGN-SYSTEM.md` §6.1 |
| DS-12 | Status colours | Approved: legacy values kept | `DESIGN-SYSTEM.md` §2.3 |
| DS-13 | Infrastructure camera | **Approved with condition:** configurable cinematic isometric camera; final framing visually validated against Design 02 | `THREEJS-VISUAL-ARCHITECTURE.md` §3, VA-3D13 |
| DS-14 | Round platforms | Approved: runtime plinths under the unchanged GLBs | `THREEJS-VISUAL-ARCHITECTURE.md` §9 |
| DS-15 | Viewports | Approved: full layout from 1280 × 720, adaptive below | `RESPONSIVE-AND-RTL.md` §1–§2 |
| DS-16 | Chart time axes | Approved: left → right in both languages | `RESPONSIVE-AND-RTL.md` §3 |
| DS-17 | Redesign constraint | Approved: the Design 02/03 vision supersedes "do not redesign the entire dashboard"; all functionality preserved. The approved references take precedence over the legacy appearance | `DECISIONS.md` |
| DS-18 | Asset improvements | **Approved with condition:** all existing assets preserved for now; visual quality reassessed during M6; any improvement needs a separate approval | `THREEJS-VISUAL-ARCHITECTURE.md` §18 |
| — | Contract additions | Approved: read-only selectors, incident-context selection and layers control, **provided they introduce no duplicated business logic** | `COMPONENT-ARCHITECTURE.md` §6 |
