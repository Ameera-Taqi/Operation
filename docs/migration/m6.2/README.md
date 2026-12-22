# M6.2 — Cinematic Infrastructure Scene (Design 02)

Status: **delivered 2026-12-22, awaiting the owner's visual approval.** M6.3 (Design 03 network
scene) and the holographic globe are not started.

Authorization (2026-12-22): M6.1 approved at `31d31b6`; M6.2 only — Design 02 as the primary
visual reference; cinematic camera and framing, larger models, realistic materials and lighting,
premium platforms, soft shadows, subtle grid, balanced composition, animated connections and
data-flow particles, status indicators, readable labels without overlap, restrained bloom, smooth
camera/selection transitions; all monitoring functionality, the Angular architecture,
localization and protected assets preserved; Blender/GLB files untouched.

## 1. What was built

All visuals are driven by the existing monitoring state (`MonitoringStore` → pure scene input →
engine). No connection, status, location or metric is invented.

| Element | Implementation (`src/app/visualization/engine/`) | Data source |
|---|---|---|
| Premium platforms | `webgl/plinths.ts`: instanced lathe discs with bevel (Data Center two-tier, 1.25×), brushed face texture, cyan identity rim (HDR, blooms faintly), contact shadow and soft glow pool | Area footprint from the GLB bounds |
| Status indicators | Floor status ring per area (healthy green, warning amber, critical red with 1.6 s pulse, unavailable grey dashed); critical beacon column from the model top; label badge (✓ / ! / ×) | Area status |
| Connections | `webgl/links.ts`: batched `LineSegments2` (core, emphasis, halo, dashed unavailable) between plinth rims, lifted Bézier (legacy `0.3 + d × 0.05`) | Defined connections and link state only |
| Data-flow particles | `webgl/particles.ts`: one `Points` draw with a shader that reads the link curves from a float `DataTexture`; no per-frame CPU work | Legacy counts (3 critical, 2 edge/data, 1 otherwise, none when unavailable) and speeds with ±10 % deterministic jitter |
| Incident path | Dashed overlay along the reported `connIds` (failed red, degraded/observed amber), dash offset scrolls | `MonitoringStore.focus` |
| Hover / selection | Rim brightening, label accent and lift; selection sweep ring; model scale 1.03 | `UIStore.hoveredId`, selected entity (device → parent area) |
| Incident focus | Unrelated areas dimmed to 25 % (cached dim materials), unrelated links 15 %, their particles hidden; camera frames the focused areas (72 % fill, zoom 1–1.25, 850 ms); exit restores the previous view (650 ms) | `focus.areaIds` |
| Panel-aware camera | The details panel no longer shrinks the frame (legacy behaviour): the camera pans only as far as needed to keep the selection clear of the panel and returns when it closes | Measured `data-scene-inset="panel"` |
| Labels | Dark glass pill with status badge, critical glow, leader line when displaced, compact mode at zoom < 0.95, smaller pills on stages < 560 px (container query) | Localized names, active direction |
| Composition | Adaptive spread (legacy `_bestSpread`) fitted to the usable stage aspect; camera `design02` elevation 42°; models 1.3 × display scale | — |
| Floor and light | Grid alpha 0.03 / 0.085 with radial fade 9–22; key 2.6, fill 0.55, rim 1.1, hemisphere 0.6, spot 1.6; per-material environment intensity | — |

Pure, unit-tested modules: `config/scene-style.ts` (all visual constants), `layout.ts` (spread,
curves, rim points, particle plan), `scene-input.ts` (selected/hovered drawn area).
`webgl/infrastructure-scene.ts` extends the M6.1 foundation controller and owns the new layers;
every status- or focus-dependent GPU resource is rebuilt in its own disposal registry.

## 2. Design 02 comparison (`comparison/`)

Side-by-side composites: `01-dashboard-en.png`, `02-dashboard-ar.png` (full dashboard),
`03-stage-en.png` (3D stage crop) and `04-stage-incident.png` (Database outage).

