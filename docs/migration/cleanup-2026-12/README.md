# Pre-redesign cleanup and optimization (2026-12-23/24)

Status: **complete, awaiting the owner's approval before the visual redesign.** No feature,
visual, business-rule or dependency change; M6.4B, M6.4C and M7 not started.

Checkpoint: tag `checkpoint/pre-cleanup-2026-12-23` → `c58b9db` (local only). Working tree was
clean before cleanup (no uncommitted work to preserve). Nothing pushed.

## 1. Disk usage (`du`, project root)

| | Before | After | Change |
|---|---|---|---|
| Project total | 1,336.1 MB | 1,325.5 MB | **−10.6 MB** |
| `.git` | 372.6 MB (1,735 loose objects) | 370.8 MB (packed, `git gc --prune=never`) | −1.8 MB |
| `dist/` | 8.9 MB | removed (reproducible: `npm run build`) | −8.9 MB |
| `test-results/`, root `.DS_Store` | 16 KB | removed | |
| `node_modules` | 402.9 MB | unchanged (not touched) | |
| `docs/` | 269.1 MB | 269.2 MB (+68 KB cleanup evidence) | |
| `.angular/` | 28.3 MB | unchanged (active cache of the running dev server, current Angular version only) | |

Free disk: 12.87 GiB at the start, 10.94 GiB at the end. The drop comes from activity outside
this project (the project itself shrank); the 8 GiB threshold was never approached.

Files outside Git that version control cannot recover (kept): `backups/omc-baseline-2026-12-19.tar.gz`
(106 MB, checksum-verified), `blender/assets/data_center/data_center_v01.blend1` (part of the M0
manifest), `node_modules/`, `legacy/node_modules/` (19 MB). Reproducible and ignored:
`.angular/`, `dist/`, `test-results/`, `blender/**/__pycache__/` (204 KB), `.DS_Store`.

## 2. Removed

| Item | Reason |
|---|---|
| `dist/`, `test-results/`, root `.DS_Store` | Generated build/test output and OS artefact, ignored, reproducible |
| 6 × `.gitkeep` (`public/assets/models`, `features/dashboard`, `shared/components`, `shared/directives`, `visualization/components`, `visualization/engine`) | Placeholder in directories that now contain files |
| 3 empty directories `docs/migration/m6.4a/after/{1440 900x,1920 1080x,2560 1440x}` | Untracked leftovers of a failed shell loop in M6.4A |
| `.omc-pending` (global style, 14 lines) | "Reserved for a later milestone" placeholder for charts (M5) and 3D (M6); no template uses it since M5 |
| Translation key `viz.pending` (ar/en) | Not displayed since M6.3 (D-M6.3-10, removal now authorized); removed from `supplementary-translations.json`, outputs regenerated with `npm run i18n:extract` |

Kept on purpose: the nine `.gitkeep` files of planned, still-empty directories (alerts,
cybersecurity, infrastructure, network, reports, debug, pipes, services, images); `viz.pendingControl`
(shown while the 3D view loads).

`.gitignore`: added `*.tsbuildinfo`, `npm-debug.log*`, `.env`, `.env.*`.

## 3. Audit results (no change needed)

| Area | Method | Result |
|---|---|---|
| Unused imports, locals, parameters | `tsc --noUnusedLocals --noUnusedParameters` on app, spec, e2e | None |
| Unused exports / files | Name search across `src`, `e2e`, `tools` | No export without a user; ~60 exports used only inside their own file (mostly types; no runtime or tree-shaking cost); "unreferenced" `index.ts` files are folder barrels in use |
| Unused SCSS classes | Class selectors vs templates/TS, incl. dynamic `status-{{…}}`, `omc-c-{{…}}`, BEM prefixes | Only `.omc-pending` (removed) |
| Unused translation keys | Literal and dynamic-prefix search (17 prefixes) | 10 legacy keys (`dist.help`, `alerts.confirmed`, `details.*`, `value.*`) unreferenced but generated from `legacy/scripts/translations.js` and covered by the i18n parity golden — kept; `viz.pending` removed |
| Duplicate files | Git blob ids | 38 groups, all intentional: library GLBs (blender → legacy → public, verified by `assets:check`), vendored icons (must match legacy), migration evidence copies; Git stores each blob once |
| Fonts and assets in the build | `@font-face` loop, `angular.json` assets | All 12 font files used; `.gitkeep`/`README.md` already excluded; no source maps |
| Listeners, observers, timers | add/remove pairs per file | Balanced in every file (picking 4/4, camera rig 3/3, renderer host 2/2, …); every `ResizeObserver`/`IntersectionObserver` disconnected; RAF/timeout cleared on dispose |
| Subscriptions | `.subscribe(` | One, in the root `UIStore` singleton (application lifetime) |
| Angular effects | `effect(` | 4 in total (scene viewport 3, chart directive 1) |
| ECharts | `chart.directive.ts` | Runtime loaded once, one instance per host, resize via RAF, disposed on destroy |
| Three.js resources | Resource stats after 6 mode switches | Geometries 175, textures 20, programs 61, one canvas — no growth (§5) |

