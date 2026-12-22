# M6.1 — Three.js engine foundation and asset pipeline: evidence

Date: 2026-12-22. Scope as authorized after the owner approved M5 (`9a229b2`, follow-up
`f5bbdf2`): IMPLEMENTATION-PLAN §M6 items 1 (asset pipeline), 2 (engine services and the
`SceneController` contract, pure `SceneInputMapper`) and 7 (early technical spike). The cinematic
infrastructure scene (plinths, status rings, links, particles, beacons, hover/focus visuals, final
Design 02 framing) is **M6.2**; the network scene is **M6.3**. No new dependencies (installed
`three` 0.170.0 and its addons); no Blender, GLB, legacy or reference files modified.

## 1. Asset pipeline

- The 11 library GLBs are copied byte-for-byte from `blender/library/glb/` to
  `public/assets/models/library/` (`<id>_v01.glb`). `legacy/assets/models/library/` holds the same
  bytes.
- `npm run assets:check` (`tools/assets/check-models.mjs`, read-only) verifies each copy against
  both `blender/library/glb/` and the M0 manifest (`backups/omc-baseline-2026-12-19.files.sha256`)
  and flags unexpected files: **11/11 verified, 6.12 MB** (VA-3D18).
- The architecture documents estimated 4.9 MB for this set; the measured total is **6.12 MB**
  (correction recorded in D-M6.1-02). Files are served as static assets and cached by the browser;
  they are fetched only after the shell renders.

## 2. Architecture

Pure modules (no `three` import; unit-tested in jsdom):

| File | Role |
|---|---|
| `engine/scene-input.ts` | `SceneInputMapper`: `mapSceneInput(state, ui, focus)` → areas (assets without a parent, domain positions and statuses), links (rack endpoints re-pointed to the Data Center, legacy `_linkState`), emphasis (selection, hover, resolved focus), layers, mode; `diffSceneInput` → incremental change set |
| `engine/scene-controller.ts` | `SceneController` contract (`mount`, `update`, `frame`, `pick`, `unmount`), `SceneEngineApi`, `EngineStats` |
| `engine/config/asset-library.ts` | Type → model id, URLs, scales (1.04, Data Center 1.22, × 1.16), material calibration (emissive and `envMapIntensity` by material name; files unchanged) |
| `engine/config/camera-presets.ts` | `IsoCameraPreset`, presets `design02` (default) and `legacy`, depth range, zoom step, damping, tween durations — the only place with camera values (DS-13) |
| `engine/framing.ts` | Orthographic fit of the content box into the usable rectangle (stage minus overlay insets, 6 % margin), centred; projection helper; ease-in-out cubic |
| `engine/quality-governor.ts` | High / Balanced / Low tiers (DPR cap, bloom resolution, shadow map); steps down after p95 > 20 ms for 2 s, up after 10 s < 12 ms, ≤ 1 step per 10 s; session-only override API |
| `engine/motion-policy.ts` | Loop mode: paused (hidden tab, off-screen, no scene), on demand (reduced motion, no tween), continuous |
| `engine/declutter.ts` | Greedy vertical label declutter with leader lines above 12 px |

WebGL services (`engine/webgl/`, reached only through a dynamic import → lazy `scene-engine`
chunk):

