# Design System — Operations Monitoring Center

Status: **approved (M3.5, 2026-12-20); implemented in M4** (`src/styles/tokens/`, pending owner
approval of M4). Values marked *legacy* are carried over unchanged from
`legacy/styles/tokens.css` or the domain; values marked *ref* were measured from Design 02/03.

## 1. Principles

1. **Light means meaning.** Glow, saturation and motion are spent only on status, selection and
   activity. Decoration without an operational purpose is not added.
2. **Status is never colour alone.** Every status shows an icon and a text label; colour is the
   third channel (standing constraint).
3. **One source of truth.** Every number, status and incident on screen comes from
   `MonitoringStore`; nothing is hard-coded in templates or styles.
4. **Equal languages.** Arabic and English layouts are designed and tested with the same care; one
   language at a time.
5. **Calm by default, loud on incident.** Normal operations look quiet; a critical incident is the
   brightest thing on screen.
6. **The 3D stage is the hero.** Cards frame the stage; they do not compete with it.

## 2. Colour

### 2.1 Surfaces (navy ramp)

| Token | Value | Use | Source |
|---|---|---|---|
| `--omc-bg-canvas` | `#02070f` | 3D stage clear colour, deepest layer | ref (`#000812`) |
| `--omc-bg-app` | `#050d18` | Page background, gutters | legacy `#030d19`, ref |
| `--omc-surface-1` | `#0a1828` | Cards and panels | legacy `#071b2d` → slightly lifted for contrast with the canvas |
| `--omc-surface-2` | `#0f2136` | Rows, inputs, tiles inside cards | legacy `#0b2238` |
| `--omc-surface-3` | `#142a42` | Hover and pressed rows, selected tabs | new |
| `--omc-surface-overlay` | `rgba(6, 16, 28, 0.84)` | Overlays floating over the 3D stage (with blur) | new |
| `--omc-surface-scrim` | `rgba(2, 7, 15, 0.6)` | Behind drawers on small screens | new |

### 2.2 Accent palette

| Token | Value | Use |
|---|---|---|
| `--omc-cyan-500` | `#27c5ff` | Identity accent, normal traffic, focus ring, active navigation (legacy; ref `#28caf0`) |
| `--omc-cyan-300` | `#7fdcff` | Accent text on tinted backgrounds, hover of accent elements |
| `--omc-cyan-900` | `#06324a` | Accent tint backgrounds (selected tab, active segment) |
| `--omc-blue-500` | `#087fd8` | Filled primary surfaces only (not text: 4.29:1 on surface-1) (legacy) |
| `--omc-blue-400` | `#3d9bff` | Blue used as text or icon (6.24:1 on surface-1) |
| `--omc-teal-400` | `#27e2c5` | Holographic accent, Network mode only (ref D03) |
| `--omc-violet-400` | `#8b6cff` | Second chart series (inbound traffic) (legacy) |

### 2.3 Semantic status colours

The four status values are the domain's `OperationalStatus`. Hex values stay identical to the
domain's `KPI_STATUS_COLOR` (golden-tested) — decision DS-12.

| Status | Base (fills, 3D, icons) | Text variant (≥ 4.5:1 on all surfaces) | Tint (badge/row background) | Icon |
|---|---|---|---|---|
| healthy | `#35db65` | `#35db65` (7.97–10.65:1) | `#0b2416` | check-circle |
| warning | `#ffad32` | `#ffad32` (7.83–10.47:1) | `#2a1d0a` | triangle-warning |
| critical | `#ff414d` | `#ff6b74` (5.28–7.06:1) | `#2a0f17` | cross-circle / exclamation |
| unavailable | `#6d8096` | `#8b9db1` (5.25–7.01:1) | `#17202b` | ban / plug-disconnected |

Additional semantic colours (legacy semantics): **traffic** = `--omc-cyan-500`; **incident path** =
the severity colour of the incident, dashed; **dimmed** = 25 % of base luminance; **simulated** =
`--omc-cyan-300` on `--omc-cyan-900`.

Incident severity reuses the status palette (`Severity = OperationalStatus`); a `healthy`
severity is shown as **info / recovery**. Lifecycle (`active`, `investigating`, `monitoring`,
`contained`, `resolved`) and detection confidence (`confirmed`, `high`, `medium`) use neutral tags
so they are never confused with severity (standing constraint).

