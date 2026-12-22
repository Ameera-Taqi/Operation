# M6.3 — Holographic Live Network and Cybersecurity Visualization (Design 03)

Status: **delivered 2026-12-22, awaiting the owner's visual approval.** M6.4 (cinematic
refinement, integrated visual acceptance) is not started.

Authorization (2026-12-22): M6.2 technical completion approved at `809140d` (final visual
acceptance of the Infrastructure scene in M6.4); M6.3 only — a genuine interactive Three.js globe
with Design 03 as the primary reference, the infrastructure platform beneath it, cybersecurity
incident visualization, interaction, performance budgets, screenshots and validation. No
geography, attackers or IP addresses invented; no asset, Blender or legacy file changed; no new
dependency.

## 1. What was built

Everything is driven by the existing provider → `MonitoringStore` / `UIStore` → pure scene input
→ engine path. The 142 devices, 11 areas, their groups and every link come from the existing
models; node positions are deterministic and identical in all ten scenarios.

| Element | Implementation (`src/app/visualization/engine/`) | Data source |
|---|---|---|
| Holographic globe | `webgl/globe.ts`: fresnel shell (clamped exponent), back-side atmosphere, graticule, Fibonacci point lattice (5000 / 3500 / 2000 by tier), two tilted orbit rings, scanner floor; no continents or geography; no auto-rotation | — (decorative, below the bloom threshold) |
| Network nodes | `webgl/network-nodes.ts`: instanced hub and device nodes on the globe surface, status rings, beacons for critical hubs, incident marks (threat rings, detection pings) | 11 areas as hubs, 142 devices, status from the monitoring state |
| Node placement | `network-layout.ts` (pure, unit-tested): group sectors over longitude ±66° in screen space, hubs at latitude ±26°, devices by the legacy topology radial tree | Group order, device–hub membership |
| Links | Area links as lifted great-circle arcs, device links as short surface arcs (`LineSegments2`, status colours and dashes) | Defined area connections and device links only |
| Data-flow pulses | Shader `Points` along the link curves (one draw) | Legacy counts per link state; none on unavailable links |
| Infrastructure platform | All 11 library GLBs (cloned, files unchanged) at a uniform scale on a front arc with plinths, status rings and beacons; Data Center centred; animated tether from the hovered/selected model to its hub | Area status |
| Cybersecurity incidents | Suspected: dashed amber threat ring and "Suspected" tag; confirmed: segmented ring, red when critical; asset failure: plain severity ring, no security tags; contained / resolved: no pulse, lifecycle tag; detection points; path overlay from the alert's own path; unrelated items dimmed, never hidden | `MonitoringStore.focus` (alert assets, confidence, status, `pathConnIds`, source) |
| Interaction | Orbit (±60°), zoom, reset, hover, selection with connected-device emphasis, incident focus and exit, fullscreen, layers (links, particles, labels, platform), asset rail, state preserved across mode switches | `UIStore` (selection, hover, layers, mode) |
| Labels | Compact hub pills, group captions on the globe, temporary device pills (hovered, selected, affected, detecting), platform captions only when relevant, status tags; Arabic/English with direction | Localized names |

Scene switching reuses the single M6.1 `SceneEngine`, renderer, composer and quality governor; the
engine swaps the mode controller (`InfrastructureSceneController` ↔ `NetworkSceneController`) and
the camera preset (`design02` ↔ `network`), and the disposal registries return GPU memory to the
baseline (VA-3D4).

Technical decisions: D-M6.3-01 … D-M6.3-10 in `docs/DECISIONS.md` (orthographic network camera,
deterministic placement, detection points, incident encoding, platform, asset rail in both modes,
selection emphasis, quality tiers, decorative globe below bloom, one new translation key).

### Incident encoding — what the scene can and cannot claim

- Detection points are drawn only from the alert's own `source.firewall` / `source.ids`. Nothing
  outside the alert's `assetIds`, `pathConnIds` and source is marked.
- The path overlay shows only links reported by the alert; the alert text "Traffic observed by
  the source on these links — not a confirmed attack route" is kept in the panel.
- A contained incident (`threatBlocked`) shows "Confirmed" + "Contained" tags from the alert's own
  confidence and status, stops pulsing and scrolling, and shows no defensive animation.
- No external origin is drawn: "Internet" is the existing Internet area hub.

## 2. Screenshots (`screenshots/<size>/`, development server on :4201, Chrome with GPU)

Sizes 1440 × 900, 1920 × 1080 and 2560 × 1440; English unless stated.