| File | Role |
|---|---|
| `renderer-host.ts` | One `WebGLRenderer` and canvas for the stage lifetime; Neutral tone mapping (D-M6.1-03), sRGB, PCF soft shadows rendered on demand; resize; `webglcontextlost` / `restored` |
| `post-fx.ts` | HalfFloat MSAA target → `RenderPass` → `UnrealBloomPass` (threshold 1.0, strength 0.45, radius 0.4; resolution per tier, off at 0) → `OutputPass`; records the scene's own draw calls/triangles |
| `camera-rig.ts` | Orthographic camera, preset framing with insets, `OrbitControls` with preset limits (zoom 0.8–2.6, azimuth ± 35°, elevation 25°–60°, pan within bounds + 15 %), toolbar commands, one tween system cancelled by user input, jump cuts with reduced motion |
| `picking.ts` | Raycasts only invisible proxy boxes, at most once per animation frame while the pointer moves; click vs drag (5 px) |
| `label-layer.ts` | CSS2D labels (`aria-hidden`), language text and direction, status dot, declutter only on camera settle, resize, language change and rebuild |
| `asset-library.ts` | `GLTFLoader` once per file, runtime calibration, `ANCHOR_*` read-out, clones sharing GPU resources, procedural fallback block if a file fails |
| `environment.ts` | Procedural PMREM studio (no HDRI), background gradient, fog, 60 × 60 floor with grid and radial fade in its shader (one draw call), key/fill/rim/hemisphere lights, accent spot over the Data Center, shadow camera fitted to the content |
| `disposal.ts` | Registry of every geometry, material, texture and target a controller creates |
| `infrastructure-foundation.ts` | M6.1 controller: 11 models at their domain positions, proxies, labels, content bounds |
| `scene-engine.ts` | Orchestrator: render loop per motion policy, quality governor, mode switch (mount/unmount), context-loss rebuild, statistics |

Angular integration:

- `components/scene-viewport.ts` inside the stage's LTR scene host. It checks WebGL 2 first; without
  it (and in jsdom unit tests) a notice replaces the 3D view and the chunk is never loaded. Inputs:
  `sceneInput = computed(mapSceneInput(MonitoringStore.state, UIStore, MonitoringStore.focus))`,
  language/direction, reduced motion, overlay insets (elements marked `data-scene-inset`: mode
  switcher, focus chip, rail, tool stack, scenario selector, compact legend, details panel; side
  overlays are assigned to the side they occupy, so RTL works). Outputs: click →
  `UIStore.openEntity(id)`, hover → `UIStore.setHovered(id)`. Statistics are published as
  `data-*` attributes for tests and logs.
- The stage keeps its CSS glow/floor and placeholder only while the 3D view is not drawing:
  Infrastructure shows "Loading the 3D view…" until the first frame; Live Network Topology keeps
  the "later phase" placeholder (M6.3) and the engine pauses.
- Toolbar reset / zoom in / zoom out are enabled while the 3D view draws and stay disabled with the
  "later phase" note otherwise. Mouse/touch orbit, pan and zoom follow the help text.
- New translation keys (supplementary file, regenerated with `npm run i18n:extract`):
  `viz.loading3d`, `viz.webglUnavailable`, `viz.sceneError`, `viz.contextLost`.

## 3. Technical spike (`spike/`, results in `logs/11-spike.json`, `logs/12-declutter-bench.json`)

Standalone page with the 11 library GLBs, the planned lights and floor, 1920 × 1080, DPR 1, Chrome
headless on the Apple M3 GPU (ANGLE Metal). Each frame is followed by a 1-pixel `readPixels` so the
time includes GPU work (absolute values include that synchronisation; comparisons are what matter).

| Variant | Mean | p95 | Draw calls |
|---|---|---|---|
| A — direct render, no post-processing | 4.46 ms | 3.9 ms | 147 |
| B — HDR chain, no bloom | 6.55 ms | 6.2 ms | 148 |
| **C — luminance-selective bloom, half resolution (adopted)** | **10.34 ms** | **11.4 ms** | **161** |
| D — luminance-selective bloom, quarter resolution (Low tier) | 10.66 ms | 10.3 ms | 161 |
| E — legacy layer bloom (material swap + second render) | 15.59 ms | 14.8 ms | 309 |
| C + 24 fat lines (`Line2`, 3 px) | 10.35 ms | 9.9 ms | 185 |
| C + 120 fat lines | 10.45 ms | 10.0 ms | 281 |

