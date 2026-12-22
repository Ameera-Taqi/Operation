# Three.js Visual Architecture — Infrastructure View (Design 02)

Status: **approved (M3.5, 2026-12-20; DS-09, DS-13 and DS-18 with conditions); implementation
in M6.** Uses the installed `three` 0.170.0 (same as
legacy) and its bundled addons; no new dependency. Existing Blender and GLB assets are used
unchanged. The Network view is specified in `NETWORK-VISUALIZATION.md`; both share the renderer,
engine services, theme and interaction contracts described here.

## 1. Baseline (legacy audit)

| Aspect | Legacy (`legacy/scripts/infrastructure-view.js`, `asset-factory.js`) | Keep / change |
|---|---|---|
| Camera | Orthographic, azimuth 14°, elevation 40°, distance 40, zoom 0.8–2.6, `maxPolarAngle 0.45π` | Keep orthographic; configurable presets per DS-13 (§3) |
| Renderer | ACES filmic, exposure 1.0, sRGB, PCF soft shadows, DPR ≤ 2, `RoomEnvironment` PMREM | Keep, plus adaptive DPR |
| Lights | Hemisphere, ambient, key directional (shadow 2048²), cyan fill, rim point, back directional, accent spot | Simplify (§6) |
| Assets | 11 library GLBs (`OMC_*` materials, `ANCHOR_*` empties), procedural fallback, procedural server racks | Keep; fallback kept |
| Status | Under-glow plane tint, label class, LED on procedural assets only; healthy under-glow is cyan | Change: status plinth ring + label badge (§9, §12) |
| Links | Two `TubeGeometry` per link (core + halo), dashed 1 px line when unavailable | Change: fat lines (§10) |
| Particles | Individual sphere meshes per pulse, CPU-updated; 1–3 per link | Change: one GPU-instanced system (§11) |
| Bloom | Selective by swapping every non-emissive material to black each frame (two renders) | Change: luminance-selective HDR bloom (§8) |
| Labels | CSS2D, declutter pass every 250 ms using `getBoundingClientRect` | Keep CSS2D; declutter on camera change only |
| Hover | Unthrottled raycast against all meshes on every pointer move; no visual hover | Change: proxy picking, rAF-throttled, visual hover (§13) |
| Focus | Material clones per dimmed asset, path overlay with static dashes, 850 ms camera tween | Keep behaviour; animated path; pre-built dim materials |
| Lifecycle | Two WebGL contexts at once; incomplete disposal (textures, PMREM, procedural geometry) | One context; full disposal (§16) |

## 2. Engine architecture

```
SceneViewportComponent (Angular, OnPush)
  ├─ RendererHost           one WebGLRenderer + canvas for both modes; resize; context loss
  ├─ PostFxPipeline         HDR render target → RenderPass → UnrealBloomPass (half-res) → OutputPass
  ├─ CameraRig              orthographic (infra) / perspective (network); tweens; framing with insets
  ├─ PickingService         proxy raycasting, rAF-throttled, returns entity ids
  ├─ LabelLayer             CSS2DRenderer, localized labels, declutter
  ├─ AssetLibraryService    GLB load once → cached templates → clones; procedural fallback
  ├─ QualityGovernor        frame-time monitor → DPR / bloom / particle tiers
  ├─ MotionPolicy           prefers-reduced-motion, document visibility → loop policy
  └─ SceneController (interface)
       ├─ InfrastructureSceneController  (this document)
       └─ NetworkSceneController         (NETWORK-VISUALIZATION.md)

Data in:  sceneInput = computed(() => mapSceneInput(MonitoringStore.state(), UIStore.state()))
          controller.update(sceneInput, reason)   // reason = MonitoringSnapshot.reason
Events out: pick(id) → UIStore.openEntity(id); hover(id) → UIStore.setHovered(id)
Commands: VisualizationCommands (reset, zoomIn, zoomOut, fullscreen) — UI events, not state
```

- `SceneController` contract: `mount(ctx)`, `update(input, reason)`, `setInsets(rect)`,
  `frame(dt)`, `pick(ray)`, `command(cmd)`, `unmount()` (disposes everything it created).
- Updates are incremental: `reason === 'selection' | 'focus'` changes emphasis only;
  `'scenario'` updates status colours, link states and particle sets without reloading assets.
