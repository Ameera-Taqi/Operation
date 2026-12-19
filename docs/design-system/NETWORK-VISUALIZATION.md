# Network and Cybersecurity Visualization (Design 03)

Status: **approved (M3.5, 2026-12-20; DS-06 with conditions); implementation in M6.** Real-time Three.js geometry, shaders, particles
and interactive objects — no images or videos. Shares the renderer, post-processing, camera rig,
picking, labels, theme and lifecycle of `THREEJS-VISUAL-ARCHITECTURE.md`. Replaces the legacy
flat "Live Network Topology" presentation while keeping its functional behaviour.

## 1. Data that drives the view (normal scenario)

| Element | Source | Count (normal) |
|---|---|---|
| Hubs (areas) | `assets` without parent | 11 |
| Network groups (sectors) | `NETWORK_GROUPS` (edge, security, datacenter, apps, campus, wan) | 6 |
| Devices (nodes) | `devices` (`kind`, `parent`, `uplinks`, `category`, `status`) | 142 (corporate-network 64, branches 36, dc-core 11, ids-ips 6, applications 5, others 2–4) |
| Area links | `links` with `level: 'area'` | 15 |
| Device links | `links` with `level: 'device'` | 176 |
| Incident emphasis | `MonitoringStore.focus` (`ids`, `areaIds`, `linkIds`, `pathKind`) | per incident |
| Threat facts | alerts with `category: 'security'`, their `confidence`, `status`, `pathConnIds`, `pathKind` | e.g. `scn-cyber`, `scn-block`, `a1` |
| Selection | `selectedAssetId` | — |

Rules: every visual state comes from these fields. No geographic positions, threat origins,
attack counts per node or extra connections are invented. Design 03's placeholder bars and world
map are layout guidance only (DS-06).

DS-06 as approved: an **abstract holographic globe without invented geographic data**, the
**infrastructure platform beneath the globe retained as in Design 03** (§5a), and **adaptive
quality settings** (§11).

## 2. Composition

```
                    · · · ·  dot lattice (front hemisphere brighter)  · · · ·
              ·  edge sector        security sector       datacenter sector  ·
            ·   ◉ internet  ◉ vpn   ◉ firewall ◉ ids-ips   ◉ dc-core ◉ core ◉ db ·
           ·        ∘∘ devices        ∘∘∘                    ∘∘∘∘∘           ·
           ·   ⌒ arcs (great-circle, lifted) with flowing particles ⌒      ·
            ·      apps sector ◉ apps ◉ user-svcs   campus ◉ corp   wan ◉ branches
              ·                    ∘∘∘∘                ∘∘∘∘∘∘∘∘        ∘∘∘∘∘∘ ·
                    · · · ·   graticule 15°, fresnel rim   · · · ·
                         ╲ ┊ tether on hover/selection ┊ ╱
      ▣ internet ▣ vpn ▣ firewall ▣ ids-ips ▣ dc-core ▣ core ▣ db ▣ apps ▣ users ▣ corp ▣ branches
         ════════ infrastructure platform: front arc of plinths + scanner floor ════════
```

## 3. Holographic globe geometry

| Layer | Implementation | Draw calls |
|---|---|---|
| Shell | `SphereGeometry(R = 4, 96, 64)` with a fresnel `ShaderMaterial`: transparent core `#02101c` at 0.35 alpha, rim `--omc-cyan-500` rising to 0.6 alpha at grazing angles; HDR rim × 1.3 so it blooms softly | 1 |
| Graticule | Latitude/longitude lines every 15° as one `LineSegments` (`#27c5ff`, 0.10 alpha; equator and prime meridian 0.18) | 1 |
| Dot lattice | Fibonacci sphere, 5,000 points at R × 1.002, `Points` with a shader: size 1.6 px, alpha by view-facing (front 0.5, back 0.08), slow per-point twinkle (period 6–10 s, disabled with reduced motion) | 1 |
| Orbit rings | Two thin tilted rings (R × 1.25, R × 1.4) at 0.12 alpha — depth cue only, static | 1 |
| Scanner floor | Disc under the globe (radius R × 2.2) with radial grid shader and one slow sweep (8 s; off with reduced motion); carries the infrastructure platform (§5a) | 1 |

No continents or map textures (no geography exists in the data). The globe does not auto-rotate:
node positions must stay where operators learned them.

## 4. Network nodes (placement)

- **Sectors:** the six network groups get fixed sectors on the *front hemisphere* (longitude
  −70°…+70°, latitude −45°…+45° relative to the default camera), ordered as the legacy left-to-right
  flow: edge → security → datacenter → apps → campus → wan. Sector widths are proportional to
  √(devices in the group) so dense groups get more room.
- **Hubs:** placed inside their group's sector (evenly spaced, latitude by hub order).
- **Devices:** placed around their parent hub with the legacy radial-tree logic mapped to
  angular offsets on the sphere (depth-0 ring radius 6°–10° by count, deeper levels fanned
  outward), lifted to R × 1.01. Positions are deterministic (hash of device id), identical every
  render and in tests.