| File | Content |
|---|---|
| `01-normal-topology.png` | Normal scenario, 3D stage |
| `02-cyber-threat-scenario.png` | Cybersecurity threat scenario, full dashboard |
| `03-selected-security-incident.png` | Cyber threat alert focused (suspected tags, detection point, path) |
| `04-database-outage.png` | Database outage alert focused (asset failure encoding, failed path) |
| `05-selected-network-device.png` | Edge router selected (ER-01 / ER-02) with the details panel |
| `06-fullscreen-globe.png` | Stage fullscreen |
| `07-arabic-dashboard.png` | Arabic, RTL |
| `08-english-dashboard.png` | English |
| `09-globe-close-up.png` | Cyber threat scenario, zoomed in (3D stage) |
| `11-contained-threat.png` | Extra: Threat blocked by firewall focused (Confirmed + Contained) |

Item 10, the side-by-side comparison with Design 03, is in `comparison/` (§3). All captures
recorded no console or page errors. The 2560 × 1440 fullscreen capture rendered at the *Low* tier
(§4); everything else at *Balanced*.

## 3. Design 03 comparison (`comparison/`)

Per size: `01-dashboard-en`, `02-dashboard-ar`, `03-stage-normal` (stage crop of the reference),
`04-incident`, `05-fullscreen`.

| Aspect | Design 03 | M6.3 | Assessment |
|---|---|---|---|
| Globe | Dominant wireframe globe with dotted continents | Dominant holographic globe: shell, atmosphere, graticule, point lattice, orbit rings | Continents omitted (no geography may be invented); globe fills less of the stage than in Design 03 |
| Nodes on the globe | About 15 status icons | 11 hubs and 142 devices with status rings; devices cluster by group | More information density, smaller marks |
| Connections | Glowing arcs between nodes | Area arcs and device links from the defined topology, status colours, pulses | Matches in character; only real links drawn |
| Platform | Large models on a circular platform in front of the globe | All 11 library models on a front arc with plinths and status rings | Models smaller than in Design 03 so the globe stays dominant |
| Incident marks | Red and amber icons | Threat rings, tags, detection points, path overlay | Richer, data-driven |
| Background and side panels | Illustrated, decorative | Existing dashboard (not redesigned) | Out of scope |

## 4. Performance

### Stage in the dashboard (`logs/10-performance.json`, production build, headless Chrome, DPR 1)

| Measure | 1440 × 900 | 1920 × 1080 | 2560 × 1440 | Budget |
|---|---|---|---|---|
| Infrastructure → Live Network switch to first network frame (3 runs) | 598–627 ms | 596–602 ms | 596–597 ms | — |
| Frame interval, steady 5 s (mean / p95 / max) | 16.67 / 16.8 / 16.8 ms | 16.67 / 16.7 / 16.8 ms | 16.67 / 16.7 / 16.8 ms | 60 FPS at 1920; ≥ 30 FPS at 2560 |
| FPS steady / during cyber incident focus | 60 / 59.4 | 60 / 59.8 | 60 / 60 | |
| Draw calls steady / incident focus | 183 / 195 | 183 / 195 | 183 / 195 | ≤ 250 |
| Triangles steady / incident focus | 317,960 / 320,636 | same | same | ≤ 350 k |
| Shadow-map draws (only on rebuild / rescale) | 146 | 146 | 146 | not per frame |
| Geometries / textures / programs / particles | 174 / 20 / 59 / 133 | | | |

Quality tier *Balanced* in every run. Load average 13.2 → 9.9 during the run.

### Fullscreen stage (`logs/11-performance-fullscreen.json`, production build)

| Browser | 1920 × 1080 (canvas 1918 × 1078) | 2560 × 1440 (canvas 2558 × 1438) |
|---|---|---|
| Headless Chrome | 60 FPS, p95 16.7 ms, *Balanced* | 49.6 FPS, p95 33.4 ms, *Low* |
| Chrome with GPU (ANGLE Metal) | 60 FPS, p95 16.8 ms, *Balanced* | 50.4 FPS, p95 33.4 ms, *Low* |

The 2560 × 1440 fullscreen canvas (3.7 M pixels) meets the ≥ 30 FPS budget, but the quality
governor steps down to *Low*. At *Low* the lattice falls to 2000 points and device-link pulses
are omitted (particles 133 → 30); every node, link, link state colour, label, status ring,
incident mark and the incident path remain (D-M6.3-08). Measured at DPR 1 under load average
9.5–10; a Retina display (DPR 2, capped by the tier) was not measured.

Other scene stats from the screenshot runs: database outage focus 205 draw calls / 320 k
triangles (maximum observed); globe close-up 36–42 draw calls (frustum culling).

M6.2 → M6.3 (Infrastructure → Live Network view): draw calls 167 → 183, triangles 241 k → 318 k,
particles 21 → 133, programs 40 → 59.