- The engine never reads stores directly and never derives monitoring facts; it receives
  `SceneInput` (pure, unit-tested mapper).

## 3. Camera positioning and framing

- **Projection:** `OrthographicCamera` (isometric, as legacy and D02). Near 0.1, far 120 (smaller
  depth range than legacy 200 to improve depth precision).
- **Configurable cinematic isometric camera (DS-13, approved with condition).** All framing
  values live in one typed, read-only configuration (`scene/config/camera-presets.ts`), not in
  controller code:

  ```ts
  interface IsoCameraPreset {
    readonly azimuthDeg: number;      // rotation around the vertical axis
    readonly elevationDeg: number;    // angle above the floor
    readonly targetY: number;         // look-at height
    readonly targetOffset: readonly [x: number, z: number]; // from the area centroid
    readonly fitMargin: number;       // fraction of the usable rectangle
    readonly zoomRange: readonly [min: number, max: number];
    readonly orbitAzimuthLimitDeg: number;
    readonly elevationRangeDeg: readonly [min: number, max: number];
  }
  ```

  Presets: `design02` (default: azimuth 0°, elevation 35°, target y 0.6, offset [0, 0], margin
  0.06, zoom 0.8–2.6, orbit ± 35°, elevation 25°–60°) and `legacy` (azimuth 14°, elevation 40°)
  for comparison. Values are starting points: **the final `design02` framing is tuned in M6 and
  must be visually validated against Design 02** (side-by-side capture at 1920 × 1080, owner
  sign-off, VA-3D13). Changing a preset requires no code change elsewhere; no user-facing camera
  setting is added. **M6.2:** `design02` elevation tuned to 42°, display scale 1.3, spread limits
  x 1.15–1.4 / z 1.32–1.5 (D-M6.2-02); the details panel pans instead of shrinking the frame
  (D-M6.2-05).
- **Default view:** `design02` reproduces D02's symmetric ring with Internet at the top and user
  services at the bottom (the domain positions already form this ring), Data Center centred.
- **Framing:** fit the bounding box of all area plinths + label heights into the *usable
  rectangle* = stage minus measured overlay rectangles (mode switcher, tool stack, rail, scenario
  selector, open details panel), 6 % margin; recomputed on resize and panel open/close.
- **User controls:** `OrbitControls` with damping 0.08; azimuth limited to ± 35°, elevation
  25°–60°, zoom 0.8–2.6 (legacy), pan limited to the content bounds + 15 %; right-drag pan,
  wheel/pinch zoom; toolbar zoom ± 0.2 per step.
- **Content spread:** legacy adaptive spread (x ≤ 1.3, z ≤ 1.4) retained for wide/narrow stages.

## 4. Scene composition

```
         ☁ internet (0, -4.7)
  firewall (-3.1,-3.1)        ids-ips (3.1,-3.1)        vpn (6.3,-2.3)
core-systems (-6.3,-0.4)   ▣▣▣ dc-core (0,0) ▣▣▣      corporate-network (6.3,0.5)
  databases (-4.3,2.7)                                 branches (4.7,3.0)
          applications (-1.6,4.0)    user-services (1.9,4.0)
```

Layers, bottom to top: floor (dark PBR plane + grid shader with radial fade) → contact shadows →
plinths → GLB assets → links and particles → status beacons → labels (DOM).

## 5. Existing asset placement and physically based materials

- Positions come from `assets[].position` (domain data) × spread; racks (`type: 'server'`) remain
  inside the Data Center (connections re-pointed to `dc-core`, as legacy).
- GLBs load from `public/assets/models/library/<id>_v01.glb` (copied unchanged in M6,
  checksum-verified against `blender/library/glb/`). Scale 1.04 (Data Center 1.22) × display scale
  1.16 (legacy calibrations).
- Materials are the authored `OMC_*` PBR materials (metal/roughness, clearcoat,
  `KHR_materials_emissive_strength`). Runtime calibration only (no file changes), per material
  name from `blender/library/metadata/*.json`:

