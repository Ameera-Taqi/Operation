# M6.4A — Cinematic Scene Composition and Visual Refinement

Status: **delivered 2026-12-22, awaiting the owner's visual approval.** M6.4B, M6.4C and M7 are
not started.

Authorization (2026-12-22): functional and technical completion of M6.3 approved at `f3b141a`;
final visual approval of M6.3 remains pending. M6.4A only — globe composition, connections,
platform, infrastructure refinement against Design 02, a development-only camera comparison,
smart labels, a separate incident indicator, dashboard fixes, performance, screenshots and
validation. No asset, Blender, legacy or golden file changed; no new dependency; no monitoring
rule changed; the 142 devices, 11 hubs and every link still come from the existing models.

## 1. What changed

| Area | Change (`src/app/visualization/engine/` unless noted) |
|---|---|
| Globe composition | `network-layout.ts` places nodes in **screen space**: the visible disc of the globe as seen from the network camera is divided into a centre ring (Data Center group) and weighted angular sectors for the other groups; points are projected back onto the sphere (`discToGlobe`). The network now fills the visible hemisphere instead of a ±66° band. Placement is still status-independent and identical in all ten scenarios (unit-tested). |
| Shell | Thinner fresnel rim (exponent 3.4, alpha 0.2), weaker atmosphere, graticule and lattice; light columns fade with facing (`globe.ts`). The network is the primary element. |
| Connections | Wider, brighter area and device links, higher arcs, larger pulses; links on the far side fade to 45 % (depth cue). Colours, dashes and states unchanged. |
| Platform | Projection base and light column under the globe (2 additive draws) with concentric floor rings; Data Center in front of the base as the focal point (brighter rim); the other ten areas on a **shallow two-row horseshoe** (left: Core Systems, Firewall, IDS/IPS, VPN, Internet; right: Databases, Applications, User Services, Corporate Network, Branches), models 0.42 → 0.58 scale, turned slightly toward the axis. GLB files unchanged (clones). |
| Infrastructure (Design 02) | Tighter framing (`design02` fitMargin 0.06 → 0.035, spread x 1.4 → 1.55) so the scene uses the empty space; brighter Data Center rim (1.35 → 1.75); stronger contact shadows (radius 1.22 → 1.3, opacity 0.8 → 0.95); a front light strip in the environment for metal highlights; **localized grid glow** under each plinth (`environment.ts`, up to 12 spots, one uniform array, no extra draw). |
| Smart labels | `declutter.ts` rewritten: candidate placement (anchor, above its own model, sideways at four heights, downward steps) scored by model overlap; label–label overlap and the viewport edge are hard limits. Model obstacles come from the models' projected bounding boxes. Priority: selected +20, incident +3, dimmed −5. Leader lines (CSS) connect moved labels to their anchor. Internet no longer sits in front of the Data Center racks. Group captions that repeat a hub name (Data Center, Internet, …) are not drawn twice. |
| Keyboard access | Asset-rail buttons announce open incidents ("— Open incidents: n"); labels stay non-interactive (the rail and the alert list are the keyboard path, as before). |
| Incident indicator | Each area gets a separate incident chip (`!` + count, colour = highest open severity) next to its label in both views, from the domain `alertsFor(area)` filtered to unresolved alerts. **Health status, the status ring and the status icon are unchanged** — a healthy area with an open alert stays green with a chip (e.g. Firewall, User Services in the normal scenario). |
| Dashboard | Focus banner starts after the asset rail (no overlap at 1440); with the details panel open the camera fits the scene into the free area left of the panel (`CameraRig.fitPanel`, zoom floor 0.5 while the panel is open) and restores the previous pose on close; the alert list shows **four complete alerts at 1920 × 1080** with internal scrolling — font sizes unchanged, vertical padding and line height trimmed, xl bottom row 256 → 240 px. |
| Camera comparison | Development builds only: `localStorage['omc.dev.camera'] = 'persp'` swaps in a perspective camera (fov 30°) at the same pose and visible height. Production always uses the orthographic preset. |

Technical decisions: D-M6.4A-01 … D-M6.4A-09 in `docs/DECISIONS.md`; D-M6.3-08 revised (Low tier
keeps every pulse).

## 2. Screenshots

Development server on :4201, Chrome with GPU (ANGLE Metal), DPR 1, English unless stated.

- `before/<size>/` — `f3b141a` (M6.3) at 1440 × 900 and 1920 × 1080. For 2560 × 1440 the
  committed M6.3 evidence (`docs/migration/m6.3/screenshots/2560x1440/`) serves as "before"; no
  Infrastructure "before" exists at that size.
- `after/<size>/` — 1440 × 900, 1920 × 1080, 2560 × 1440.

