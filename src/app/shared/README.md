# `shared/` — reusable UI building blocks

Empty in M1. Content follows the approved Design System (M3.5) and is built from M4 onwards.

| Folder        | Responsibility                                                                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/` | Presentational standalone components (cards, panels, badges, status indicators, icon wrappers). Inputs and outputs only; no provider or store access. |
| `directives/` | Reusable attribute directives (for example tooltips, direction-aware layout helpers).                                                                 |
| `pipes/`      | Pure formatting pipes (numbers, units, durations, status labels).                                                                                     |
| `charts/`     | M5: `[omcChart]` directive, lazy tree-shaken ECharts runtime (the only ECharts import), chart theme and option types, reduced-motion and UI-scale signals. |

Status semantics apply everywhere: colour is never the only signal (labels and icons are always
present).