| Material class | `envMapIntensity` | Emissive |
|---|---|---|
| Navy/graphite metals (`OMC_NavyMetal`, …) | 0.45 | — |
| Steel (`OMC_Steel`) | 0.6 | — |
| Glass (`OMC_CloudGlass`, alpha blend, `depthWrite: false`) | 0.8 | — |
| Accent emissive (`OMC_CyanEmit`, screens) | 0.2 | strength × 0.8, kept > 1.0 in HDR so it blooms |
| LEDs (`OMC_LED_*`) | 0.2 | 1.6 (legacy 1.1); status LEDs untouched (merged meshes, see §17) |

## 6. Lighting

| Light | Colour | Intensity | Notes |
|---|---|---|---|
| Key directional | `#f2f7ff` | 1.6 | from upper front-left (azimuth −35°, elevation 55°); the only shadow caster |
| Fill directional | `#27c5ff` | 0.3 | opposite side, cool fill (no shadow) |
| Rim directional | `#6fc8ff` | 0.6 | behind the scene, separates silhouettes from the floor |
| Hemisphere | sky `#8eb6d8`, ground `#050c16` | 0.35 | replaces legacy ambient + hemisphere pair |
| Accent spot over Data Center | `#087fd8` | 0.8 | focal emphasis; no shadow |

Point lights per asset are not used (cost scales with assets). Tone mapping: ACES filmic,
exposure 1.0 (legacy-proven); `NeutralToneMapping` evaluated in the M6 spike and only adopted if
it preserves status colour accuracy better (measured: rendered status hue within ± 6° of token).
**M6.1 spike result: Neutral adopted** — ACES shifted the healthy green by up to 23.5°, Neutral
stayed within 6.0° (D-M6.1-03, `docs/migration/m6.1/README.md` §3).
**M6.2 calibration:** key 2.6, fill 0.55, rim 1.1, hemisphere 0.6, spot 1.6; per-material
environment intensities revised (D-M6.2-03).

## 7. Environment, background and shadows

- **Environment:** PMREM generated at start-up from a procedural studio scene (dark room with three
  soft emissive panels: cool top, cyan side, warm-neutral back) — richer reflections than
  `RoomEnvironment`, no downloaded HDRI. Generated once, disposed with the renderer.
- **Subtle cinematic environment (DS-09, approved with condition):** depth, grid detail and
  ambient lighting; **no distracting decorative elements** (no skyline, buildings, floating
  particles without data meaning, lens flares or animated backdrops).
  - *Depth:* `--omc-bg-canvas` clear colour + full-screen radial gradient (`#0d2b46` centre →
    `#02070f` edges) + exponential fog `#040d18`, density tuned so the floor fades before the
    stage edges; a faint horizon glow band (`#0b3554`, ≤ 0.25 alpha) where the floor meets the
    background gives distance without objects.
  - *Ambient lighting:* the hemisphere and rim lights of §6 plus the procedural PMREM; a soft
    cool pool of light under the Data Center (part of the accent spot) — static.
  - *Grid detail:* see Floor; plinth surroundings get a fine 0.125-unit sub-grid within a radius
    of 1.5 units that fades out (detail where the eye looks, calm elsewhere).
  - Static by default; the only ambient motion is the optional floor-grid shimmer (≤ 3 % alpha
    variation, 12 s period), off with reduced motion and in the *Low* tier.
- **Floor:** 60 × 60 plane, `MeshStandardMaterial` roughness 0.85 / metalness 0.2, colour
  `#06111e`; grid drawn in a shader (0.5 unit minor, 2.5 unit major lines, `rgba(64,150,210)` at
  0.18/0.28 alpha) with radial fade — one draw call, no z-fighting layers (legacy stacked planes at
  0.002 spacing). **M6.2:** alpha 0.03/0.085, fade 9–22 (subtle grid, D-M6.2-03); the plinth
  sub-grid and the shimmer are not implemented. Soft reflections come from the PMREM (roughness 0.85 keeps them diffuse); no
  screen-space or planar reflection pass.
- **Realistic shadows:** key light `PCFSoftShadowMap`, 2048² map, shadow camera fitted to the
  content bounds each rebuild, `bias −0.0002`, `normalBias 0.02`. Because assets are static,
  `shadowMap.autoUpdate = false`; the shadow map is re-rendered only when the scene is rebuilt or
  the spread changes. Plus one soft **contact shadow** quad per asset (pre-blurred radial texture,
  multiply blending) to ground models on plinths.