| Deliverable | File in `after/<size>/` |
|---|---|
| Infrastructure (stage / dashboard) | `infra-stage.png`, `infra-dashboard-en.png` |
| Live Network (stage) | `topo-stage.png` |
| Cybersecurity incident (scenario / selected with the panel) | `topo-cyber-scenario.png`, `topo-cyber-incident.png` |
| Database outage (Live Network / Infrastructure) | `topo-db-outage.png`, `infra-db-outage.png` |
| Selected incident with the panel | `topo-cyber-incident.png`, `topo-db-outage.png`, `topo-contained.png` |
| Arabic / English full dashboard | `topo-dashboard-ar.png`, `topo-dashboard-en.png` |
| Fullscreen globe | `topo-fullscreen.png` |
| Extra: globe close-up (zoom × 3) | `topo-closeup.png` |

All captures recorded no console or page errors. Draw calls 101–196 and triangles 241 k–321 k
across all 36 captures (the 2560 × 1440 database outage and fullscreen captures at *Low*, the rest
at *Balanced*).

### Comparisons (`comparison/`, JPEG side by side)

Per size: `01-infrastructure-before-after`, `02-live-network-before-after`,
`03-dashboard-before-after`, `04-design02-vs-infrastructure-stage`,
`05-design02-vs-infrastructure-dashboard`, `06-design03-vs-globe-stage`,
`07-design03-vs-globe-dashboard`. At 2560 × 1440 the Infrastructure before/after pair is absent
(no "before" at that size). Camera: `1920x1080-08-ortho-vs-persp-{infra-stage,topo-stage,topo-dashboard-en}`.

### Recording (`recording/m6.4a-scene-1920x1080.webm`)

About 15 s, 4.4 MB, VP9, recorded in-page with `canvas.captureStream` + `MediaRecorder` (no
ffmpeg; no download). Infrastructure view → Live Network → cybersecurity scenario → incident focus
→ exit. **It contains the WebGL canvas only**: DOM labels, chips, the banner and the panel are not
in the video (see the screenshots for those).

## 3. Design comparison

| Aspect | Reference | M6.4A | Assessment |
|---|---|---|---|
| Globe size and fill (Design 03) | Dominant globe, network across the face | Network spread over the visible hemisphere; globe larger in the stage | Closer; continents still omitted (no geography in the data) |
| Shell (Design 03) | Thin glowing rim | Thinner, softer rim; network brighter than the shell | Matches the intent |
| Connections (Design 03) | Bright arcs | Wider/brighter arcs, depth fade, larger pulses | Closer; only defined links |
| Platform (Design 03) | Large models on a round base | Projection base + rings, DC focal, two-row horseshoe, larger models | Closer; models still smaller than the reference so the globe stays dominant |
| Infrastructure (Design 02) | Illustrated, textured models, DC on a raised hub | Same layout family, tighter framing, local grid glow, stronger shadows, DC hierarchy | Closer in composition; material fidelity limited by the assets (§7) |
| Labels | Clean pills, no collisions | Collision-free placement with leaders; Internet clear of the DC | Closer |

## 4. Orthographic versus perspective (development only)

`camera/{ortho,persp}/1920x1080/` and `comparison/1920x1080-08-*`.

- Perspective (fov 30°) adds depth: front models read larger, the floor converges, the horseshoe
  reads as a curve, and the globe gains volume. Labels, leaders, picking, post-processing and point
  sizes work (point sprites now divide by `gl_Position.w`).
- Orthographic keeps exact framing: the incident focus, `ensureVisible`, panel fitting and the
  usable-rectangle maths are orthographic-only today; in perspective they are approximate.
- **Recommendation:** adopt perspective (fov ≈ 30°) in a later milestone after porting the framing
  maths (focus fill, panel fit, ensure-visible) to a frustum-based fit and re-validating E2E. The
  approved orthographic preset stays the default in M6.4A (instruction).

## 5. Performance (`logs/10-performance.json`, production build, headless Chrome)

The JSON's `dpr` is the **effective** pixel ratio after the governor; the requested device scale
factor is given below.

| Viewport | Requested DPR | Effective DPR / canvas | Tier | Infrastructure FPS | Live Network FPS | Draw calls | Triangles |
|---|---|---|---|---|---|---|---|
| 1920 × 1080 | 1 | 1 / 1086 × 730 | Balanced | 60 | 60 | 167 / 184 | 241 k / 318 k |
| 1920 × 1080 | 2 | 1.5 / 1629 × 1095 | Balanced | 60 | 60 | 167 / 184 | 241 k / 318 k |
| 2560 × 1440 | 1 | 1 / 1502 × 966 | Balanced | 60 | 60 | 167 / 184 | 241 k / 318 k |
| 2560 × 1440 | 2 | 1 / 1502 × 966 | **Low** | 60 | 59.2 | 167 / 184 | 241 k / 315 k |
| Fullscreen 1920 × 1080 | 1 | 1 / 1918 × 1078 | Balanced | — | 60 | 184 | 318 k |
| Fullscreen 1920 × 1080 | 2 | 1 / 1918 × 1078 | Low | — | 60 | 184 | 315 k |
| Fullscreen 2560 × 1440 | 2 | 1 / 2558 × 1438 | Low | — | 49 (p95 33.4 ms) | 184 | 315 k |