Resource management: the VA-3D4 E2E test (20 mode switches + 10 scenario changes) and the new
network resource test return geometries and textures to the baseline with one canvas.

## 5. Validation (`logs/`)

| Check | Result |
|---|---|
| `tsc --noEmit` (app, spec, e2e), `tokens:check`, `assets:check` | Pass (`01`) |
| Unit tests, TZ Asia/Kuwait and UTC | 20 files, **751/751** each (`02`, `03`): +12 in `network-layout.spec.ts` (globe points and normals, sector widths, deterministic placement across scenarios, platform arc, arcs, particle plan) |
| Legacy parity goldens | **442/442** (`08`); golden files unchanged |
| Development / production build | Pass (`04`, `05`); no warnings, budgets unchanged |
| E2E, development server (port 4201, 2 workers) | **45/45** (`06`) |
| E2E, production build (2 workers) | **45/45** (`07`) |
| Integrity (`09`) | M0 manifest 538/540 (the two documented relocation differences), GLB 28/28, `.blend` 13/13, `.blend1` 1/1; `legacy/`, `blender/`, golden snapshots, M6.2 evidence and `public/assets/models` unchanged; library GLBs 11/11 verified; reference image checksums unchanged |
| `npm audit` (`12`) | 16 dev-tooling findings (accepted, D-M1-03, unchanged); `--omit=dev`: 0 |
| Disk | 11–12 GiB free throughout (8 GiB threshold) |

New E2E suite `e2e/network.e2e.ts` (11 tests): draw-call/triangle budget and a single canvas;
labels inside the stage; device hover and selection (selection persists after closing the panel);
cyber threat suspected tags and detection point; contained threat tags (Confirmed, Contained);
database failure without security tags; layers (platform off reduces draws); state preserved
across Infrastructure ↔ Live Network switches; Arabic; resources after repeated switches;
reduced motion. Updated: `scene.e2e.ts` (camera tools enabled in topology; VA-3D4 loop waits for
the hub labels), `m3-integration.e2e.ts` and `dashboard-page.spec.ts` (asset rail in topology).

Component styles: the network label variants live in `components/scene-network-labels.scss`, a
second stylesheet of `SceneViewportComponent`; in one file they exceeded the 4 kB
`anyComponentStyle` warning budget (5.99 kB). `scene-viewport.scss` is unchanged from M6.2.

## 6. Bundle size (production build, budgets unchanged)

| | M6.2 (`809140d`) | M6.3 | Change |
|---|---|---|---|
| Initial total (raw / transfer) | 468.05 kB / 112.32 kB | 471.58 kB / 113.41 kB | +3.53 kB / +1.09 kB (network scene input, detection points) |
| Lazy `scene-engine` | 687.03 kB / 147.57 kB | 733.54 kB / 159.05 kB | +46.51 kB / +11.48 kB (globe, network nodes, network controller, layout) |
| Lazy `echarts-runtime` | 560.17 kB / 163.41 kB | unchanged | |

## 7. Known limitations and deviations

- Design 03's dotted continents and world-map elements are not reproduced: no geographic
  locations exist in the data (instruction). The globe is a neutral lattice.
- The globe fills less of the stage than in Design 03, because the platform beneath it and the
  dashboard panels share the stage (`comparison/*-03-stage-normal.png`).
- Orthographic instead of NETWORK §10's perspective camera (D-M6.3-01).
- Hub labels use a simple declutter; neighbouring hub labels (e.g. Internet / Firewall, IDS/IPS /
  Databases at 1440 × 900) sit close together.
- At 1440 × 900 with an incident focused, the focus banner overlaps the top of the asset rail and
  the details panel covers the right half of the globe (the camera keeps the affected nodes to
  its left).
- Device labels appear only for hovered, selected, affected and detecting devices; the other 142
  devices are identified by hover or selection.
- At 2560 × 1440 fullscreen the governor selects *Low* (§4); decorative density only.
- `viz.pending` is no longer displayed; kept until its removal is approved (D-M6.3-10).

## 8. M6.2 visual issues carried to M6.4

Recorded at the owner's request (M6.2 final visual acceptance deferred to M6.4):

- Illustration fidelity limited by the assets: L1 no textures/UVs, L2 dark similar base colours,
  L3 merged LEDs (M6.2 README §7); asset changes need separate approval.
- Internet label in front of the Data Center racks; Corporate Network label beside Branches.
- Crowded labels on the 390 × 844 stage.
- Hover tooltip (THREEJS §14), quality override in the layers menu (VA-3D16) and keyboard camera
  shortcuts not implemented.
- Floor sub-grid around plinths and the optional grid shimmer not implemented.

## Outstanding

- **Owner visual approval of M6.3.** Do not begin M6.4 before it.