## 8. Selective bloom

- Render into a `HalfFloatType` target (HDR). `UnrealBloomPass` at half resolution,
  **threshold 1.0**, strength 0.45, radius 0.4. Only surfaces whose linear luminance exceeds 1.0
  bloom: LEDs, emissive accents, link cores, particles, plinth rims, beacons. Diffuse surfaces lit
  by the key light stay below 1.0.
- This removes the legacy per-frame scene traversal and second render with swapped black
  materials. Fallback (if any non-emissive highlight blooms in testing): bloom layer with a
  pre-built dark material cache, swapped only when emphasis changes, not every frame.
- Bloom quality follows the shared *High / Balanced / Low* tiers of `QualityGovernor` (automatic
  by frame time, session-only override in the layers menu; table in `NETWORK-VISUALIZATION.md`
  §11). In the Infrastructure view, *Low* also disables the shadow map (contact shadows remain)
  and the floor shimmer.

## 9. Asset platforms (DS-14)

The GLBs keep their authored 0.125 m square platforms. D02's round lit platforms are produced by
a **runtime plinth** under each area (no asset modification):

- Disc: radius = 0.62 × asset footprint diagonal (from GLB bounds), height 0.06, bevelled,
  `MeshStandardMaterial` `#0c1826` metalness 0.9 roughness 0.3 (legacy platform material).
- Identity rim: thin torus at the disc edge, cyan emissive 1.2 (blooms faintly) — same for every
  status.
- **Status ring:** inner ring (radius 0.92 × disc) in the status colour: healthy green at
  emissive 0.6 (no bloom), warning amber 1.2, critical red 1.8 with a 1.6 s breathing pulse,
  unavailable grey 0.3 and dashed. This replaces the legacy cyan "healthy" under-glow, aligning
  healthy = green with the standing colour semantics.
- The Data Center plinth is 1.25 × larger and two-tiered (D02 raised centre platform).
- **M6.2:** radius 0.95 × half-diagonal of the model base (min 0.95), height 0.16; status ring on
  the floor outside the disc (1.11 ×) (D-M6.2-01).

## 10. Connection paths

- Geometry: quadratic Bézier between the plinth rim anchors (`ANCHOR_*` empties projected to the
  rim), midpoint lifted by `0.3 + distance × 0.05` (legacy), 48 samples.
- Rendering: `Line2` / `LineMaterial` (three addons, constant screen-space width) — core 2.0 px
  (critical/warning 3.0 px) with HDR colour × 1.6 so it blooms; halo as a second line 7 px at
  0.12 opacity. Unavailable: dashed `LineMaterial` (dash 0.16, gap 0.12) at 2 px, grey, no
  particles — readable unlike legacy 1 px lines. **M6.2:** `LineSegments2` widths in world units
  (core 0.034, emphasis 0.05, halo 0.11), four batched draws (D-M6.2-04).
- Colours (legacy semantics): healthy `#35db65`, normal traffic `#27c5ff`, warning `#ffad32`,
  critical `#ff414d`, unavailable `#6d8096`. Link state from `status`, `abnormal`,
  `disconnected`, `kind` exactly as legacy.