Budgets: 60 FPS at 1920 ✓; ≥ 30 FPS at 2560 ✓; ≤ 250 draw calls ✓ (maximum observed 196 in the
cybersecurity incident focus); ≤ 350 k triangles ✓ (maximum 320,764). The shadow map (146 draws) renders
only on rebuild or rescale (`shadowMap.autoUpdate = false`), not per frame. One canvas; after six
Infrastructure ↔ Live Network switches geometries 175, textures 20, programs 61 — no growth.
Low tier keeps every node, link, pulse (133 particles at all tiers), label, chip, status ring and
incident mark; only lattice density and shell segments drop (D-M6.3-08 revised).

## 6. Validation (`logs/`)

| Check | Result |
|---|---|
| `tsc --noEmit` (app, spec, e2e), `tokens:check`, `assets:check` | Pass (`01`); 11/11 library GLBs verified |
| Unit tests, TZ Asia/Kuwait and UTC | 20 files, **755/755** each (`02`, `03`); `network-layout.spec.ts` rewritten (14: sectors, disc mapping, hemisphere coverage, horseshoe, determinism, incidents), declutter tests in `engine-logic.spec.ts` updated and extended |
| Legacy parity goldens | **442/442** (`08`); golden files unchanged |
| Development / production build | Pass (`04`, `05`); no warnings, budgets unchanged |
| E2E, development server (port 4201, 2 workers) | **49/49** (`06`) |
| E2E, production build (2 workers) | **49/49** (`07`) |
| Integrity (`09`) | M0 manifest 538/540 (the two documented relocation differences), GLB 28/28, `.blend` 13/13, `.blend1` 1/1; `legacy/`, `blender/`, golden snapshots and M6.3 evidence unchanged; reference checksums unchanged; baseline archive OK |
| Disk | 8.85–10.7 GiB free during M6.4A (8 GiB threshold) |

New E2E suite `e2e/composition.e2e.ts` (4 tests): four complete alerts at 1920 × 1080; focus
banner clear of the rail at 1440 × 900; incident chip and asset-rail announcement; panel framing
keeps the scene left of the panel and restores the pose on close. `e2e/network.e2e.ts`: 3 group
captions (was 6, by design) and no caption duplicating a hub name.

## 7. Bundle size (production build, budgets unchanged)

| | M6.3 (`f3b141a`) | M6.4A | Change |
|---|---|---|---|
| Initial total (raw / transfer) | 471.58 kB / 113.41 kB | 475.00 kB / 115.55 kB | +3.42 kB / +2.14 kB (incident summary, rail announcement, alert compaction) |
| Lazy `scene-engine` | 733.54 kB / 159.05 kB | 742.85 kB / 161.58 kB | +9.31 kB / +2.53 kB (layout, declutter, grid spots, camera) |
| Lazy `echarts-runtime` | 560.17 kB | unchanged | |

The leader-line rule moved from `scene-viewport.scss` to `scene-network-labels.scss` (the second
stylesheet of the same component) so `scene-viewport.scss` stays under the 4 kB
`anyComponentStyle` warning budget; no budget was raised.

## 8. Compromises, asset limitations and disclosures

- **Assets (unchanged, DS-18):** no textures or UVs (L1), dark similar base colours (L2), merged
  LEDs (L3). Metal reads through lighting, the light strip and shadows only; Design 02's
  illustrated materials cannot be matched without asset work (needs separate approval).
- Corporate Network's label still sits close to Branches in the Infrastructure view at 1920; it
  no longer overlaps, but the pair reads tight.
- At 1440 × 900 with the panel open, the scene is fitted into the narrow area left of the panel
  at zoom ≥ 0.5: affected nodes stay visible, labels switch to compact form, and the globe's left
  edge is cropped. The focus banner title truncates ("Database Unava…").
- Group captions on the globe dropped from 6 to 3: captions equal to a hub name were duplicates.
- Alert list: line height 1.35 → 1.25, card padding and gaps reduced; **font sizes unchanged**.
  Dashboard xl bottom row 256 → 240 px.
- New translation key `viz.openIncidents` (ar/en) via `supplementary-translations.json` and
  `npm run i18n:extract` (D-M3-03).
- Camera presets: `design02.fitMargin` 0.06 → 0.035; scene `maxSpread.x` 1.4 → 1.55.
- Perspective camera exists only under `isDevMode()`; production code paths are unchanged.
- The recording contains the canvas only (§2).
- Performance measured headless on this Mac under load; a physical 2560 × 1440 Retina display was
  not available.

## Outstanding

- **Owner visual approval of M6.4A** (and the pending M6.3 visual approval). Do not begin M6.4B,
  M6.4C or M7 before it.
