# Operations & Security Monitoring Center — Phase 01

Interactive prototype of a unified Operations and Security Monitoring Center dashboard.

**Scope:** Dashboard UI, dual Three.js visualization modes, simulated scenarios, bilingual AR/EN.  
**Out of scope:** Backend, authentication, real monitoring integrations, internal pages.

## Quick start

```bash
cd prototype
npx --yes serve -l 4173
```

Open [http://localhost:4173](http://localhost:4173).

> ES modules and the Three.js import map require an HTTP server (opening `index.html` via `file://` will not work).

### Visual validation (Playwright)

```bash
cd prototype
npm install
npx playwright install chromium
npm run validate
```

Screenshots are written to `validation/screenshots/`. A comparison summary is written to `validation/VALIDATION-REPORT.md`.

## Structure

```
prototype/
  index.html
  styles/
    tokens.css          # Design tokens from approved reference
    dashboard.css       # Shell layout (nav, panels, viz, bottom)
    components.css      # Cards, charts, alerts, controls
  scripts/
    app.js              # Shell, panels, charts, i18n wiring
    infrastructure-view.js   # Mode A — isometric 3D infrastructure
    network-topology.js      # Mode B — live 3D network graph
    simulation-engine.js     # Dev scenario mutations
    mock-data.js             # Shared simulated assets / metrics
    translations.js          # Arabic / English strings
  assets/
  references/
    approved-dashboard.png   # Approved visual reference (source of truth)
  validation/
    screenshots/
    VALIDATION-REPORT.md
  README.md
  DESIGN-SPEC.md
```

## Features

| Area | Behavior |
|------|----------|
| Layout | Four regions matching the approved reference: top nav, left health panel, right alerts, bottom analytics |
| Mode A | Interactive isometric 3D infrastructure (zoom / rotate / pan / select / dependency highlight) |
| Mode B | Dense live 3D network topology with traffic pulses (same container; panels unchanged) |
| Scenarios | Dev selector: normal, DB outage, server failure, network disconnect, app outage, cyber threat, threat blocked, recovery |
| i18n | Arabic RTL (default) and English LTR |
| Read-only | Asset details include placeholders to specialized admin tools; no remediation actions |

## Interaction notes

- **Visualization:** drag to rotate, scroll to zoom, click an asset for details.
- **Mode switch:** preserves selected asset, active scenario, and all surrounding panels.
- **Alerts:** click an alert to focus the related asset and open the details panel.
- **Confirmed vs suspected:** tags on alerts and incident context in the details panel.

## Acceptance (Phase 01)

- [x] Dashboard composition aligned to approved reference
- [x] Both central visualization modes
- [x] Surrounding panels stable across mode switches
- [x] Simulation scenarios update health, alerts, services, and viz consistently
- [x] Tooltips and details panel
- [x] Arabic RTL and English LTR
- [x] Visual validation screenshots at 1920×1080, 2560×1440, 1440×900
- [ ] Explicit UI approval before Phase 02

## License / data

All metrics, alerts, and topology traffic are **simulated** for prototype purposes only.

Interface icons: [Uicons by Flaticon](https://www.flaticon.com/uicons) (regular-rounded and solid-rounded, v3.3.1), served locally from `vendor/uicons/`. Free use requires crediting Flaticon; the credit also appears in the visualization help tooltip. See `vendor/uicons/LICENSE`.
