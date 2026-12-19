# Visual Acceptance Criteria

Status: **proposal (M3.5)**. Each criterion is measurable and assigned to the milestone that must
meet it. Automated checks use the existing Playwright and Vitest setup (no new dependencies);
contrast is computed in the test from computed styles (WCAG relative-luminance formula). "Owner
review" items are judged side by side with `docs/design-references/design-02.png` / `-03.png`.

Test matrix (unless stated): viewports 1920 × 1080, 1440 × 900, 2560 × 1440; languages AR, EN;
modes Infrastructure, Network; scenarios `normal` and `dbOutage` (incident panel open);
production build.

## 1. Layout and structure

| ID | Criterion | Method | Threshold | Milestone |
|---|---|---|---|---|
| VA-L1 | Region boxes match `DASHBOARD-LAYOUT.md` | `boundingBox()` of header, columns, stage, bottom row | ± 2 px per edge | M4 |
| VA-L2 | No page scroll at ≥ 1280 × 720 | `scrollHeight ≤ innerHeight`, `scrollWidth ≤ innerWidth` | exact | M4 |
| VA-L3 | No overlap between regions or between stage overlays | pairwise rect intersection of cards and overlays | 0 px² | M4 |
| VA-L4 | No clipped text | every text element: `scrollWidth ≤ clientWidth + 1` unless it has an ellipsis + tooltip | 0 violations | M4 |
| VA-L5 | Stage is the largest region | stage area ÷ viewport area | ≥ 35 % (xl, xxl), ≥ 32 % (lg) | M4 |
| VA-L6 | Physical positions per DS-01 | left column x < stage x < right column x in AR and EN | exact | M4 |
| VA-L7 | Smaller screens keep essentials | at 1024 × 768 and 390 × 844: health, incident list/count, stage and language switch present and visible | all present | M4 |

## 2. Design tokens and styling

| ID | Criterion | Method | Threshold | Milestone |
|---|---|---|---|---|
| VA-T1 | Tokens equal the approved values | unit test comparing SCSS maps, CSS custom properties and `theme.ts` | exact | M4 / M6 |
| VA-T2 | No hard-coded colours in component styles | lint script: hex/rgb literals outside `src/styles/tokens` | 0 | M4 |
| VA-T3 | Status colours rendered exactly | computed colour of status indicators per status | exact token value | M4 |
| VA-T4 | Glow budget respected | count of elements with a glow token box-shadow in `normal` | ≤ 3 kinds; 0 glowing text | M4 |
| VA-T5 | Fonts loaded and applied | `document.fonts.check('600 16px Cairo')` (AR) / `Inter` (EN); computed `font-family` starts with the language font | true | M4 |
| VA-T6 | Minimum type size | smallest computed `font-size` of visible text | ≥ 12 px | M4 |

## 3. Accessibility

| ID | Criterion | Method | Threshold | Milestone |
|---|---|---|---|---|
| VA-A1 | Text contrast | computed foreground vs effective background for all visible text | ≥ 4.5:1 (≥ 3:1 large) | M4 |
| VA-A2 | Non-text contrast (control borders, focus ring, status glyphs) | computed | ≥ 3:1 | M4 |
| VA-A3 | Status never colour-only | each status/severity indicator has visible text or an accessible name containing the status | 100 % | M4 |
| VA-A4 | Keyboard reachability | Tab through page: every interactive element focusable with visible focus ring; every area and incident selectable without a pointer | 100 % | M4 / M7 |
| VA-A5 | Escape behaviour | Escape exits focus, then closes panel (M3 rules) | matches `UIStore` tests | M7 |
| VA-A6 | Reduced motion | with `prefers-reduced-motion`: no CSS transition > 120 ms, particles stationary across 2 screenshots 1 s apart, camera moves instant | exact | M4 / M6 |
| VA-A7 | Target size | interactive elements | ≥ 24 × 24 px (≥ 44 px on `pointer: coarse`) | M4 |
| VA-A8 | Canvas alternative | stage has an accessible name and a text summary that changes with mode, selection and focus | present | M6 |

## 4. Localization

| ID | Criterion | Method | Threshold | Milestone |
|---|---|---|---|---|
| VA-I1 | One language at a time | no Arabic script in EN, no Latin words in AR except the allow-list (acronyms, device IDs, units, `EN` switch label) — extends the M3 E2E check | 0 violations | M4 |
| VA-I2 | No raw keys | no visible text matching `^[a-z]+(\.[a-zA-Z0-9]+)+$` | 0 | M4 |
| VA-I3 | Direction correctness | `dir` on `<html>`; text alignment of card titles at the inline start; mirrored icons only from the allow-list | exact | M4 |
| VA-I4 | No language flash at start-up or switch | M3 mutation-log E2E extended to the dashboard and 3D labels | 0 foreign frames | M4 / M6 |
| VA-I5 | Key parity | every new key present in both languages | 100 % | M4 |
| VA-I6 | State kept across language switch | selection, focus, mode, panel unchanged after switching | exact | M4 / M7 |