## 4. Dependencies

| Package | Finding | Action |
|---|---|---|
| `@angular/forms` | No import anywhere (app, tests, config, tools); only the root depends on it | **Not removed:** `npm uninstall --dry-run` would also add 103 optional esbuild platform packages (unrelated changes). Recommended for removal with owner approval (manual lockfile edit), unless M7 forms need it |
| `@angular/router`, `@ngx-translate/*`, `rxjs`, `echarts`, `three`, `tslib` | Used (tslib by compiled Angular output) | Keep |
| `jsdom`, `prettier`, `@types/three`, `vitest`, `@playwright/test` | Dev-only tooling, correctly in `devDependencies` | Keep |
| Runtime packages that should be dev-only | None | — |

No upgrades, no `audit fix`, `node_modules` untouched.

## 5. Measurements (production build, headless Chrome with GPU, 1920 × 1080, DPR 1)

`logs/10-performance-before.json` (load average 8.9) and `logs/11-performance-after.json`
(load average 29.7 — the machine was busier).

| Measure | Before | After |
|---|---|---|
| Initial bundle (raw / transfer) | 475.00 kB / 115.55 kB | **474.70 kB / 115.47 kB** (−0.30 kB styles) |
| Lazy `scene-engine` / `echarts-runtime` | 742.85 kB / 560.17 kB | unchanged |
| DOMContentLoaded (3 loads) | 101 / 41 / 25 ms | 48 / 30 / 24 ms |
| First 3D frame (3 loads) | 876 / 544 / 470 ms | 563 / 510 / 428 ms |
| JS heap after load (after GC) | 22.2 MB | 22.2 MB |
| JS heap after 6 mode switches | 26.6 MB | 26.6 MB |
| Transferred per load | 8,888 KB | 8,888 KB |
| FPS Infrastructure / Live Network | 60 / 60 | 60 / 60 |
| Draw calls | 167 / 184 | 167 / 184 |
| Triangles | 241,144 / 318,088 | same |
| GPU resources before → after 6 switches | 175 / 20 / 61 → 175 / 20 / 61 | same |

Load-time differences are within run-to-run noise; the cleanup removed no runtime work, so no
performance gain is claimed.

## 6. Validation (`logs/`)

| Check | Result |
|---|---|
| Strict TypeScript (app, spec, e2e), `tokens:check`, `assets:check` | Pass (`01`) |
| Unit tests, TZ Asia/Kuwait and UTC | **755/755** each (`02`, `03`) |
| Legacy parity goldens | **442/442** (`08`) |
| Development / production build | Pass, no warnings, budgets unchanged (`04`, `05`) |
| E2E development (port 4201, 2 workers) | **49/49** (`06`) — includes Three.js interaction, Arabic/English and resource tests |
| E2E production (2 workers) | **49/49** (`07`) |
| Integrity (`09`) | M0 manifest 538/540 (the two documented relocation differences), GLB 28/28, `.blend` 13/13, `.blend1` 1/1; `legacy/`, `blender/`, golden snapshots, M6.4A evidence and reference images unchanged; library GLBs 11/11; baseline archive OK. i18n golden: one line (`viz.pending`) removed by the extractor |
| `git fsck` after packing | Clean; history and tags unchanged |

## 7. Protected directories (audited, not changed)

| Path | Size | Recommendation |
|---|---|---|
| `backups/omc-baseline-2026-12-19.tar.gz` | 106 MB | Keep (only off-Git copy of the M0 baseline); could move to external storage with owner approval |
| `legacy/validation/` | 62 MB | Legacy regression screenshots; keep until cutover (M9) |
| `legacy/node_modules/` | 19 MB | Needed for the legacy regression scripts; removable after cutover |
| `legacy/assets/models/` | 10 MB | Legacy copies of the GLBs; removable after cutover |
| `blender/` | 43.5 MB | Source assets; keep. `__pycache__/` (204 KB) is reproducible |
| `docs/migration/` | 269 MB | Milestone evidence (m0 58 MB, m6.4a 56 MB, m6.3 42 MB, …). Removing files from the working tree would not shrink `.git` (history keeps them); keep |

## 8. Larger optimization opportunities (not applied)

- Split the Live Network scene (globe, network nodes, layout) out of the `scene-engine` chunk so
  the Infrastructure view loads less code first (≈ 40–50 kB raw).
- Load GLB models on demand per view instead of all 11 at start (most of the 8.9 MB transfer).
- Port framing to a frustum fit and adopt the perspective camera (M6.4A README §4).

## 9. Items requiring separate approval

1. Remove `@angular/forms` (manual lockfile edit, or accept npm's extra optional packages).
2. Remove the 10 unused legacy translation keys (needs a change to the extractor/golden policy).
3. Move `backups/*.tar.gz` off the machine; remove `legacy/node_modules`, `legacy/assets/models`
   and `legacy/validation` after cutover.
4. Scratch files outside the project from earlier milestones (`/tmp/omc64a` 43 MB, `/tmp/omc62`
   35 MB, `/tmp/omc63` 13 MB, …) — outside this workspace, not touched.
