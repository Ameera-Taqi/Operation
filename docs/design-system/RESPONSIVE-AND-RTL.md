# Responsive Behaviour, Arabic RTL and English LTR

Status: **approved (M3.5, 2026-12-20)**. Preserves the M3 behaviour: Arabic default, `omc.lang` persistence,
pre-paint `lang`/`dir`, synchronous re-render before the direction changes, `FormatService`
formatting with Latin digits, one language at a time.

## 1. Breakpoints

| Name | Width | UI scale | Layout |
|---|---|---|---|
| xxl | ≥ 2200 | 1.25 | Full dashboard, wide columns (2560 × 1440 spec) |
| xl | 1600–2199 | 1.0 | Full dashboard (1920 × 1080 baseline) |
| lg | 1280–1599 | 0.9375 | Full dashboard, compact (1440 × 900 spec); legend moves into the stage |
| md | 1024–1279 | 0.875 | Health strip + stage + incidents drawer; analytics below (page scrolls) |
| sm | 768–1023 | 0.875 | Single column, navigation in a menu |
| xs | < 768 | 0.875 | Monitoring-only stack |

Height rules: below 720 px tall the bottom row moves below the fold (page scrolls) at any width;
the stage keeps a minimum height of 420 px (md and up) / 360 px (sm, xs).

## 2. Smaller screens without losing essential monitoring

| Function | lg | md | sm | xs |
|---|---|---|---|---|
| Overall health + health % | Hero card | Health strip | Health strip | Hero (first) |
| Open incidents with severity | Feed (4) | Drawer + header badge | Inline list | Inline list (first after health) |
| Incident details / focus | Panel in stage | Panel in stage (overlay full stage width if < 820 px) | Full-width sheet | Full-screen sheet |
| 3D stage, both modes | Yes | Yes | Yes (16:10) | Yes, reduced quality tier |
| Asset rail | Yes | Yes | Replaced by area list | Area list |
| KPIs, services | Bottom row | Below stage (2 × 2) | Stacked | Stacked |
| Traffic, attacks | Bottom row | Below stage | Stacked | Stacked (collapsed by default) |
| Scenario selector | Stage | Stage | Stage | In menu |
| Language switch, simulation badge | Header | Header | Header | Header |

Touch: targets ≥ 44 px on touch devices (`pointer: coarse`); orbit with one finger, zoom with
pinch, tap = select, long-press = tooltip. The 3D view is never replaced by a static image.

## 3. Direction model (decision DS-01)

| Element | Arabic (RTL) | English (LTR) |
|---|---|---|
| `<html>` | `lang="ar" dir="rtl"` | `lang="en" dir="ltr"` |
| Header | Brand right → navigation → actions left | Brand left → navigation → actions right |
| Navigation item order | Reading order (Dashboard first, at the right) | Dashboard first, at the left |
| Start column (health, stats, areas) | Right (inline-start) | Left (inline-start) |
| End column (incidents, context, actions) | Left (inline-end) | Right (inline-end) |
| Bottom card order | Traffic first at the right, legend last at the left | Traffic first at the left |
| Inside cards | Title + icon at the right, values at the left, rows read right → left | Mirror image |
| Progress/availability bars | Fill from the right | Fill from the left |
| Gauges, donut | Not mirrored (clockwise) | Same |
| Chart time axes | Left → right (DS-16) | Left → right |
| Stage overlays (rail inline-start, tools and details panel inline-end) | Rail right; tools and details panel left | Rail left; tools and details panel right |
| Focus chip, simulation badge, scenario selector | Inline-start corners | Inline-start corners |
| 3D scenes (camera, positions, globe sectors, particle directions) | **Never mirrored** | Same scene |
| 3D labels | RTL text inside the pill | LTR |
| Details panel content | RTL; close button at the start (left) | LTR; close at the right |
| Tooltips | Prefer opening towards the inline end | Same rule |
| Directional icons (arrows, chevrons, path arrow, external link) | Mirrored | Normal |
| Status, entity, media icons | Not mirrored | Not mirrored |
| Keyboard arrows in segmented controls/lists | ← moves to the next item in reading order | → next |

DS-01 (approved 2026-12-20) mirrors the dashboard layout and never the 3D scene. This supersedes
the earlier standing rule "panel physical positions do not mirror between languages". The 3D
canvas is a single element in the stage; mirroring the DOM around it does not transform it, and
the camera fit uses the measured (mirrored) overlay rectangles.

## 4. Implementation rules (M4)

- CSS logical properties only (`margin-inline-start`, `inset-inline-end`, `padding-block`,
  `border-start-start-radius`, `text-align: start`). Grid areas are named `start`/`end`, so no
  RTL-specific template exists. Physical properties are not used for layout; the only
  physical-direction exceptions are chart time axes (DS-16), clockwise gauges and the 3D canvas.
- The 3D canvas and its WebGL content are never transformed (`scaleX(-1)` or similar is
  forbidden on the stage, canvas or label layer).
- Icons that must mirror use `IconComponent [mirrorInRtl]` (`transform: scaleX(-1)` under
  `:dir(rtl)`).
- Numbers, percentages, times, IDs and units: `FormatService`; wrapped in `<bdi>` or
  `unicode-bidi: isolate` so they never reorder neighbouring text (legacy `dir="ltr"` spans).
- Mixed-direction strings are not composed by concatenation; full sentences come from translation
  keys with parameters.
- Canvas/ECharts: text drawn inside charts uses the active font and direction; tooltips follow the
  document direction.

## 5. Typography per language

| Aspect | Arabic (Cairo) | English (Inter) |
|---|---|---|
| Line height factor | × 1.12 (taller ascenders/descenders) | × 1.0 |
| Weights | 400 body, 600 titles, 700 app title; never 300 | 400 / 500 / 600 / 700 |
| Letter-spacing | Never (breaks joining) | 0.04 em allowed for captions |
| Case | n/a | No all-caps body text; captions may be uppercase |
| Truncation | Ellipsis at the inline end (left); full text in tooltip | Ellipsis at the right |
| Text length | Widths differ per string between the two languages; layouts are sized from the longer of the two translations of each key (measured in M4) and validated in both languages | same |
| Digits | Latin (`ar-SA-u-nu-latn`, M3) in Inter numeric font | Latin |

## 6. One language at a time

- Every visible string comes from the active language's table; acronyms (VPN, IDS/IPS, ERP, IP),
  device IDs (`DB-01`) and units are language-neutral and allow-listed in tests.
- The language switch labels (`عربي` / `EN`) are the only intentional exception (each labelled in
  its own language with a `lang` attribute, as legacy).
- No bilingual subtitles, no fallback to the other language (M3 D-M3-03).
- Language switching keeps state: selection, focus, mode, panel and camera stay; 3D labels and
  chart texts re-render in the same frame as the DOM (M3 synchronous tick).

## 7. Verification

Playwright screenshots for each of AR and EN at 1920 × 1080, 1440 × 900, 2560 × 1440, 1280 × 720,
1024 × 768 and 390 × 844, in Infrastructure and Network modes, normal and `dbOutage`
(incident panel open); automated checks listed in `VISUAL-ACCEPTANCE-CRITERIA.md` (direction,
foreign script, overflow, overlap, contrast).