## 5. Data integrity (no fake values)

| ID | Criterion | Method | Threshold | Milestone |
|---|---|---|---|---|
| VA-D1 | Every displayed value equals its store selector | per widget: rendered text vs `FormatService(selector)` with `SeededSimulation` | 100 % | M4 / M5 |
| VA-D2 | No hard-coded monitoring values | grep templates/components for numeric literals in text and for static data arrays | 0 | M4 |
| VA-D3 | Scenario changes propagate | for all 10 scenarios: health, counts, alerts, KPIs, services, 3D statuses update | 10/10 | M4 / M6 |
| VA-D4 | Simulated data labelled | simulation badge and legend data-mode statement visible while `isSimulated` | always | M4 |
| VA-D5 | 3D statuses match state | for each scenario: colour of each plinth ring/hub ring (read from the scene graph) equals the token of its entity status | 100 % | M6 |
| VA-D6 | Only defined links drawn | scene link count = `links` count per level | exact | M6 |
| VA-D7 | Threat confidence honoured | `scn-cyber` renders a suspected (dashed) marker; `scn-block`/`a1` contained markers | exact | M6 |

## 6. Three.js visuals and performance

Reference machine: the owner's Mac (Apple silicon), Chrome stable, production build, `normal`
scenario, 10 s steady-state measurement after load.

| ID | Criterion | Method | Threshold | Milestone |
|---|---|---|---|---|
| VA-3D1 | Frame time, Infrastructure | `requestAnimationFrame` deltas | p95 ≤ 16.7 ms at 1920 × 1080; p95 ≤ 33 ms at 2560 × 1440 | M6 / M8 |
| VA-3D2 | Frame time, Network | same | same | M6 / M8 |
| VA-3D3 | Draw calls / triangles | `renderer.info.render` | Infra ≤ 250 / ≤ 350 k; Network ≤ 60 / ≤ 150 k | M6 |
| VA-3D4 | Resource lifecycle | 20 mode switches + 10 scenario changes: `renderer.info.memory` geometries/textures back to baseline; JS heap growth | 0 leaked GPU resources; heap ≤ +5 MB | M6 / M8 |
| VA-3D5 | Time to first 3D frame | from shell paint | ≤ 2.5 s (local production build) | M6 |
| VA-3D6 | Label overlap | intersecting label rects at default framing | 0 at all three viewports | M6 |
| VA-3D7 | Framing respects overlays | all area plinths project inside the usable rectangle (stage minus overlays and open panel) | 100 % | M6 |
| VA-3D8 | Incident focus | dimmed entities' rendered luminance ≤ 35 % of normal; focused areas inside the usable rect; transition 850 ± 100 ms (network 900 ± 100) | exact | M6 / M7 |
| VA-3D9 | Bloom selectivity | pixels above luminance 0.9 in a bloom-off vs bloom-on diff are only near emissive sources (mask from emissive layer) | ≥ 95 % | M6 |
| VA-3D10 | Hidden tab / off-screen | render loop paused (no frames for 2 s when hidden) | 0 frames | M6 |
| VA-3D11 | WebGL context loss recovery | `WEBGL_lose_context` lose/restore → scene renders again with the same state | pass | M6 |
| VA-3D12 | Single WebGL context | number of canvases with a WebGL context | 1 | M6 |

## 7. Load and bundle

| ID | Criterion | Threshold | Milestone |
|---|---|---|---|
| VA-B1 | Initial bundle (existing budget) | ≤ 500 kB raw; `three` and `echarts` only in lazy chunks | M4 / M5 / M6 |
| VA-B2 | Shell first paint (local production build) | ≤ 1.5 s, no layout shift > 0.05 CLS after fonts load | M4 |
| VA-B3 | Text fonts (Cairo, Inter) | ≤ 600 kB total WOFF2, `font-display: swap`, preloaded primary weight; icon fonts (≈ 0.71 MB) not render-blocking | M4 (DS-08, DS-11) |

## 8. Owner visual review (qualitative, with checklist)

Side-by-side review of the screenshots against Design 02 (Infrastructure mode) and Design 03
(Network mode), each item answered yes/no by the owner:

1. The 3D stage is the clear focal point; the dashboard feels premium and calm in `normal`.
2. Navy surfaces, cyan identity accent, thin luminous borders and rounded cards match the
   references' identity.
3. Round lit platforms, ring composition, labelled assets and flowing links read like Design 02.
4. The globe, nodes, arcs and particles read like Design 03 without implying geography.
5. A critical incident is the most visible element on screen in `dbOutage`/`cyberThreat`.
6. Arabic and English layouts look equally finished.
7. No element looks like a generic admin template, excessive neon or decoration.
8. Every difference from the references is listed in `README.md` §4 and accepted.

Milestones M4 and M6 each end with this review; M8 repeats it on the final build.