- **Hub geometry:** core sphere (r 0.12, emissive white-cyan when healthy, status colour
  otherwise), status ring (billboarded ring, status colour, emissive by status like the
  infrastructure plinth ring), outer identity ring (cyan 0.4 alpha), invisible pick sphere
  (r 0.35). Hub label (CSS2D) always visible.
- **Device geometry:** one `InstancedMesh` of icosahedrons (detail 1; scale by `kind` as legacy
  `DEVICE_SIZE` 0.05–0.11) with per-instance colour (cyan `#39d0ff` healthy, status colour
  otherwise) + one instanced pick proxy; a soft glow sprite layer only for non-healthy devices
  (keeps the healthy mesh calm).
- **Group labels:** CSS2D captions at sector centroids, muted text.

## 5. Network mesh and connection arcs

- **Area links (15):** great-circle arcs between hub positions, lifted by
  `h = R × (0.08 + 0.25 × angularDistance / π)` (sin profile), 64 samples, `Line2` 2.0 px (3.0 px
  warning/critical), HDR colour so they bloom; unavailable = dashed grey 2 px, no particles.
- **Device links (176):** short arcs (lift 0.02 R) in one `LineSegments2` batch with per-vertex
  colours, 1.25 px; healthy device links at 0.35 alpha so the mesh reads as texture, not noise.
- Colours: traffic `#27c5ff` (healthy links carry traffic colour, as legacy topology), warning
  `#ffad32`, critical `#ff414d`, unavailable `#6d8096`.
- Only links in `state.links` are drawn.

## 5a. Infrastructure platform beneath the globe (DS-06, retained from Design 03)

- **Content:** the 11 existing library GLBs (one per area), unchanged, cloned from the cached
  templates of `AssetLibraryService` (shared geometry and materials with the Infrastructure view;
  no second download, no asset modification), each on the runtime plinth of
  `THREEJS-VISUAL-ARCHITECTURE.md` §9.
- **Placement:** a front arc on the scanner floor (radius R × 1.9, spanning −80°…+80° around the
  globe's base), ordered by the same group sectors as the hubs (edge → security → datacenter →
  apps → campus → wan), so each model sits under its hub's longitude. Data Center at the arc
  centre, scaled 1.15; other models at 0.55 of their Infrastructure-view scale. Deterministic,
  identical in both languages (never mirrored).
- **Status:** plinth status ring and critical beacon exactly as the Infrastructure view (same
  `SceneInput` fields, same shared materials); no other status logic.
- **Connections:** none drawn on the platform. Area links stay on the globe (one representation
  per link). On hover or selection of a model or its hub, a thin vertical **tether** (cyan,
  0.5 alpha, `Line2` 1.5 px) joins the model to its hub on the globe.
- **Interaction:** models are pickable (proxy boxes) and call the same commands as hubs
  (`UIStore.setHovered`, `UIStore.openEntity`); incident focus dims unrelated models like hubs.
- **Labels:** short CSS2D captions (icon + status) below each plinth; full names in the tooltip
  (avoids duplicating the hub labels).
- **Layers menu:** "Infrastructure platform" can be hidden (presentation only, default on).

## 6. Animated data flow

- GPU particles as in the infrastructure view (one instanced draw, curves in a `DataTexture`,
  `uTime`-driven). Direction = link `from → to`.
- Legacy counts and speeds: area links 2 particles (3 when critical), speed 0.17 / 0.10 (warning)
  / 0.26 (critical); device links: deterministic 60 % subset of healthy traffic links + all
  non-healthy links, speed `0.28 + hash × 0.2`. Budget ≤ 600 particles (normal ≈ 140).
- Particles hidden on unavailable links, dimmed (× 0.08) outside an incident focus, stopped with
  reduced motion.

## 7. Normal, warning and critical states

| State | Hub/device | Links | Particles | Extra |
|---|---|---|---|---|
| Healthy | Cyan device, green status ring (low emissive) | Cyan 0.35–0.9 alpha | Normal speed | — |
| Warning | Amber ring/colour, glow sprite | Amber 3 px | 0.10 (slower) | — |
| Critical | Red ring with 1.6 s breathing pulse, glow sprite, red badge on label | Red 3 px | 0.26 (faster), 3 per area link | Beacon column above hub |
| Unavailable | Grey, no emissive, dashed ring | Dashed grey | None | "Unavailable" in label |

Status is always also in text (hub label status icon + tooltip + details panel).

## 8. Threat visualization (cybersecurity)

Rendered **only** from security alerts in the state:

- **Affected entities** (`assetIds`) get a threat marker: shield-alert icon in the label and a
  segmented ring whose colour is the alert severity.
- **Confidence:** `confirmed` → solid ring; `high`/`medium` → dashed ring and the label tag
  "suspected" (legacy confidence keys). Example: `scn-cyber` is critical but `confidence: medium`,
  so it renders as a "suspected" critical threat, never as confirmed.
