# `visualization/` — 3D scenes and charts

Visual direction: `docs/design-system/` (M3.5). M5 charts live in `shared/charts/`. M6.1 added the
Three.js engine foundation (`docs/migration/m6.1/README.md`): pure modules in `engine/` (scene-input
mapper, framing, camera presets, quality governor, motion policy, declutter — no `three` imports)
and WebGL services in `engine/webgl/`, loaded only through the dynamic import in
`components/scene-viewport.ts`. Camera values live only in `engine/config/camera-presets.ts`.

| Folder        | Responsibility                                                                                                                                                   | Legacy reference                                                                       | Milestone |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------- |
| `engine/`     | Framework-free Three.js 0.170.0 code: renderer lifecycle, Infrastructure View, Live Network Topology, GLB asset loading with procedural fallbacks, path overlays | `infrastructure-view.js`, `network-topology.js`, `asset-factory.js`, `path-overlay.js` | M6        |
| `components/` | Standalone Angular hosts for the engine and for charts (canvas lifecycle, resize, inputs from state)                                                             | —                                                                                      | M5, M6    |
| `services/`   | Rendering coordination (one render loop, visibility/pause handling) and the in-house ECharts directive support over tree-shaken `echarts/core`                   | —                                                                                      | M5, M6    |

Constraints: GLB assets are consumed unchanged (the 11 library files copied from
`blender/library/glb/` — byte-identical to `legacy/assets/models/library/` — to
`public/assets/models/library/`, verified by `npm run assets:check`, never regenerated); no decorative or fictional network connections; interactive 3D is never replaced by
static images.
