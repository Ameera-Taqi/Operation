# Project context — Operations Monitoring Center (OMC)

Written 2026-12-19 during the relocation from `~/Desktop/Operation` (iCloud-synced) to
`~/Developer/Operation`. Cursor chat history is tied to the old workspace path, so this folder
(`docs/PROJECT-CONTEXT.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `DECISIONS.md`, `HANDOVER.md`) is the
carried-over record. Everything here is sourced from the original requests, the code, or the M0
evidence; items that could not be recovered are listed explicitly in
[Unrecoverable context](#unrecoverable-context).

Updated later on 2026-12-19 with the owner's M1 corrective-action authorization, which supplied the
approved product vision, the visual direction (Design 02 / Design 03 descriptions) and the approved
roadmap (`docs/ROADMAP.md`).

## Vision (from the Phase 01 brief, 2026-12-17)

> "Build a unified, interactive Operations and Security Monitoring Center that provides centralized
> visibility into: network infrastructure, servers, databases, applications and services,
> cybersecurity threats, operational incidents, system dependencies, service availability,
> incident impact and potential root causes."

> "The platform is a centralized observability and visualization layer, not a replacement for
> existing specialized monitoring and administration tools."

- Primary users: computer engineers and IT operations specialists. Priorities: ease of use, rapid
  incident identification, clear hierarchy, minimal cognitive load, progressive disclosure,
  technical accuracy.
- Read-only by design: the dashboard must not modify databases, restart servers, change firewall or
  network configuration, or execute remediation. It links out to specialised admin tools
  (placeholder `adminTool` URLs in `legacy/scripts/mock-data.js`).
- Responsibility: detection visibility, correlation, visualization, impact analysis, incident
  tracking.
- Bilingual: Arabic (RTL, Cairo) and English (LTR, Inter); **one active language at a time** (no
  duplicated bilingual subtitles). Since M3.5 (DS-01, 2026-12-20) the dashboard layout mirrors
  between Arabic RTL and English LTR; the 3D scene is never mirrored (previously: panel physical
  positions did not mirror).

## Approved product vision (owner, 2026-12-19)

> "The Operations Monitoring Center is a premium, immersive, enterprise-grade operations command
> center."

> "The legacy prototype is the functional reference, not the final visual design reference."

Approved visual direction (owner's descriptions, verbatim):

- **Design 02:** "cinematic main dashboard with realistic interactive 3D infrastructure,
  sophisticated lighting, monitoring widgets and operational indicators."
- **Design 03:** "immersive holographic network topology and cybersecurity visualization with
  interconnected nodes, digital globe concepts and animated data flows."

> "These descriptions are not substitutes for the original approved images. The original images
> will be provided before the Design System milestone."

Consequences:

- Functional parity with `legacy/` is mandatory; pixel-for-pixel reproduction of the legacy
  dashboard is not required.
- No replacement reference images are generated, and no visual design is implemented, before the
  Design System and Visual Architecture approval (M3.5).
- The Angular app currently shows a neutral foundation placeholder; it is not a design.

## Current state (2026-12-20)

| Area | State |
|---|---|
| Legacy prototype (`legacy/`) | Working HTML/CSS/JS + Three.js 0.170 dashboard, simulated data only. Phase 01–03 refinements + Flaticon UIcons/asset-rail UI pass complete. Regression: Phase 01 (9 runs, 0 errors), i18n OK, Phase 02 69/69, Phase 03 109/109. |
| Dashboard visual approval | **No explicit approval of the Phase 03 dashboard is recorded** in the available history. The standing rule "Do not proceed to the internal pages until the dashboard receives explicit approval" still applies. |
| Blender assets (`blender/`) | 11 asset library GLBs + Data Center source, renders, contact sheet, composition. Must not be regenerated or modified. |
| Angular migration (Phase 04) | **M0 complete and approved** (2026-12-19). Relocation complete. **M1 complete and approved** (with documented limitations). **M2 complete and approved** (`ba9d558`; legacy domain in `src/app/core/{models,domain}`, golden parity 442/442). **M3 complete and approved** (`c35610d`; simulated provider behind `MONITORING_PROVIDER`, Signals stores, Arabic/English via ngx-translate with 328/328 legacy keys). **M3.5 design system and visual architecture complete and approved** (2026-12-20; `docs/design-system/`; decisions DS-01 … DS-18 approved, six with conditions; approval commit `4b1ea85`). **M4 dashboard shell and widgets** (2026-12-20; `docs/migration/m4/`): functional and technical completion approved (`880806c`, M4.1 `6503a6a`; `docs/migration/m4.1/`); final integrated visual acceptance after M6. **M5 ECharts analytics**: functional and technical completion approved (`9a229b2`; `docs/migration/m5/`). M6 split into M6.1–M6.4. **M6.1 Three.js engine foundation and asset pipeline approved** (2026-12-22, `31d31b6`; `docs/migration/m6.1/`). **M6.2 cinematic Infrastructure scene (Design 02): technical completion approved** (2026-12-22, `809140d`; `docs/migration/m6.2/`; final visual acceptance in M6.4). **M6.3 holographic Live Network and cybersecurity visualization (Design 03): functional and technical completion approved** (2026-12-22, `f3b141a`; `docs/migration/m6.3/`; final visual approval pending). **M6.4A cinematic scene composition and visual refinement delivered, awaiting the owner's visual approval** (2026-12-22; `docs/migration/m6.4a/`); M6.4B, M6.4C and M7 not started. |
| Root dependencies | Installed on 2026-12-19 (588 packages, `node_modules/` ≈ 403 MB) from exact pins; `package-lock.json` committed; `legacy-peer-deps=true` in `.npmrc` as a temporary npm 10.9.4 workaround (`docs/DECISIONS.md` D-M1-02). Production audit: 0 vulnerabilities; 16 accepted dev-tooling findings (D-M1-03). |
| Location | Relocated to `~/Developer/Operation` on 2026-12-19; original left intact at `~/Desktop/Operation`. See `docs/migration/relocation/`. |

## Approved visual references (actual files)

| Reference | File in this project | SHA-256 (prefix) | Role (as stated in the requests) |
|---|---|---|---|
| Original approved dashboard design ("Reference A") | `legacy/references/approved-dashboard.webp` (source upload) and `legacy/references/approved-dashboard.png` (PNG of a phone screenshot of the same design) | `3e0494e7…` (webp) / `6d584801…` (png) | "The approved visual reference and the single source of truth for the initial UI implementation." Re-attached unchanged on 2026-12-19 for Phase 01 final composition (identical checksum). |
| Approved Blender Data Center render ("Reference B") | `blender/renders/data_center_v01.png`; library version `blender/library/renders/data_center_v01.png` | `80c8e436…` / `582d04d8…` | "The attached Blender render is the approved visual quality reference" (Data Center integration, 2026-12-18). |
| Asset-library concept sheet (user upload, 2026-12-18 23:31) | `docs/design-references/asset-library-concept-reference_2026-12-18.jpg` | `0b0df892…` | Attached to the Blender asset-library request. 3×3 concept grid: Firewall, Databases, Data Center ("تم الدمج مبدئياً" — initially integrated), Branches, IDS/IPS & VPN, Corporate Network, User Services, Applications, Internet. |
| Live Network Topology mesh reference (user upload, 2026-12-19 13:37) | `docs/design-references/live-topology-mesh-reference_2026-12-19.jpg` | `d7535354…` | "Redesign its visual presentation to resemble a premium three-dimensional interconnected network mesh, using the attached visual reference" (Phase 02). |
| Blender asset library outputs | `blender/library/renders/*_v01.png` (11), `blender/library/showcase/contact_sheet_v01.png`, `blender/library/showcase/composition_v01.png` | — | Phase 01 final-composition brief: "The new Blender-generated infrastructure assets represent a significant improvement and must be preserved." |
| Latest implemented dashboard (evidence, not a design reference) | `legacy/validation/screenshots/phase03/`, `docs/migration/m0/legacy-regression-postmove/retry/validation/screenshots/phase03/` | — | Phase 03 regression captures (1440×900 and 1920×1080, AR/EN, both modes, incidents, panels). |

The original uploads also remain in Cursor's per-workspace store
`~/.cursor/projects/Users-ameerataqi-Desktop-Operation/assets/` (not part of this project).

The references above shaped the legacy prototype. Under the approved vision, `legacy/` remains the
**functional** reference; the final visual design is set by Design 02 / Design 03 and approved in
M3.5.

### "Design 02" and "Design 03"

Supplied by the owner on 2026-12-20 and declared the **official visual references**:

| Reference | File | SHA-256 | Role |
|---|---|---|---|
| Design 02 — main dashboard | `docs/design-references/design-02.png` | `4d9efa0f704f8f8c1e6433c598589afb036dee541f3c26caa51864bde5f144ed` | Overall composition, identity, realistic interactive 3D infrastructure, lighting/materials, platforms, health indicators, alerts and incident details, charts/KPIs, navigation and visualization controls |
| Design 03 — network and cybersecurity | `docs/design-references/design-03.png` | `b8aa251603a3cf51c9e077e909a935c516072a0d2c82923082343f3a162ec9b9` | Holographic network visualization, 3D globe, nodes and connections, data-flow particles, threat indicators, incident highlighting, depth and controlled neon |

Both are 1024 × 576 PNGs, pixel-identical to the macOS decoding of the JPEGs the owner uploaded
(checksums of the uploads in `docs/design-system/README.md` §1); committed in `7f88cde`. The
original JPEG uploads are kept alongside as `design-0{2,3}-original.jpg` (`7e6e3c0`). They are
visual references, not application backgrounds; Design 03's placeholder bars are guidance only.
The approved references take precedence over the legacy dashboard appearance. The approved M3.5
specification is in `docs/design-system/`.

## Functionality preserved in `legacy/`

- Top navigation (Dashboard active; Infrastructure, Cybersecurity, Network, Alerts, Reports are
  placeholders — internal pages are out of scope), clock, user, AR/EN switch.
- Left: overall health, system stats (142 systems / 98 network / 24 security in `normal`), health
  distribution donut (counts and percentages derived from one state).
- Centre: two Three.js modes in one container — **Infrastructure View** (orthographic isometric, 11
  Blender GLBs, animated status-coloured links, labels with icon badges, asset rail, focus chip,
  reset view, panel-aware framing) and **Live Network Topology** (perspective, data-driven nodes and
  links only, clusters, pulses, incident paths). Switching modes keeps selection, incident focus and
  surrounding panels.
- Right: active alerts (selectable → incident focus + details panel; severity, lifecycle,
  detection confidence), recent actions.
- Bottom: network traffic (Mbps), attack attempts (24 h vs previous 24 h), critical service
  availability, KPIs with configurable thresholds (`legacy/scripts/kpi-thresholds.js`:
  availability ≥ 99 green / ≥ 95 amber; response time ≤ 150 / ≤ 300 ms; utilization < 70 / < 85 %).
- Asset and incident details panels (independently scrollable; missing / stale / simulated data
  distinguished), contextual help, tooltips, legend.
- "Simulation mode · demo data" badge — simulated data is never presented as live.

### Simulation scenarios (10, `legacy/scripts/simulation-engine.js`)

`normal` (Normal operations), `dbOutage` (Database outage), `serverFailure` (Server failure),
`networkDisconnect` (Network interruption), `highLatency` (High network latency), `appOutage`
(Application outage), `cyberThreat` (Cybersecurity threat detected), `serviceDegradation`
(Service degradation), `threatBlocked` (Threat blocked by firewall), `recovery` (Service recovery).

### Infrastructure assets (`legacy/scripts/mock-data.js`)

Areas: `dc-core` (with `rack-1..3`), `internet`, `firewall`, `ids-ips`, `vpn`, `core-systems`,
`databases`, `applications`, `user-services`, `corporate-network`, `branches`; network groups
edge, security, datacenter, apps, campus, wan.

## Unrecoverable context

The following was referenced by the owner but is **not present** in this project, its Git history,
or any locally available Cursor conversation. M0 was executed in a separate session whose
transcript is not available on this machine.

1. The original written Angular migration plan text and the owner's requested "changes" to it.
   **Superseded** for planning purposes by the approved roadmap of 2026-12-19 (`docs/ROADMAP.md`).
2. ~~The "revised migration roadmap".~~ **Supplied** by the owner on 2026-12-19.
3. ~~The "Design System approval milestone".~~ **Defined** as M3.5 (scope in `docs/ROADMAP.md`).
4. ~~"Design 02" and "Design 03" image files.~~ **Supplied** on 2026-12-20 (`7f88cde`; see
   [above](#design-02-and-design-03)).
5. Any explicit visual approval of the Phase 03 dashboard — still not recorded.