- **Lifecycle:** `contained`/`resolved` → ring stops pulsing and shows a check/shield glyph
  (e.g. `scn-block`, `a1`: confirmed, contained).
- **Path:** only `pathConnIds` with their `pathKind` (`observed` amber, `failed` red,
  `degraded` amber) as an animated dashed overlay on top of the arc. `scn-block` reports
  `internet → firewall` only, so the path visibly ends at the firewall; nothing beyond it is drawn.
- No attack origins, geographic sources or per-node attack counts are shown (not in the data).

## 9. Incident focus and interactive selection

- **Focus** (`focus.ids`, `areaIds`, `linkIds`): non-related hubs/devices/links dim (hub
  opacities × 0.18–0.35, devices × 0.16, links × 0.12, as legacy); related entities brighten;
  path overlay animates; camera orbits so the centroid of the focused entities faces the camera
  and zooms to fit them into 72 % of the usable rectangle (900 ms, legacy duration). Exit returns
  to the previous view (700 ms).
- **Hover:** proxy raycast (hub spheres, instanced device proxies; devices win over hubs as
  legacy), rAF-throttled; hover ring + tooltip (name, type, status).
- **Selection** (`selectedAssetId`): selected node scales 1.35 with an accent sweep ring;
  directly connected nodes (`connectedIds`) and their links emphasised; a temporary label for a
  selected device (legacy); details panel opens via `UIStore.openEntity`.
- Keyboard and screen-reader equivalents: area list, asset rail (Infrastructure) and details-panel
  chips call the same commands; the canvas exposes a text summary.

## 10. Camera controls

- `PerspectiveCamera` fov 32°, distance fitted to the front-hemisphere node bounds plus the
  infrastructure platform arc within the usable rectangle (iterative fit as legacy `_frameFor`, using measured overlay rectangles).
- `OrbitControls`: damping 0.08, azimuth ± 60°, polar 60°–115°, distance 0.6×–1.5× of the fit
  distance, pan disabled (globe stays centred), zoom speed 0.8. Toolbar: reset, zoom in/out.
- No auto-rotation; no camera motion without user action except focus/exit transitions.

## 11. Performance budget and adaptive quality (Network view)

| Metric | Budget |
|---|---|
| Frame time | p95 ≤ 16.7 ms at 1920 × 1080 (DPR ≤ 1.5); ≥ 30 fps at 2560 × 1440 |
| Draw calls | ≤ 250: globe ≤ 60 (shell, graticule, lattice, rings, floor, hubs batched to instancing, devices 2, links 3, particles 1, overlays) + platform ≤ 190 (11 GLB clones ≈ 180, plinths and rings instanced) |
| Triangles / vertices | ≤ 350 k triangles in total; globe ≤ 150 k vertices (shell 6 k, lattice 5 k points, arcs ≈ 15 × 64 + 176 × 16, devices 142 × 42) |
| Particles | ≤ 600 instances |
| Transparent overdraw | Shell + lattice + floor only; glow sprites only for non-healthy nodes |
| CPU per frame | No per-node JavaScript work; uniforms only (time, emphasis) |
| Rebuild on scenario change | ≤ 30 ms (colours/emphasis via instance attributes, no geometry rebuild) |

**Adaptive quality** (`QualityGovernor`, shared with the Infrastructure view). The tier is chosen
automatically from measured frame time (drop when p95 > 20 ms for 2 s, raise after 10 s below
12 ms; never more than one step per 10 s). The layers menu offers *Auto* (default), *High*,
*Balanced* and *Low* as a presentation-only override for the session (not persisted, no store
change). Monitoring content is identical in every tier; only rendering cost changes.

| Setting | High | Balanced (default start) | Low |
|---|---|---|---|
| DPR cap | min(dpr, 2) | min(dpr, 1.5) | 1.0 |
| Bloom | half-res | half-res | quarter-res or off |
| Lattice points | 5,000 | 3,500 | 2,000 |
| Shell segments | 96 × 64 | 64 × 48 | 48 × 32 |
| Particles | all | all | area links only |
| Platform shadows | contact quads + shadow map | contact quads | contact quads |
| Platform models | GLB clones | GLB clones | GLB clones (labels icon-only) |
| Scanner sweep, twinkle | on | on | off |

The xs layout (< 768 px) starts at *Low*; reduced motion disables sweep, twinkle and particles in
every tier.

## 12. Differences from Design 03

| Design 03 | Proposal | Reason |
|---|---|---|
| Globe with dotted continents | Abstract holographic lattice + graticule | No invented geographic data (DS-06) |
| Nodes spread over the globe incl. far side | Front hemisphere only | Nothing hidden; stable positions |
| Infrastructure models on the platform under the globe | Retained: the 11 existing GLBs on a front arc of plinths, status rings, tether to their hub on hover/selection | DS-06 (approved condition) |
| Placeholder bars and numbers | Not reproduced; real data only | Visual guidance only |
| World map panel with arcs | Not included | No geography |
| Side panels around the globe | The common dashboard layout (same panels in both modes) | One design system; switching mode changes only the stage (legacy rule) |