### 2.4 Text

| Token | Value | Contrast on surface-1 / surface-3 | Use |
|---|---|---|---|
| `--omc-text-primary` | `#eef4fb` | 16.15 / 13.18 | Headings, values |
| `--omc-text-secondary` | `#b4c6d8` | 10.23 / 8.34 | Body, labels |
| `--omc-text-muted` | `#8ea4ba` | 6.96 / 5.67 | Captions, timestamps, axis labels |
| `--omc-text-disabled` | `#5f748a` | 3.71 / 3.02 | Disabled controls only (exempt) |
| `--omc-text-inverse` | `#050d18` | — | Text on solid status/accent fills (5.68:1 on critical, ≥ 9.7:1 on others) |

### 2.5 Borders

| Token | Value | Use |
|---|---|---|
| `--omc-border-subtle` | `#16304a` | Dividers inside cards |
| `--omc-border-default` | `#1c3a57` | Card outlines (decorative, 1.53:1) |
| `--omc-border-control` | `#3d7099` | Interactive control boundaries (3.39:1 on surface-1, ≥ 3:1 WCAG 1.4.11) |
| `--omc-border-accent` | `rgba(39, 197, 255, 0.45)` | Card luminous top edge, active segment |
| `--omc-border-focus` | `#27c5ff` | Keyboard focus ring (9.76:1) |

## 3. Typography

| Token | Value |
|---|---|
| `--omc-font-ar` | `"Cairo", "Segoe UI", Tahoma, sans-serif` (legacy) |
| `--omc-font-en` | `"Inter", "Segoe UI", system-ui, sans-serif` (legacy) |
| `--omc-font-numeric` | `"Inter", "Cairo", sans-serif` with `font-variant-numeric: tabular-nums` — numbers in both languages (Latin digits, `ar-SA-u-nu-latn` as in M3) |
| `--omc-font-ui` | `var(--omc-font-ar)` when `html[lang=ar]`, `var(--omc-font-en)` when `html[lang=en]` |

Fonts are self-hosted WOFF2 subsets (Arabic + Latin for Cairo; Latin for Inter), weights 400, 500,
600, 700, `font-display: swap` with metric-compatible fallbacks — decision DS-08.

### 3.1 Type scale (1920 × 1080 baseline; `--omc-ui-scale` multiplies all sizes, see §11)

| Token | Size / line height EN | Line height AR | Weight | Use |
|---|---|---|---|---|
| `--omc-type-caption` | 12 / 16 | 18 | 500 | Tags, axis labels, timestamps (minimum size) |
| `--omc-type-body-sm` | 13 / 18 | 20 | 400 | Secondary rows, descriptions |
| `--omc-type-body` | 14 / 20 | 22 | 400 | Standard content |
| `--omc-type-label` | 14 / 20 | 22 | 500 | Row labels, buttons, navigation |
| `--omc-type-title-sm` | 16 / 22 | 24 | 600 | Card titles |
| `--omc-type-title` | 18 / 24 | 28 | 600 | Details-panel title, hero status |
| `--omc-type-app-title` | 20 / 26 | 30 | 700 | Application title |
| `--omc-type-metric` | 22 / 26 | 26 | 600 | Row values, stat tiles (numeric font) |
| `--omc-type-kpi` | 28 / 32 | 32 | 600 | KPI gauge values, attack total (numeric font) |
| `--omc-type-hero` | 36 / 40 | 40 | 700 | Health percentage in the donut (numeric font) |

Rules: Arabic text is never letter-spaced and never uses all caps; English overlines/captions may
use `letter-spacing: 0.04em`. Minimum rendered size 12 px at every breakpoint. Numbers inside
Arabic text are isolated (`<bdi dir="ltr">` or `unicode-bidi: isolate`), as legacy.

## 4. Spacing, grid, radius

- **Spacing scale (4 px base):** `--omc-space-0: 0`, `-1: 2px`, `-2: 4px`, `-3: 6px`, `-4: 8px`,
  `-5: 12px`, `-6: 16px`, `-7: 20px`, `-8: 24px`, `-9: 32px`, `-10: 40px`, `-11: 48px`.