- **Bloom:** luminance-selective bloom costs about two thirds of the legacy layer approach and half
  its draw calls. Pixels above the 1.0 threshold: 0.049 % of the frame with emissive materials,
  **0.005 %** with every emissive turned off — non-emissive surfaces practically never bloom, so
  the layer-bloom fallback of THREEJS §8 is not needed (D-M6.1-04). Quarter-resolution bloom saves
  little at this size; the Low tier also drops the shadow map and DPR.
- **Tone mapping** (status token hue after tone mapping, at linear intensity 1, 1.6 and 3):
  ACES filmic shifts the healthy green by 13–24° (worst 23.5°); AgX by up to 18.6°;
  **Neutral stays within 6.0°** for every status and the accent. Per the rule in THREEJS §6
  ("only adopted if it preserves status colour accuracy better, within ± 6°"), **Neutral tone
  mapping is adopted** (D-M6.1-03).
- **Fat lines:** `Line2` GPU cost is negligible, but each line is one draw call (120 lines → +120).
  M6.2 should batch links into one `LineSegments2` per state, or few, to stay well inside 250.
- **Declutter:** 0.005 ms for the 11 infrastructure labels, 0.05 ms for 100, 0.31 ms for 300
  (pure algorithm; the layer adds one layout read per label). With ≥ 40 labels packed into a
  900 × 500 px field, some overlaps remain at the 160 px displacement cap — relevant to the network
  view (M6.3), where label LOD (zoom < 0.95: icon + status only) is planned.

## 4. Performance and budgets (`logs/10-performance.json`, production build)

| Measure | 1440 × 900 | 1920 × 1080 | 2560 × 1440 | Budget |
|---|---|---|---|---|
| First 3D frame after first contentful paint (3 fresh loads) | 191 ms | 186–234 ms | 194–211 ms | ≤ 2.5 s (VA-3D5) |
| Frame interval over 5 s (mean / p95 / max) | 16.67 / 16.7 / 16.8 ms | 16.67 / 16.8 / 16.8 ms | 16.67 / 16.8 / 16.8 ms | p95 ≤ 16.7 ms (display-limited at 60 Hz; no dropped frames) |
| Scene draw calls / triangles | 148 / 190,368 | 148 / 190,368 | 148 / 190,368 | ≤ 250 / ≤ 350 k (VA-3D3) |
| GPU geometries / textures / programs | 149 / 16 / 22 | | | |

Headless Chrome reports `devicePixelRatio` 1, so these runs use DPR 1 (Balanced caps at 1.5 on
Retina displays). The quality tier stayed *Balanced* throughout. GPU cost measured in the spike
(variant C, about 10 ms including synchronisation) leaves headroom for M6.2 content.

Lifecycle (E2E, VA-3D4): after 20 mode switches and 10 scenario changes, `renderer.info.memory`
geometries and textures equal the baseline, one canvas, 11 labels. GLB templates stay cached for
the stage lifetime by design; controller resources are released on every unmount.

## 5. Bundle size (production build, budgets unchanged)

| | M5 (`9a229b2`) | M6.1 | Change |
|---|---|---|---|
| Initial total (raw / transfer) | 453.75 kB / 108.41 kB | 465.17 kB / 111.71 kB | +11.42 kB / +3.30 kB (viewport component, scene-input mapper, configs, toolbar wiring) |
| Lazy `scene-engine` chunk | — | 634.77 kB / 134.58 kB | Three.js core + addons + engine; loaded after first render, only with WebGL |
| Lazy `echarts-runtime` chunk | 560.17 kB / 163.41 kB | 560.17 kB / 163.41 kB | unchanged |
| Development build initial | 1.89 MB | 1.92 MB | |

Budgets (`angular.json`) unchanged: initial 500 kB warning / 1 MB error. No build warnings. The
initial chunks contain no Three.js code.

## 6. Validation (`logs/`)

