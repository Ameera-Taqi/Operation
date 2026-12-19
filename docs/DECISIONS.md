# Decisions and constraints

Recorded decisions, in chronological order, with their source. Quotes are from the owner's
requests. Decisions whose text is unavailable are listed at the end, not reconstructed.

## Standing constraints (apply to all future work unless the owner lifts them)

- "Do not regenerate Blender assets." / "Do not modify Blender or GLB assets."
- "Do not replace the existing application." / "Do not redesign the entire dashboard."
- "Do not replace interactive 3D scenes with static images."
- "Do not introduce real backend integrations."
- "Do not implement automatic incident remediation."
- "Do not present simulated monitoring data as live production data."
- "Do not remove existing working features."
- "Do not proceed to the internal pages until the dashboard receives explicit approval."
- Read-only platform: never modify databases, restart servers, change firewall/network config.
- "Never generate decorative or fictional network connections." Incident paths only when supported
  by scenario data; do not imply a suspected threat is confirmed.
- Status semantics: green healthy, cyan normal traffic, amber degraded/suspected, red critical or
  confirmed, gray unavailable/disconnected; never colour alone (labels + icons); asset health is
  distinct from incident severity and detection confidence.
- Single active language (AR RTL Cairo / EN LTR Inter); keep acronyms (VPN, IDS/IPS, ERP, IP);
  panel physical positions do not mirror.
- Validate with Playwright screenshots and inspect them; never claim visual fidelity without it.
- Relocation-time restrictions (2026-12-19): do not delete the original Desktop project, do not
  install dependencies, do not resume M1, do not begin M2, do not push to a remote.

## Decision log

| Date | Decision | Source |
|---|---|---|
| 2026-12-17 | Standalone HTML/CSS/JS + Three.js prototype, simulated data only, prescribed module structure (`index.html`, `styles/tokens.css…`, `scripts/app.js…`, `references/approved-dashboard.png`, `README.md`, `DESIGN-SPEC.md`). Approved dashboard image is the single source of truth. | Phase 01 brief |
| 2026-12-17 | Two visualization modes in one container (Infrastructure View default; Live Network Topology), shared data; switching changes only the centre. | Phase 01 brief |
| 2026-12-18 | Typography Cairo/Inter with target sizes; layout proportions ≈ 8–9 % nav / 64 % main / 25 % bottom, 19/62/19 columns; initial tokens `#030D19`, `#071B2D`, `#0B2238`, `#123B59`, `#27C5FF`, `#087FD8`, `#F1F6FC`, `#A3B8CC`, `#35DB65`, `#FFAD32`, `#FF414D`. | Phase 01 correction |
| 2026-12-18 | Blender Data Center GLB replaces only the procedural Data Center; procedural fallback retained, location never empty; original PBR materials preserved; ACES tone mapping, selective bloom. | Data Center integration / diagnosis / rendering requests |
| 2026-12-18 | Blender asset library: 10 assets + Data Center (11 GLBs), shared material library, contact sheet and composition; palette `#071525`, `#173B59`, `#27C5FF`, `#087FD8`; no baked text, no preview floors/lights in GLBs. | Asset library request |
| 2026-12-19 | Single-language interface application-wide. | Global UI refinement |
| 2026-12-19 | Final composition: DC focal point; internet/security top, core/databases left, corporate/branches right, apps/user services bottom; orthographic isometric camera; bottom card order Network Traffic, Attack Attempts, Critical Service Availability, KPIs. | Phase 01 final composition |
| 2026-12-19 | Phase 02: selectable alerts with incident focus, incident and asset details panels, topology mesh redesign (attached reference), single monitoring state, 8+ scenarios, simulation labelling, modular data provider. | Phase 02 brief |
| 2026-12-19 | Phase 03: panel-aware framing, configurable KPI thresholds (availability 99/95, response 150/300 ms, utilization 70/85 — "demonstration thresholds, not production SLA requirements"), "Critical Services Availability" rename, 4 visible alerts, Dashboard nav active only. "Do not introduce new frameworks or unnecessary dependencies." | Phase 03 brief |
| 2026-12-19 | UI pass with Flaticon UIcons (vendored 3.3.1, attribution kept) and asset rail; "keep the whole logic of the system as same". | UI request |
| 2026-12-19 | Angular migration questionnaire: Angular 21.2 with current Node (22 later); `prototype/` → `legacy/`, `blender/` → root with checksum checks; Git baseline with tag, archive, manifest; in-house ECharts directive over tree-shaken `echarts/core`. Plan approval answer: "Not yet: I have changes to the plan". | Questionnaire (see `ARCHITECTURE.md` for verbatim labels) |
| 2026-12-19 | M0 safety baseline approved; M1 paused. | Owner message, 21:40 |
| 2026-12-19 | Relocate project to `~/Developer/Operation` with verification; relative path fixes applied in the copy only (two docs, two symlinks); original preserved. | Owner approval, 22:14 |

## Decisions not available

- Contents of the migration plan, the owner's requested changes to it, and the revised roadmap.
- The Design System approval milestone definition.
- What "Design 02" and "Design 03" refer to.
- Any Angular architecture decision beyond the questionnaire (state management, feature layout,
  i18n library choice — the scaffold pins `@ngx-translate` but no recorded decision selects it).