- **Card padding:** 16 px (xl), 12 px (lg and below); header-to-content 12 px; row gap 8 px.
- **Page grid:** CSS grid with named areas (`header`, `left`, `stage`, `right`, `bottom`); fixed
  column widths per breakpoint and a fluid stage — exact values in `DASHBOARD-LAYOUT.md`.
- **Bottom row:** 5 (xl/xxl) or 4 (lg) tracks with fractional widths.
- **Radius:** `--omc-radius-xs: 4px` (tags, badges), `-sm: 6px` (buttons, rows, inputs),
  `-md: 10px` (cards), `-lg: 14px` (stage frame, details panel), `-pill: 999px` (chips, segmented).

## 5. Borders, shadows, glow, translucency

| Token | Value | Use |
|---|---|---|
| `--omc-elevation-1` | `0 1px 0 rgba(255,255,255,0.03) inset, 0 8px 24px rgba(0,0,0,0.35)` | Cards |
| `--omc-elevation-2` | `0 16px 40px rgba(0,0,0,0.5)` | Overlays, details panel, tooltips |
| `--omc-card-edge` | `linear-gradient(90deg, transparent, var(--omc-border-accent), transparent)` 1 px top edge | Luminous card edge (D02/D03), cards only |
| `--omc-glow-accent` | `0 0 0 1px rgba(39,197,255,0.35), 0 0 16px rgba(39,197,255,0.18)` | Active nav item, active segment, selected entity row |
| `--omc-glow-critical` | `0 0 0 1px rgba(255,65,77,0.45), 0 0 18px rgba(255,65,77,0.22)` | Active critical incident row, critical KPI |
| `--omc-glow-healthy` | `0 0 12px rgba(53,219,101,0.22)` | Health hero icon in healthy state only |
| `--omc-blur-overlay` | `blur(12px) saturate(120%)` | Stage overlays and details panel only |

**Glow budget:** at most three kinds of glowing element at once — the active navigation item, the
selected entity, and critical activity. Glow alpha never exceeds 0.45. Text never glows (no
`text-shadow` except a 1 px dark halo for 3D labels). Translucency/blur only on elements floating
over the 3D stage; cards are opaque. If `backdrop-filter` is unsupported the overlay falls back to
`--omc-surface-1` at 0.96 opacity.

## 6. Iconography

- **Set:** Flaticon UIcons 3.3.1 (vendored in legacy; attribution required) — regular-rounded
  (`fi-rr-*`) for navigation and controls, solid-rounded (`fi-sr-*`) for status and entity type
  (decision DS-11). Mappings reuse the legacy `icons.js` tables (type, device and status icons).
  Reuse is subject to the licence gate in §6.1.

### 6.1 Icon licensing and attribution (DS-11 condition)

Verified on 2026-12-20 from the vendored files (read-only):

| Source | Finding |
|---|---|
| `legacy/vendor/uicons/README.txt` | "Flaticon UIcons v3.3.1 (@flaticon/flaticon-uicons) … Icons: "Uicons by Flaticon" – https://www.flaticon.com/uicons … Free use requires attribution to Flaticon (see LICENSE)." |
| `legacy/vendor/uicons/LICENSE` (Flaticon License) | Free use is allowed when the content is credited to Flaticon (and the collaborator, as stated by Flaticon); without credit a Premium Subscription is needed. Not allowed: items made for resale in which the icons are the main element. Full terms at freepikcompany.com/legal#nav-flaticon |
| `legacy/README.md` | Credit shown in the visualization help tooltip |
| Angular app (M2/M3) | `viz.help` in `public/assets/i18n/{ar,en}.json` already contains the credit ("Icons: Uicons by Flaticon" / "الأيقونات: Uicons من Flaticon") |

Assessment: the dashboard is an internal monitoring tool in which icons are supporting elements,
not the main element of a resold item, so free use with credit fits the vendored terms.

Gate before copying the icon files in M4 (no copy happens until all are true):

1. Re-check the current terms at the Flaticon licence URL; if they differ from the vendored
   `LICENSE`, stop and report to the owner.
2. Copy `LICENSE` and `README.txt` alongside the fonts and CSS (unchanged) into
   `public/assets/icons/uicons/`.
