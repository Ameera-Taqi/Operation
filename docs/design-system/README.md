# M3.5 — Design System and Visual Architecture (proposal)

**Status: proposal awaiting the owner's design approval. Nothing in this folder is implemented.**
M3.5 is design and planning only: no application code, SCSS token files, charts, Three.js scenes or
asset changes were made. Token values appear here as documentation only.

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

Provenance: the owner supplied two JPEG files (Design 02 SHA-256 `73d5c880a62f7be1e4bbf4e9be2022bb4a9e31d4dd1044345a3f4a25ea685f52`,
Design 03 `8a412f836d8a02256cc80f9037d70aa691553bd2333610e9906c29ab2621e2cc`) and asked for them to
be saved as `design-02.png` / `design-03.png`. They were converted with macOS `sips`; each PNG is
pixel-identical (maximum channel difference 0) to the macOS decoding of its JPEG, with the ICC
profile preserved. Committed unchanged in `7f88cde`.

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
| D02 central 3D (isometric, round lit platforms, badges, flow links) | Same composition using the 11 existing GLBs, runtime round plinths, status badges in labels, fat-line links with GPU particles | Positions from the domain data (already a ring around the Data Center); no fake buildings backdrop (**DS-09**) |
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
| D03 globe with continents, world map panel | Abstract holographic globe without geography; no world map | The data has no locations (**DS-06**) |
| D03 platform of infrastructure models under the globe | Low scanner floor ring only; infrastructure models stay in Infrastructure mode | Avoid two competing representations of the same entities (**DS-06**) |
| D03 chamfered panel frames, luminous edges | Rounded cards with 1 px luminous top edge; no chamfers | Restraint rule; chamfers optional (**DS-10**) |
| D03 placeholder bars | Replaced by real widgets listed above | Placeholders are guidance only |

## 5. Decisions requiring the owner's approval

Each has a recommendation; nothing is implemented until approved.

| ID | Question | Recommendation | Alternatives |
|---|---|---|---|
| DS-01 | Panel positions in Arabic | Keep the standing rule: side panels and scene overlays keep their physical positions; only the header order and in-panel content follow the reading direction | Mirror the whole layout in RTL |
| DS-02 | Navigation items | Keep the legacy six (Dashboard, Infrastructure, Cybersecurity, Network, Alerts, Reports) styled as D02 tabs; non-dashboard items stay visibly unavailable | Adopt D02's eight items (needs new keys; pages still out of scope) |
| DS-03 | Left-column rows | 11 infrastructure areas with derived availability | Six network groups (needs a new group-availability aggregation) |
| DS-04 | Incident context card | Focused incident, otherwise the highest-priority active alert, labelled as such; reported facts only | Show only when an incident is focused (empty state otherwise) |
| DS-05 | D02 widgets without data | Replace with the legacy data-backed widgets (traffic, attacks, services, KPIs) in D02/D03 styling | Add new simulated series to the domain (changes monitoring logic; not recommended now) |
| DS-06 | Design 03 globe | Abstract globe (lattice + graticule, no continents, no map panel); nodes placed by network group sectors; no asset platform under the globe | Decorative continents (implies geography — not recommended) |
| DS-07 | New scene controls | Add full screen, zoom in/out and a layers menu (labels, traffic particles, grid) — presentation only | Keep legacy reset + help only |
| DS-08 | Fonts | Self-host Cairo and Inter (OFL) WOFF2 subsets in `public/assets/fonts` (≈ 0.5 MB, one download, needs approval) | Google Fonts CDN as in legacy (offline failure, third-party request) |
| DS-09 | 3D backdrop | Gradient + fog + floor grid; no fake skyline/buildings | Faint skyline silhouettes as in legacy/D02 |
| DS-10 | Panel frame style | Rounded corners (10 px), 1 px border with luminous top edge | D03 chamfered corners (clip-path) |
| DS-11 | Icons | Reuse the vendored Flaticon UIcons 3.3.1 (regular/solid rounded), copied unchanged; attribution kept | New icon set (new dependency) |
| DS-12 | Status colours | Keep legacy values (`#35db65`, `#ffad32`, `#ff414d`, `#6d8096`) — they are in the golden-tested domain (`KPI_STATUS_COLOR`) | Shift amber towards D02's yellow `#f6c408` |
| DS-13 | Infrastructure camera | Front isometric view (azimuth 0°, elevation 35°) matching D02's symmetric ring; user orbit limited to ± 35° | Legacy angle (azimuth 14°, elevation 40°) |
| DS-14 | Round platforms | Runtime-generated round plinths under the unchanged GLBs (their square bases stay) | No plinths (square bases only) |
| DS-15 | Minimum supported viewport | Full layout from 1280 × 720; adaptive layouts down to 768 px wide; below that, a monitoring-only stacked layout | Desktop only (≥ 1280) |
| DS-16 | Chart time axes in Arabic | Time runs left → right in both languages (Latin digits, as legacy) | Mirror time axes in RTL |
| DS-17 | Standing constraint "Do not redesign the entire dashboard" | Treat the approved Design 02/03 vision as superseding it, with all functionality preserved | Restyle legacy layout only |
| DS-18 | Asset improvements (THREEJS §16) | Approve none now; revisit after M6 | Approve individual items |
