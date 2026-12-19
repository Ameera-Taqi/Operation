# Implementation Plan (M4 – M9)

Status: **approved (M3.5, 2026-12-20)**. The design specification and decisions DS-01 … DS-18
are approved (`README.md` §5, conditions included). **M4 does not start until the owner's next
instruction.** Each milestone still needs its own explicit approval. Standing constraints apply throughout (no Blender/GLB changes, no legacy
changes, no remote push, no dependency changes or downloads without approval, simulated data
always labelled).

## Prerequisites for M4 (approved 2026-12-20; executed only once M4 is started)

| Item | Status | Size / disk |
|---|---|---|
| DS-08 fonts: download Cairo + Inter WOFF2 (OFL) into `public/assets/fonts/` | Approved | ≈ 0.5 MB |
| DS-11 icons: copy vendored UIcons CSS + WOFF2 fonts from `legacy/vendor/uicons/` (copy, legacy untouched) | Approved, **after the licence gate** in `DESIGN-SYSTEM.md` §6.1 | ≈ 1.0 MB (WOFF2 0.71 MB + CSS 0.31 MB). Subsetting needs a font tool that is not installed (`fontTools` absent) — optional, separate approval |
| Additive contract changes (`COMPONENT-ARCHITECTURE.md` §6): read-only selectors, incident-context selection, `UiState.layers` | Approved, provided they introduce no duplicated business logic | code only |
| Decisions DS-01 … DS-18 | Approved (`README.md` §5) | — |

No new npm packages are needed: `echarts` 6.1.0, `three` 0.170.0 and `@types/three` are already
installed and pinned.

## M4 — Dashboard shell and widgets

1. Tokens: `src/styles/tokens/` (`_primitives`, `_semantic`, `_typography`, `_motion`,
   `_breakpoints`), global base styles, font faces; token equality unit test (VA-T1) and
   hard-coded colour lint (VA-T2).
2. Shared components (`COMPONENT-ARCHITECTURE.md` §3) with unit tests.
3. Domain selectors + store computeds (§6) with unit tests; goldens unchanged.
4. Shell grid with breakpoints xxl/xl/lg/md/sm/xs, logical `start`/`end` areas so the layout
   mirrors in RTL (DS-01); header (navigation, clock, badge, language, user).
5. Widgets without charts: health hero (legend table; donut placeholder ring drawn with CSS
   conic-gradient from the same values until M5), stats, area list, incident feed, incident
   context, recent actions, attack total/delta, services bars, KPI values + states, legend card.
6. Stage container with overlays (mode switcher, toolbar UI, rail, focus chip, scenario selector,
   details panel with full legacy content) and an empty canvas host — no static image.
7. New translation keys in the supplementary file; regenerate; parity tests.
8. Remove the temporary integration harness (D-M3-06); migrate its E2E checks to the dashboard.
9. Tests: unit (components + selectors), E2E for layout (VA-L*), tokens, accessibility (VA-A1–A7),
   localization (VA-I*), data integrity (VA-D1–D4); screenshots at the six viewports × 2 languages.
10. Owner visual review checklist; documentation; dedicated commit.

## M5 — ECharts integration

`OmcChartDirective` (tree-shaken `echarts/core`, lazy-loaded chunk, theme from tokens,
`ResizeObserver`, dispose, reduced motion); charts: traffic area, attack bars, status donut, KPI
gauges. Tests: options derived from selectors (VA-D1), accessibility summaries, bundle (VA-B1),
screenshots.

## M6 — Immersive Three.js integration

1. Copy the 11 library GLBs unchanged to `public/assets/models/library/` with a checksum check
   against `blender/library/glb/` (unused legacy GLBs are not copied).
2. Engine services (`RendererHost`, `PostFxPipeline`, `CameraRig`, `PickingService`, `LabelLayer`,
   `AssetLibraryService`, `QualityGovernor`, `MotionPolicy`), `SceneInputMapper` with unit tests.
3. Infrastructure scene (THREEJS doc §3–§15) with the configurable camera presets; the
   `design02` framing is tuned and validated side by side with Design 02 (VA-3D13).
4. Network globe scene (NETWORK doc §3–§10) with the infrastructure platform beneath the globe
   (§5a) and the adaptive quality tiers (§11).
5. Performance and lifecycle tests (VA-3D1–3D18, VA-L8) on the owner's machine; owner visual review
   against Design 02/03.
6. DS-18 asset reassessment: captures of each asset in the final scene, findings and any
   improvement proposals presented to the owner; no asset file changes without approval.
7. Early **technical spike** (first days of M6): HDR luminance bloom vs layer bloom, tone mapping
   choice, fat-line cost, label declutter — results documented before building the full scenes.

## M7 — Interaction and functional parity

Legacy parity checklist (selection sync across modes and lists, incident focus/exit, Escape,
panel-aware framing, tooltips, rail, scenario switching for all 10 scenarios, language switching
with state kept); E2E per legacy Phase 02/03 validation item; keyboard flows (VA-A4/A5).

## M8 — Full validation and performance testing

Full regression in both languages and three viewports, production-bundle E2E, performance
budgets, memory soak (VA-3D4), contrast and accessibility audit, final owner visual review.
Also closes deferred items: full legacy regression comparison, clean `npm ci`, Playwright browser
installation (each with approval).

## M9 — Final cutover

Production build sign-off, documentation, legacy retained read-only as reference.

## Risks

| Risk | Impact | Mitigation |
|---|---|---|
| 3D performance on integrated GPUs at 2560 × 1440 | Frame drops | Adaptive DPR and bloom tiers; budgets measured in the M6 spike |
| Reference images are 1024 × 576 | Fine details (exact icon shapes, small text) are inferred | Owner review checkpoints in M4 and M6; higher-resolution originals welcome |
| Design 02 widgets without data (DS-05) | Visible difference from the reference | Data-backed replacements approved |
| Globe platform adds ≈ 180 draw calls (DS-06) | Frame time in Network mode | Shared GLB templates, instanced plinths, quality tiers (NETWORK §11) |
| Arabic text length/height in dense cards | Clipping | Layout sized from the longer translation; VA-L4 overflow test |
| GLB look depends on environment lighting (no textures) | Flat appearance | Procedural studio environment + rim light; optional asset improvements (DS-18) |
| Disk space (≈ 9.3 GiB free) | Downloads/screenshots | Fonts ≈ 0.5 MB; screenshots written outside tracked folders unless they are evidence |
| Flaticon licence requires attribution | Compliance | Licence gate before reuse, visible in-app credit, third-party notice (DS-11, DESIGN-SYSTEM §6.1) |

## Deferred and open items carried forward

Production-bundle E2E; full legacy regression; real clean `npm ci`; 16 development-tooling audit
findings (D-M1-03); `legacy-peer-deps` workaround (D-M1-02); Playwright browser in the standard
cache; asset reassessment in M6 and improvements P1–P6 only with approval (DS-18); optional traffic-density binding (THREEJS §11).