3. Keep a visible in-app credit: the existing `viz.help` text, plus a "Uicons by Flaticon" link
   in the help popover.
4. Add a `THIRD-PARTY-NOTICES.md` entry (name, version, source, licence, attribution text).
5. Acceptance: VA-I7 (attribution visible in both languages; licence files present).

**Gate record (M4, 2026-12-20): passed.** (1) Terms at <https://www.flaticon.com/legal> re-checked
online: free use with credit, collaborator credit and the resale clause match the vendored
`LICENSE`; the website operator is now named Magnific AI, S.L.U. (2) `LICENSE`, `README.txt`, CSS
and WOFF2 copied byte-identical to `public/assets/icons/uicons/`. (3) "Uicons by Flaticon" link in
the visualization help popover, Arabic and English. (4) `THIRD-PARTY-NOTICES.md` added. (5) VA-I7
checked by `e2e/dashboard-layout.e2e.ts`.

If any step fails, the alternative (a different icon set) is brought back to the owner; it is a
new dependency and needs approval.
- **Sizes:** 14 (inline tags), 16 (rows, buttons), 20 (card titles, navigation), 24 (stage
  controls, rail), 32 (health hero, details header tile).
- **Icon tiles:** entity and incident icons sit in 32 × 32 rounded tiles (`--omc-radius-sm`) tinted
  with the status tint and outlined with the status base colour at 40 % (D02 incident feed).
- **Direction:** arrows, chevrons, "external link" and path arrows mirror in RTL; status, entity and
  media icons never mirror.

## 7. Controls

| Control | Spec |
|---|---|
| Navigation tab | Height 44 (xl); icon 20 above or beside label; active: `--omc-cyan-900` fill, `--omc-glow-accent`, 2 px accent underline; hover: `--omc-surface-3`; unavailable items: muted text + "not available yet" tooltip, still focusable |
| Segmented control (mode switcher) | Pill, height 36; segments with icon + label; active segment `--omc-cyan-900` + accent border; arrow keys move between segments (mirrored in RTL) |
| Icon button (stage tools) | 36 × 36 (min target 24 × 24 per WCAG 2.5.8; preferred 36), `--omc-surface-overlay` + blur, `--omc-border-control`; tooltip with label and shortcut |
| Text button | Height 32; primary (accent fill, inverse text), secondary (outline control border), ghost (text only) |
| Select (scenario) | Height 32, `--omc-surface-2`, control border, chevron mirrors |
| Language switch | Two-segment pill: `عربي` / `EN`, each in its own language (`lang` attribute) as legacy |
| Focus ring | `outline: 2px solid var(--omc-border-focus); outline-offset: 2px` on every interactive element, including 3D-related buttons |

States for every control: default, hover, pressed, focus-visible, selected, disabled.

## 8. Status indicators and severity badges

- **Status indicator** (`omc-status`): icon + text label in the status text colour; variants
  `dot` (8 px dot + label, dense lists), `icon` (icon + label), `badge` (tinted pill).
- **Severity badge:** tinted pill, `--omc-radius-xs`, caption type; critical/warning/info/
  unavailable; critical badge uses tint background with `#ff6b74` text (not white on red: 3.43:1).
- **Lifecycle tag** (active, investigating, monitoring, contained, resolved): neutral outline tag.
- **Confidence tag:** `confirmed` solid neutral tag with check; `high`/`medium` dashed outline
  labelled "suspected …" (legacy keys) — a suspected threat never looks confirmed.
- **Freshness / data-quality flags:** `stale`, `missing`, `unavailable`, `simulated` tags as in the
  legacy details panel.

## 9. Cards, panels, tooltips, details panel

- **Card:** `--omc-surface-1`, `--omc-border-default`, `--omc-radius-md`, `--omc-elevation-1`, luminous
  top edge; header 40 px (title-sm + 20 px icon at start, help button at end); body scrolls
  internally when needed — the page never scrolls at ≥ 1280 × 720.