| Aspect | Design 02 | M6.2 | Assessment |
|---|---|---|---|
| Composition | Symmetric ring, Data Center on a raised centre platform, 9 areas | Same ring from the domain positions (11 areas incl. IDS/IPS, VPN, Corporate Network, Branches, Core Systems), raised two-tier centre | Matches; more areas make the ring wider and models slightly smaller |
| Camera | Isometric, about 35–40° | Orthographic, 42°, Internet at the top | Close; 42° keeps the rear labels clear of the Data Center |
| Platforms | Round, glowing cyan rims, thick sides | Round bevelled discs, cyan rim, status ring on the floor | Matches; status ring keeps green = healthy (DS standing colour rule) |
| Links and pulses | Green dotted links with many pulses | Status-coloured links (green healthy, cyan traffic), pulses at legacy counts | Fewer pulses by design (legacy rules; no load metric exists) |
| Status markers | Check / warning badges beside models | Badge inside each label, beacon on critical areas | Equivalent information |
| Background | City skyline silhouettes | Radial gradient, fog, subtle grid | Skyline intentionally omitted (DS-09 condition: no decorative elements) |
| Model detail | Painted, glossy illustration | Authored GLBs (no textures, dark base colours) | Limited by the assets (§6) |
| Labels | Pill under each platform | Pill under each platform with badge | Matches |

## 3. Screenshots and close-ups

- `screenshots/` (`logs/09-screenshots.log`): the M6.1 matrix — 1920 × 1080, 1440 × 900,
  2560 × 1440, 1280 × 720 (normal / focus / asset / topology), 1024 × 768 and 390 × 844 (normal),
  Arabic and English, production build. Page overflow values identical to M6.1 (none on desktop).
  In the full-page 390 × 844 capture the stage lies below the first screen, so the engine is
  paused off-screen (VA-3D10) and the stage appears empty — same as M6.1; see the close-up below.
- `closeups/` (3D stage, development build):
  `01-normal-en`, `02-normal-ar`, `03-zoom-en` (model detail), `04-selection-en` (1440 × 900 with
  the details panel), `05-incident-focus-en`, `06-incident-focus-ar`,
  `07-db-outage-overview-en` (unavailable / critical / warning statuses),
  `08-wide-2560-en`, `09-mobile-390-en`.

## 4. Performance (`logs/10-performance.json`, production build, headless Chrome, DPR 1)

| Measure | 1440 × 900 | 1920 × 1080 | 2560 × 1440 | Budget |
|---|---|---|---|---|
| First 3D frame after first paint (3 fresh loads) | 222–228 ms | 217–297 ms | 240–265 ms | ≤ 2.5 s (VA-3D5) |
| Frame interval over 5 s (mean / p95 / max) | 16.67 / 16.8 / 16.8 ms | 16.67 / 16.8 / 16.8 ms | 16.67 / 16.7 / 16.8 ms | display-limited 60 Hz, no dropped frames |
| Scene draw calls / triangles | 167 / 241,144 | 167 / 241,144 | 167 / 241,144 | ≤ 250 / ≤ 350 k (VA-3D3) |
| Shadow-map draws (only on rebuild / rescale) | 146 | 146 | 146 | not per frame |
| Geometries / textures / programs / particles | 158 / 20 / 40 / 21 | | | |

M6.1 → M6.2: draw calls 148 → 167, triangles 190 k → 241 k, textures 16 → 20. Quality tier stayed
*Balanced*; the 390 × 844 run selects *Low* (no shadow map). The machine was under heavy iCloud
sync load during measurement (load average 37 → 13, `logs/10-performance-load.txt`); frame
intervals were still display-limited.

Resource management: the VA-3D4 E2E test (20 mode switches + 10 scenario changes, ending in the
normal scenario) returns `renderer.info.memory` geometries and textures to the baseline with one
canvas and 11 labels. Status changes rebuild only the status rings, links and particles, each in
its own disposal registry; dim materials are cached per source material and released on unmount.

## 5. Validation (`logs/`)

