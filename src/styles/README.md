# `src/styles` — global SCSS

`src/styles.scss` is the single global entry (configured in `angular.json`) and only `@use`s
partials from this folder. Component styles stay in each component's own `.scss` file.

| Partial      | Content                                                                                        |
| ------------ | ---------------------------------------------------------------------------------------------- |
| `_base.scss` | Neutral element defaults (box sizing, margins, full-height root). No colours, fonts or tokens. |

Design tokens, typography, colour palette, spacing and themes are defined only after the Design
System approval milestone (M3.5).