| Check | Result |
|---|---|
| `tsc --noEmit` (app, spec, e2e), `tokens:check`, `assets:check` | Pass (`01-typecheck-tokens-assets.log`) |
| Unit tests, TZ Asia/Kuwait and UTC | 18 files, **720/720** each (`02`, `03`): 687 + 33 new (mapper across all 10 scenarios, link states, change sets, framing and centring with insets, governor rules, loop policy, declutter, asset calibration) |
| Legacy parity goldens | **442/442** (`08-parity-goldens.log`); golden files unchanged |
| Development build / production build | Pass (`04`, `05`) |
| E2E, development server | **30/30** (`06-e2e-dev.log`) — new `e2e/scene.e2e.ts` (8 tests) |
| E2E, production build | **30/30** (`07-e2e-prod.log`) |
| Integrity | `integrity.log` — M0 manifest 538/540 (two documented relocation differences), GLB 28/28, `.blend` 13/13, `.blend1` 1/1; `legacy/`, `blender/`, golden snapshots and M5 evidence unchanged vs `f5bbdf2`; icons byte-identical; reference checksums, library copies and backup archive OK |

`scene.e2e.ts`: 11 models in one WebGL context within the draw-call/triangle budgets and without
console errors; all labels inside the stage and the Data Center centred at 1920 × 1080 and
1440 × 900; toolbar zoom/reset (and disabled in topology mode); clicking a model opens its details;
lifecycle over 20 mode switches + 10 scenarios (VA-3D4); hidden tab → loop paused, no frames for
2 s (VA-3D10); `WEBGL_lose_context` lose/restore → notice, then the scene renders again
(VA-3D11); Arabic labels with RTL text, labels layer toggle.

The development-server E2E run used port 4201 (`OMC_E2E_PORT`): port 4200 was occupied by an
unrelated local project's development server, which was left untouched.

Screenshots: `screenshots/` (`09-screenshots.log`) — same matrix as M5 plus a *topology* state:
1920 × 1080, 1440 × 900, 2560 × 1440, 1280 × 720 (normal / focus / asset / topology), 1024 × 768
and 390 × 844 (normal), Arabic and English, device scale 1. No page overflow on desktop sizes;
1024 × 768 and 390 × 844 scroll vertically as before (same overflow values as M5). The capture
tool now also waits for the 3D view to be ready (or reported unavailable).

## 7. Acceptance criteria addressed in M6.1

| Criterion | Status |
|---|---|
| VA-3D3 draw calls / triangles (infrastructure) | 148 / 190 k with the 11 models (E2E-checked ≤ 250 / ≤ 350 k); re-checked with M6.2 content |
| VA-3D4 resource lifecycle | Pass (E2E) |
| VA-3D5 time to first 3D frame | ≈ 0.2 s after first paint (≤ 2.5 s) |
| VA-3D10 hidden tab | Pass (E2E); off-screen via `IntersectionObserver` |
| VA-3D11 context loss | Pass (E2E) |
| VA-3D12 single WebGL context | Pass (E2E: one canvas through all mode switches) |
| VA-3D16 adaptive quality | Governor rules unit-tested; tiers applied by the engine. The session-only override control in the layers menu and the forced-tier content comparison follow with M6.2 content |
| VA-3D17 no decorative objects | By construction: floor, lights, models, invisible picking proxies and DOM labels only |
| VA-3D18 assets preserved | Pass (`assets:check`, integrity) |

## Outstanding (handed to M6.2 unless noted)

- Visual look is a foundation, not the Design 02 result: no plinths, status rings, links,
  particles, beacons or hover/selection/focus visuals yet; floor-grid strength, lighting balance
  and the `design02` framing are tuned and visually validated against Design 02 in M6.2 (VA-3D13).
- Incident focus camera framing (72 % of the usable rectangle) and panel-aware panning: M6.2.
- Quality override control in the layers menu (VA-3D16) and keyboard camera shortcuts: M6.2.
- Links should be batched (spike: one draw call per `Line2`).
- Network view (Design 03), label LOD for dense layouts: M6.3.
- Disk: 12–13 GiB free during M6.1 (8 GiB threshold); M6.1 adds ≈ 6 MB of GLBs and ≈ 21 MB of
  screenshots.