- **Card variants:** `default`, `alert` (critical tint edge when the card's subject is critical),
  `compact` (12 px padding, 32 px header).
- **Tooltip:** single overlay instance; `--omc-surface-overlay` + blur, `--omc-elevation-2`, max
  width 280, caption/body-sm text; appears after 300 ms hover or immediately on keyboard focus;
  dismisses on Escape; never covers the hovered element; repositions inside the viewport and
  outside the open details panel (legacy rule).
- **Details panel:** floats inside the stage at its inline-end edge, width 380 (xl) / 340 (lg)
  / 440 (xxl), full stage height minus 16 px insets; `--omc-surface-overlay` + blur,
  `--omc-radius-lg`; sticky header (icon tile, title, subtitle, close); sections with 14 px titled
  dividers; independently scrollable body; footer actions (admin link, exit focus). Opening it
  re-frames the camera so the subject stays visible (legacy panel-aware framing).

## 10. Charts (ECharts theme, M5)

| Element | Spec |
|---|---|
| Background | transparent (card surface shows through) |
| Grid lines | `rgba(163,184,204,0.12)` dashed 3/4; zero line `rgba(163,184,204,0.3)` solid (legacy) |
| Axis labels | caption type, `--omc-text-muted`, numeric font |
| Series | traffic outbound `--omc-cyan-500`, inbound `--omc-violet-400`; areas with 0.20–0.26 alpha vertical gradient (legacy) |
| Bars | attack bars `--omc-cyan-500` → 0.35 alpha gradient; 2 px radius; current hour emphasised |
| Gauges | 270° arc, 6 px track `rgba(255,255,255,0.08)`, value arc in the KPI status colour, value in `--omc-type-kpi` |
| Donut | 10 px ring, status colours in fixed order healthy → warning → critical → unavailable, 2 px gaps, centre value `--omc-type-hero` |
| Tooltips | same as §9 tooltip; values formatted by `FormatService` |
| Motion | initial draw 400 ms, updates 250 ms, none with reduced motion |
| Accessibility | each chart has an accessible name and a text summary (legacy `aria-label` pattern) |
| Direction | chart hosts are `dir="ltr"` in both languages (DS-16); tooltips follow the language |

Implemented in M5 (`src/app/shared/charts/`, D-M5-01 … 08). Deviations: the gauge value scales to
the gauge size (container units, max `24px × --omc-ui-scale`) instead of the fixed KPI type so it
stays inside the arc on smaller desktops; axis text is the caption size with its 12 px floor.

## 11. Motion

| Token | Value | Use |
|---|---|---|
| `--omc-duration-instant` | `0ms` | Reduced motion |
| `--omc-duration-fast` | `120ms` | Hover, press, focus |
| `--omc-duration-base` | `200ms` | Tabs, chips, tooltips |
| `--omc-duration-slow` | `320ms` | Panels, drawers |
| `--omc-duration-camera-focus` | `850ms` | Incident focus (legacy infrastructure; network 900 ms) |
| `--omc-duration-camera-reset` | `650ms` | Reset view (legacy; network 700 ms) |
| `--omc-duration-camera-pan` | `550ms` | Panel-aware pan (legacy) |
| `--omc-duration-pulse` | `1600ms` | Critical beacon / critical row pulse |
| `--omc-ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | UI transitions |
| `--omc-ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | Closing |
| `--omc-ease-camera` | ease-in-out cubic (legacy) | Camera tweens |

`prefers-reduced-motion: reduce` → all durations 0 except opacity fades ≤ 120 ms; no pulses; 3D
particles stop (links stay drawn); camera moves are instant. Nothing flashes more than 3 times per
second.

## 12. Accessibility targets

- WCAG 2.2 AA: text ≥ 4.5:1 (≥ 3:1 for ≥ 24 px or ≥ 18.66 px bold); non-text UI and focus
  indicators ≥ 3:1. All proposed text tokens meet this (contrast table in §2).
- Status/severity: icon + label + colour, never colour alone.
- Every 3D entity is reachable without the canvas: asset rail, infrastructure area list, incident
  feed and details-panel chips call the same store commands as a 3D click.
- Keyboard: Tab order follows reading order of the active language; Escape exits focus and closes
  panels (M3 `UIStore.escape`); arrow keys in segmented controls and lists.
- Live regions: new critical incidents announced politely once; the 3D canvas has
  `role="img"` + a text summary of the current mode, focus and selection.
- Target size ≥ 24 × 24 px (preferred 32–36).
- Reduced motion honoured in UI and 3D.

## 13. Proposed tokens (documentation only — not created in M3.5)

Planned files for M4: `src/styles/tokens/_primitives.scss`, `_semantic.scss`, `_typography.scss`,
`_motion.scss`, `_breakpoints.scss`, emitted as CSS custom properties on `:root`.

```scss
// _primitives.scss — raw palette (Sass map, not used directly by components)
$omc-palette: (
  'navy-950': #02070f, 'navy-900': #050d18, 'navy-850': #0a1828, 'navy-800': #0f2136,
  'navy-750': #142a42, 'navy-600': #1c3a57, 'navy-500': #3d7099,
  'cyan-300': #7fdcff, 'cyan-500': #27c5ff, 'cyan-900': #06324a,
  'blue-400': #3d9bff, 'blue-500': #087fd8, 'teal-400': #27e2c5, 'violet-400': #8b6cff,
  'green-500': #35db65, 'amber-500': #ffad32, 'red-500': #ff414d, 'red-400': #ff6b74,
  'slate-500': #6d8096, 'slate-400': #8b9db1,
  'white-100': #eef4fb, 'slate-200': #b4c6d8, 'slate-300': #8ea4ba, 'slate-600': #5f748a,
);

$omc-status: (
  healthy:     (base: #35db65, text: #35db65, tint: #0b2416),
  warning:     (base: #ffad32, text: #ffad32, tint: #2a1d0a),
  critical:    (base: #ff414d, text: #ff6b74, tint: #2a0f17),
  unavailable: (base: #6d8096, text: #8b9db1, tint: #17202b),
);

$omc-breakpoints: (sm: 768px, md: 1024px, lg: 1280px, xl: 1600px, xxl: 2200px);

@mixin omc-up($bp) { @media (min-width: map-get($omc-breakpoints, $bp)) { @content; } }
@mixin omc-reduced-motion { @media (prefers-reduced-motion: reduce) { @content; } }
```

```css
/* _semantic.scss output — CSS custom properties consumed by components */
:root {
  color-scheme: dark;
  --omc-ui-scale: 1;

  --omc-bg-canvas: #02070f;
  --omc-bg-app: #050d18;
  --omc-surface-1: #0a1828;
  --omc-surface-2: #0f2136;
  --omc-surface-3: #142a42;
  --omc-surface-overlay: rgb(6 16 28 / 0.84);
  --omc-surface-scrim: rgb(2 7 15 / 0.6);

  --omc-border-subtle: #16304a;
  --omc-border-default: #1c3a57;
  --omc-border-control: #3d7099;
  --omc-border-accent: rgb(39 197 255 / 0.45);
  --omc-border-focus: #27c5ff;

  --omc-text-primary: #eef4fb;
  --omc-text-secondary: #b4c6d8;
  --omc-text-muted: #8ea4ba;
  --omc-text-disabled: #5f748a;
  --omc-text-inverse: #050d18;

  --omc-accent: #27c5ff;
  --omc-accent-strong: #7fdcff;
  --omc-accent-tint: #06324a;
  --omc-primary-fill: #087fd8;
  --omc-primary-text: #3d9bff;
  --omc-holo: #27e2c5;
  --omc-traffic: #27c5ff;
  --omc-series-2: #8b6cff;

  --omc-status-healthy: #35db65;       --omc-status-healthy-text: #35db65;       --omc-status-healthy-tint: #0b2416;
  --omc-status-warning: #ffad32;       --omc-status-warning-text: #ffad32;       --omc-status-warning-tint: #2a1d0a;
  --omc-status-critical: #ff414d;      --omc-status-critical-text: #ff6b74;      --omc-status-critical-tint: #2a0f17;
  --omc-status-unavailable: #6d8096;   --omc-status-unavailable-text: #8b9db1;   --omc-status-unavailable-tint: #17202b;

  --omc-font-ar: "Cairo", "Segoe UI", Tahoma, sans-serif;
  --omc-font-en: "Inter", "Segoe UI", system-ui, sans-serif;
  --omc-font-numeric: "Inter", "Cairo", sans-serif;
  --omc-font-ui: var(--omc-font-ar);

  --omc-fs-caption: calc(12px * var(--omc-ui-scale));
  --omc-fs-body-sm: calc(13px * var(--omc-ui-scale));
  --omc-fs-body: calc(14px * var(--omc-ui-scale));
  --omc-fs-title-sm: calc(16px * var(--omc-ui-scale));
  --omc-fs-title: calc(18px * var(--omc-ui-scale));
  --omc-fs-app-title: calc(20px * var(--omc-ui-scale));
  --omc-fs-metric: calc(22px * var(--omc-ui-scale));
  --omc-fs-kpi: calc(28px * var(--omc-ui-scale));
  --omc-fs-hero: calc(36px * var(--omc-ui-scale));
  --omc-lh-factor: 1;               /* EN; AR overrides */

  --omc-space-1: 2px;  --omc-space-2: 4px;  --omc-space-3: 6px;  --omc-space-4: 8px;
  --omc-space-5: 12px; --omc-space-6: 16px; --omc-space-7: 20px; --omc-space-8: 24px;
  --omc-space-9: 32px; --omc-space-10: 40px; --omc-space-11: 48px;

  --omc-radius-xs: 4px; --omc-radius-sm: 6px; --omc-radius-md: 10px;
  --omc-radius-lg: 14px; --omc-radius-pill: 999px;

  --omc-elevation-1: inset 0 1px 0 rgb(255 255 255 / 0.03), 0 8px 24px rgb(0 0 0 / 0.35);
  --omc-elevation-2: 0 16px 40px rgb(0 0 0 / 0.5);
  --omc-glow-accent: 0 0 0 1px rgb(39 197 255 / 0.35), 0 0 16px rgb(39 197 255 / 0.18);
  --omc-glow-critical: 0 0 0 1px rgb(255 65 77 / 0.45), 0 0 18px rgb(255 65 77 / 0.22);
  --omc-glow-healthy: 0 0 12px rgb(53 219 101 / 0.22);
  --omc-blur-overlay: blur(12px) saturate(120%);

  --omc-duration-fast: 120ms; --omc-duration-base: 200ms; --omc-duration-slow: 320ms;
  --omc-duration-camera-focus: 850ms; --omc-duration-camera-reset: 650ms;
  --omc-duration-camera-pan: 550ms; --omc-duration-pulse: 1600ms;
  --omc-ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --omc-ease-exit: cubic-bezier(0.4, 0, 1, 1);

  --omc-z-stage-overlay: 10; --omc-z-panel: 30; --omc-z-dropdown: 40;
  --omc-z-tooltip: 50; --omc-z-toast: 60; --omc-z-modal: 70;
}

html[lang="ar"] { --omc-font-ui: var(--omc-font-ar); --omc-lh-factor: 1.12; }
html[lang="en"] { --omc-font-ui: var(--omc-font-en); }

@media (max-width: 1599px) { :root { --omc-ui-scale: 0.9375; } }   /* 1280–1599: 15/16 */
@media (max-width: 1279px) { :root { --omc-ui-scale: 0.875; } }    /* below 1280: 14/16 */
@media (min-width: 2200px) { :root { --omc-ui-scale: 1.25; } }     /* 2560 × 1440 */

@media (prefers-reduced-motion: reduce) {
  :root { --omc-duration-fast: 0ms; --omc-duration-base: 0ms; --omc-duration-slow: 0ms;
          --omc-duration-camera-focus: 0ms; --omc-duration-camera-reset: 0ms;
          --omc-duration-camera-pan: 0ms; }
}
```

The caption size is clamped so it never renders below 12 px:
`--omc-fs-caption: max(12px, calc(12px * var(--omc-ui-scale)))` (same for body-sm at 12 px floor).

### 13.1 3D tokens (TypeScript constants in `visualization/engine/theme.ts`, M6)

The 3D engine cannot read CSS custom properties per frame; a typed theme object mirrors the
semantic tokens and is unit-tested for equality with the SCSS maps:
`status.{healthy,warning,critical,unavailable}`, `traffic`, `accent`, `holo`, `canvas`,
`dimFactor: 0.25`, `bloom: { threshold: 1.0, strength: 0.45, radius: 0.4 }`,
`durations: { focus: 850, reset: 650, pan: 550, networkFocus: 900, networkReset: 700 }`.