- Only defined connections are drawn ("Never generate decorative or fictional network
  connections").

## 11. Animated traffic particles

- One `InstancedMesh` (billboarded quad with soft-disc shader) for all pulses; per-instance
  attributes: link index, phase, speed, colour. Link curves are sampled into a `DataTexture`
  (48 points × links); the vertex shader interpolates position from `uTime`, so the CPU does no
  per-frame work. **M6.2:** implemented as one `Points` draw (point sprites) with the same data
  texture (D-M6.2-04).
- Counts and speeds keep the legacy rules: 1 per link, 2 for edge/data links, 3 when critical;
  speed 0.26 (normal), 0.16 (warning), 0.42 (critical) curve-units per second, ± 10 % deterministic
  jitter (hash of link id, not `Math.random`, so renders are reproducible in tests).
- Direction follows the connection's `from → to` (documented as traffic/dependency flow).
- Hidden for unavailable/disconnected links and for dimmed links during incident focus.
- Particle speed is **not** tied to load: no per-link load metric exists. (Optional, needs
  approval: modulate density by the source area's `trafficMbps` metric.)

## 12. Operational status indicators

1. **Label badge** (always): status icon + text inside the label pill (§13).
2. **Plinth status ring** (§9).
3. **Critical beacon:** for areas whose status is critical, a vertical additive light column
   (cylinder, gradient alpha, 1.6 s pulse) and a red warning badge above the label (D02 database
   marker). Max one beacon per area.
4. **Link colour and particles** (§10–11).
5. GLB models are not recoloured by status (legacy rule: status via indicators, not whole-object
   tinting).

Reduced motion: pulses become static intensities.

## 13. Interactive asset labels

- `CSS2DObject` DOM labels (crisp text, real fonts, translatable, accessible): dark pill
  (`--omc-surface-overlay`), type icon, name (`labelKey` via `LanguageService`), status icon.
  Anchored below each plinth (D02) — legacy placed them above; below avoids covering beacons.
- **Declutter** runs only on camera change end, resize, language change and rebuild (not on a
  250 ms timer): greedy vertical offset with leader line when displaced > 12 px.
- **LOD:** at zoom < 0.95 labels show icon + status only; at ≥ 0.95 full name.
- Labels are `aria-hidden`; the accessible equivalents are the area list and asset rail.
- RTL: label content follows the active direction; anchor positions do not mirror.

## 14. Hover, selection and incident focus

- **Picking:** raycast against invisible proxy boxes (one per area, from plinth + model bounds),
  at most once per animation frame, only while the pointer moves over the canvas.
- **Hover:** rim intensity × 1.5, label raised 4 px with accent border, tooltip
  (`SceneTooltipComponent`), cursor pointer. 120 ms ease.
- **Selection** (`selectedAreaId`): animated selection ring (sweep arc around the plinth, accent
  colour), label selected state, asset scale 1.03; camera pans if the panel would cover it.
- **Incident focus** (`MonitoringStore.focus`: `ids`, `areaIds`, `connIds`, `pathKind`):
  - Unrelated assets dim to 25 % (pre-built dim material variants created at load, not cloned per
    focus); unrelated links 15 % opacity, particles hidden.
  - Focused areas: status ring and beacon emphasised; labels of focused areas forced visible.
  - Reported path: animated dashed overlay along `connIds` (dash offset scrolls in the flow
    direction; `failed` red, `degraded`/`observed` amber; static when reduced motion). No path is
    drawn when the source reported none ("incident.noPath").
  - Camera: frame the focused areas into 72 % of the usable rectangle, zoom clamped to [1, 1.25]
    (legacy), 850 ms ease-in-out; exit focus returns to the previous user view (650 ms).

## 15. Camera transitions

Single tween system in `CameraRig`: interpolates target, position and zoom with ease-in-out cubic;
durations from the motion tokens (focus 850 ms, reset 650 ms, panel pan 550 ms). Any user drag or
wheel cancels the tween (legacy). Reduced motion: jump cuts. Mode switch (Infrastructure ↔
Network): 200 ms cross-fade of the canvas (opacity) while the other controller mounts; selection
and focus carry over (legacy).

## 16. Performance and resource lifecycle

**Budgets (Infrastructure view, 1920 × 1080, Apple-silicon integrated GPU class):**

| Metric | Budget | Legacy reference |
|---|---|---|
| Frame time | p95 ≤ 16.7 ms (60 fps) at DPR ≤ 1.5; floor 30 fps at 2560 × 1440 | not measured |
| Draw calls | ≤ 250 | ≈ 180 (GLBs) + per-pulse meshes |
| Triangles | ≤ 350 k | ≈ 181 k (GLBs) + tubes |
| Particles | ≤ 600 instances, 1 draw call | 11–33 meshes |
| GPU textures | ≤ 64 MB | — |
| GLB transfer | 4.9 MB (11 files; **measured 6.12 MB in M6.1**, D-M6.1-02), loaded after the shell paints, cached by the browser | same |
| Time to first 3D frame | ≤ 2.5 s after shell on a local production build | — |

**Techniques:** static objects `matrixAutoUpdate = false`; shared geometries/materials across
clones; shadow map rendered on demand; bloom half-res; DPR adaptive (start `min(dpr, 1.5)`, drop to
1.25/1.0 when p95 > 20 ms for 2 s, raise back after 10 s below 12 ms); render loop paused when the
tab is hidden or the stage is off-screen (`IntersectionObserver`); with reduced motion and no
running tween the loop renders on demand only.

**Lifecycle:** one `WebGLRenderer` for the app lifetime of the stage; controllers dispose every
geometry, material, texture and render target they create on `unmount` (tracked in a disposal
registry); GLB templates live in `AssetLibraryService` until the stage is destroyed; PMREM and
post-processing targets disposed with the renderer; `webglcontextlost` pauses and
`webglcontextrestored` rebuilds; `ResizeObserver` and `IntersectionObserver` disconnected via
`DestroyRef`. Acceptance: after 20 mode switches `renderer.info.memory` returns to its baseline
(see `VISUAL-ACCEPTANCE-CRITERIA.md`).

## 17. Existing asset limitations (observed, read-only)

| # | Limitation | Evidence | Effect |
|---|---|---|---|
| L1 | No textures or UVs in any GLB; detail comes only from geometry and flat PBR colours | 0 images/textures in all 27 non-stub GLBs; library export has texture coordinates off | Close-ups look smooth/clean rather than realistic |
| L2 | Base colours very dark and similar (≤ 0.06 linear) | `OMC_*` materials | Reads well only with good environment light and rim light |
| L3 | LEDs merged per material — cannot be switched per unit or by status | Exports merge meshes by material | Model LEDs cannot express status; plinth ring and beacon do |
| L4 | No server-rack GLB in the library; 3 racks are procedural; `server-rack.glb` (CC0) has an office palette and quantized geometry | `asset-factory.js`, `legacy/assets/models/` | Racks inside the Data Center are not visible individually in the scene |
| L5 | Square platforms only | contact sheet | D02 round platforms need runtime plinths (DS-14) |
| L6 | No globe, router/switch, load balancer, storage or person assets | inventory | Network view uses procedural geometry (by design) |
| L7 | No compression (Draco/meshopt) or LODs; 4.9 MB for the loaded set; triangles 7.7 k–28.6 k per asset | inventory | Acceptable on desktop; heavier on mobile |
| L8 | Two different files named `data_center_v01.glb` (2.68 MB `DC_*` original with 1,083 meshes vs 1.59 MB library version); unused root GLBs (4.5 MB) | `legacy/assets/models/` | Only the 11 library files will be copied to the Angular app |
| L9 | Hand-picked runtime scales (1.04, 1.22) | `asset-factory.js` | Kept as calibration constants |
| L10 | Stale docs say the root `data_center_v01.glb` is an empty stub | `legacy/DESIGN-SPEC.md`, `DATA_CENTER_ASSET.md` | Documentation only; legacy files are not modified |

## 18. Proposed asset improvements — **DS-18: all assets preserved; reassess in M6**

Decision (2026-12-20): all existing Blender and GLB assets are preserved unchanged for now. Their
visual quality is reassessed during M6 against Design 02 (captures of each asset in the final
scene). Any necessary improvement — including the candidates below — is presented to the owner
with evidence and needs explicit approval before any asset file is touched.

| # | Proposal | Benefit | Risk / cost |
|---|---|---|---|
| P1 | Add UVs + light trim-sheet textures (panel seams, vents, labels) in Blender | Realism at close zoom | Re-export of all 11 assets; texture memory |
| P2 | Split status LEDs into a dedicated mesh per asset (named `STATUS_LED`) | Model LEDs can show status | Re-export; one extra draw call per asset |
| P3 | Library server-rack GLB in the `OMC_*` style | Racks visible in the Data Center | New asset |
| P4 | Round platform variants in Blender | Removes runtime plinth | Re-export; duplicates runtime work |
| P5 | Meshopt-compressed derivatives (originals untouched) | ≈ 50–70 % smaller transfer | Needs `meshoptimizer`/`gltfpack` tooling (new dev dependency) |
| P6 | LOD1 variants (≈ 40 % triangles) | Smaller GPUs, 2560 × 1440 headroom | Re-export |

None of these is required for M4–M6; the plan works with the assets as they are.
