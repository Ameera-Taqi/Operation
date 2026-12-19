# `visualization/` — 3D scenes and charts

Empty in M1. Visual direction is decided in M3.5; nothing here may be implemented before that
approval.

| Folder        | Responsibility                                                                                                                                                   | Legacy reference                                                                       | Milestone |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------- |
| `engine/`     | Framework-free Three.js 0.170.0 code: renderer lifecycle, Infrastructure View, Live Network Topology, GLB asset loading with procedural fallbacks, path overlays | `infrastructure-view.js`, `network-topology.js`, `asset-factory.js`, `path-overlay.js` | M6        |
| `components/` | Standalone Angular hosts for the engine and for charts (canvas lifecycle, resize, inputs from state)                                                             | —                                                                                      | M5, M6    |
| `services/`   | Rendering coordination (one render loop, visibility/pause handling) and the in-house ECharts directive support over tree-shaken `echarts/core`                   | —                                                                                      | M5, M6    |

Constraints: GLB assets are consumed unchanged (copied from `legacy/assets/models/`, never
regenerated); no decorative or fictional network connections; interactive 3D is never replaced by
static images.
