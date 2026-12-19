# M4.1 — Visual refinement and cleanup: evidence

Date: 2026-12-20. Scope as instructed after the owner accepted the M4 functional and technical
results (`880806c`): harness removal, desktop visual verification, limited visual refinement
against Design 02 within the approved identity, the production stylesheet warning, and production
E2E with existing local tools. No ECharts, Three.js, new dependencies or M5 work.

## 1. Harness cleanup

Removed (owner authorization): `src/app/integration-harness/` (component, template, spec with 4
tests). Coverage check before removal — every harness assertion has an equal or stronger
counterpart in `features/dashboard/dashboard-page.spec.ts`:

| Harness test | Dashboard test |
|---|---|
| renders the initial monitoring state in Arabic (total systems, simulation badge, 4 alerts, `rtl`) | "shows the monitoring state" (same assertions + app title) |
| updates derived state when the scenario changes (`dbOutage`: response 890 ms critical, first alert `scn-db`) | "updates derived state when the scenario changes" (same + overall health, context card) |
| selects assets and focuses incidents (selected id/name, panel asset → incident, Escape) | "selects assets and focuses incidents" (store selection, `aria-pressed` on rail and area list, panel heading = asset name, focus chip, context card focused, Escape) |
| switches language and direction, persisting the choice | "switches language and direction, persisting the choice" (same + no Arabic anywhere in English) |

The `harness.notice` key had already been removed from `tools/i18n/supplementary-translations.json`
and the generated translation files in the M4 commit (the M4 docs wrongly listed it as remaining).
Leftover references were removed from `app.spec.ts`, `e2e/app-smoke.e2e.ts` and `src/app/README.md`.

## 2. Desktop layout verification

Measured in Chrome (computed grid styles, scratch Playwright script outside the repository) and
visible in the screenshots:

| Viewport | Columns (start / stage / end) | Rows (header / main / analytics) | Incident column | Drawer toggle | Page overflow |
|---|---|---|---|---|---|
| 1920 × 1080 (ar, en) | 352 / 1088 / 432 | 72 / 716 / 256 | in grid (`static`) | hidden | none |
| 1440 × 900 (ar, en) | 296 / 752 / 352 | 60 / 602 / 208 | in grid (`static`) | hidden | none |

All four regions are present at both sizes and in both languages: health and infrastructure
column, dominant central stage, incident and context column, bottom analytics row. Arabic mirrors
the columns (start column on the right). The responsive drawer and stacked layouts activate only
below 1280 px viewport width (`DASHBOARD-LAYOUT.md` md/sm/xs), never at desktop widths.

## 3. Visual refinement (against Design 02, identity unchanged)

| Item | Change |
|---|---|
| Incident column density | Context and recent-actions cards size to their content; the feed keeps ≥ 45 % (≥ 52 % on short screens) and takes the rest. M4 had fixed heights that clipped the context text and the third action at 1440 × 900 and left empty space at 1920. Now: 1920 × 1080 en shows all 4 alerts; 1440 × 900 shows full context and all actions |
| Short desktop screens (≤ 820 px tall, 1280–1599 px wide) | Analytics row 208 → 184 px; context and actions scroll inside their cards instead of crushing the feed |
| KPI cards (empty space) | Tile shows the target from `KPI_THRESHOLDS` (e.g. "Target ≥ 99%"; operator from threshold direction/inclusivity, LTR fragment so Arabic reads correctly); value 28 → 30 px; label in primary text colour; tile border removed |
| Navigation labels | 13 → 14 px (scaled), secondary text colour instead of muted; hover to primary; icons muted unless active |
| Excessive borders | Removed neutral outlines from tags (filled instead), icon tiles (accent tint), alert rows (transparent border, outline on hover/focus only), KPI tiles and chart placeholders (dashed outline removed). Status badges keep a lighter status outline; "suspected" tags keep the dashed outline (uncertainty semantics) |
| Alert rows | Slightly tighter padding and gap |

Not changed: colours, tokens, typography families, card frames, layout proportions, the stage and
its placeholders (M5/M6 scope).

## 4. Technical cleanup

**Production stylesheet warning — resolved.** Cause: Angular's critical-CSS inliner (Beasties)
runs while `index.html` is generated, before files from `public/` are copied to the output, so it
cannot open `assets/icons/uicons/css/*.css` and warns. Fix: production
`optimization.styles.inlineCritical: false` in `angular.json` (scripts, style minification and
font optimization stay on). The app is fully client-rendered (`index.html` contains only
`<omc-root>`), so there is no meaningful critical CSS to inline; the global stylesheet is now a
normal `<link>`. Production build: no warnings.

**Production E2E — available without new packages.** `tools/e2e/serve-static.mjs` (Node built-ins
only) serves `dist/operations-monitoring-center/browser`; `OMC_E2E_TARGET=prod` switches the
Playwright web server to it on port 4300. Script: `npm run e2e:prod` (builds, then tests).
Result: 17/17 against the production bundle.

## 5. Validation (`logs/`)

| Check | Result |
|---|---|
| `tsc --noEmit` (app, spec, e2e), `tokens:check` | Pass (`01-typecheck-tokens.log`) |
| Unit tests, TZ Asia/Kuwait and UTC | 14 files, **623/623** each (`02`, `03`): 626 − 4 harness tests + 1 new KPI-target test; `legacy-parity.spec.ts` **442/442** golden comparisons |
| Development build | Pass, 1.87 MB (`04-build-dev.log`) |
| Production build | Pass, 438.89 kB initial (104.02 kB transfer), **no warnings** (`05-build-prod.log`) |
| E2E, development server | **17/17** (`06-e2e-dev.log`) |
| E2E, production build | **17/17** (`07-e2e-prod.log`) |
| Integrity | `integrity.log` — M0 manifest 538/540 (two documented relocation differences), GLB 28/28, `.blend` 13/13, `.blend1` 1/1; `legacy/`, `blender/`, golden snapshots and M4 evidence unchanged vs `880806c`; icons byte-identical; reference checksums and backup archive OK |

Screenshots: `screenshots/` — same matrix as M4 (1920 × 1080, 1440 × 900, 2560 × 1440, 1280 × 720
in normal / focus / asset states; 1024 × 768 and 390 × 844 normal), Arabic and English, full
viewport at device scale 1. M4 screenshots are kept unchanged for comparison.

## Outstanding

- Short screens (1280 × 720, 1366 × 768): two alerts fully visible; context and actions scroll
  inside their cards. At 1920 × 1080 Arabic, lifecycle tags wrap, so three of four alerts are
  fully visible (the fourth scrolls).
- Charts (M5) and the 3D scene, camera controls and scene tooltips (M6) remain placeholders.
- `e2e/m3-integration.e2e.ts` keeps its file name (D-M4-07).
- Disk fluctuated between 8.0 and 10 GiB during this work (system-level; the project added
  ≈ 17 MB of screenshots). Free space before M5/M6.
- Final M4 visual approval is pending with the owner.