| Check | Result |
|---|---|
| `tsc --noEmit` (app, spec, e2e), `tokens:check`, `assets:check` | Pass (`01`) |
| Unit tests, TZ Asia/Kuwait and UTC | 19 files, **739/739** each (`02`, `03`): +19 (scene style, spread, curves, rim points, particle plan, area resolution, selected/hovered areas, environment intensities) |
| Legacy parity goldens | **442/442** (`08`); golden files unchanged |
| Development / production build | Pass (`04`, `05`); no warnings, budgets unchanged |
| E2E, development server (port 4201) | **34/34** (`06`) |
| E2E, production build | **34/34** (`07`) |
| Scene E2E stability | **36/36** with `--repeat-each=3` (`06b`) |
| Integrity | `integrity.log` — M0 manifest 538/540 (the two documented relocation differences), GLB 28/28, `.blend` 13/13, `.blend1` 1/1; `legacy/`, `blender/`, golden snapshots and M6.1 evidence unchanged; library GLBs 11/11 verified |
| `npm audit` | 16 dev-tooling findings (accepted, D-M1-03); `--omit=dev`: 0 (`11-npm-audit.log`) |
| Disk | 10–11 GiB free throughout (8 GiB threshold); M6.2 evidence ≈ 32 MB |

New scene E2E tests (`e2e/scene.e2e.ts`, now 12): traffic pulses and statuses from the monitoring
state (Database outage: databases unavailable, applications critical, particle count changes);
labels apart at 1920 × 1080 and 1440 × 900; hover, selection, incident focus and exit; on-demand
rendering with reduced motion.

E2E runs use `--workers=2`: with the default worker count, heavy iCloud sync on the machine
(load average 40–80) caused timeouts and a timing race in the unchanged VA-3D10 test; with two
workers both suites pass in about 30 s.

## 6. Bundle size (production build, budgets unchanged)

| | M6.1 (`31d31b6`) | M6.2 | Change |
|---|---|---|---|
| Initial total (raw / transfer) | 465.17 kB / 111.71 kB | 468.05 kB / 112.32 kB | +2.88 kB / +0.61 kB (scene-input emphasis, panel inset) |
| Lazy `scene-engine` | 634.77 kB / 134.58 kB | 687.03 kB / 147.57 kB | +52.26 kB / +12.99 kB (plinths, links, particles, textures, scene controller, `LineSegments2`) |
| Lazy `echarts-runtime` | 560.17 kB / 163.41 kB | unchanged | |
| Development initial | 1.92 MB | 1.93 MB | |

## 7. Asset reassessment (DS-18) — no asset files changed

Captured in `closeups/03-zoom-en.png` and the comparison composites. The limitations of
`THREEJS-VISUAL-ARCHITECTURE.md` §17 are confirmed in the final scene:

- **L1 no textures/UVs:** close-ups read as clean, flat surfaces; Design 02's panel detail and
  gloss cannot be reached at close zoom.
- **L2 dark, similar base colours:** compensated at runtime (environment intensity per material,
  stronger key/rim light); the models still separate mainly by silhouette and LEDs.
- **L3 merged LEDs:** model LEDs cannot show status; status is shown by rings, beacons, badges
  and links instead.
- **L5 square bases:** covered by the runtime round plinths (no visible square edge at the
  default zoom).

Asset changes that would close the remaining gap (§18 P1 trim-sheet textures and UVs, P2 separate
status LED meshes, P3 a library server rack) each need a Blender re-export. **None was made;
each needs your separate approval** and is not required for M6.2 functionality.

## 8. Known limitations and deviations

- Design 02's illustration fidelity (painted detail, skyline) is not reproduced: the skyline is
  excluded by DS-09; detail is limited by the assets (§7).
- Label overlap is checked between labels (E2E at 1920 and 1440). A label may cover part of a
  neighbouring model (Internet label in front of the Data Center racks, Corporate Network label
  beside Branches), as in Design 02. At 390 × 844 the 11 labels still crowd the small stage;
  label level-of-detail for dense layouts is planned with the network view (M6.3).
- Hover tooltip (`SceneTooltipComponent`, THREEJS §14), the floor sub-grid around plinths, the
  optional grid shimmer, the quality override control in the layers menu (VA-3D16) and keyboard
  camera shortcuts are not part of this milestone; proposed for M6.4.
- Spec deviations are recorded as D-M6.2-01 … D-M6.2-08 in `docs/DECISIONS.md`.

## Outstanding

- **Owner visual approval of M6.2.** Do not begin M6.3 or the globe before it.
