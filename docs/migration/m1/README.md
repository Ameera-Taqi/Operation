# M1 — Angular Foundation: evidence (2026-12-19)

Collected during the M1 corrective actions authorized by the owner. M1 is **awaiting owner
approval**; nothing here starts M2.

## Contents

| Path | Content |
|---|---|
| `logs/00-environment.txt` | Date, disk, load average, Node and npm versions at the final run |
| `logs/01-typescript.txt` | `tsc --noEmit` for `tsconfig.app.json`, `tsconfig.spec.json`, `e2e/tsconfig.json` |
| `logs/02-prettier.txt` | Prettier check of the Angular sources and configuration |
| `logs/03-build-development.txt`, `logs/04-build-production.txt` | `ng build` outputs (production file list included) |
| `logs/05-unit-tests.txt` | `npm test` (Vitest) |
| `logs/06-e2e-system-chrome.txt` | `OMC_E2E_CHANNEL=chrome npm run e2e` (reused dev server on :4200) |
| `logs/07-e2e-cached-chromium-own-server.txt` | `npm run e2e` with `PLAYWRIGHT_BROWSERS_PATH` → existing Chromium cache, Playwright-managed server on :4300 |
| `logs/08-dependencies.txt` | `npm ls --depth=0` and the `npm ls --all` exit code |
| `security/npm-audit-all.{json,txt}` | `npm audit` — 16 findings (15 moderate, 1 high), all dev tooling |
| `security/npm-audit-production.{json,txt}` | `npm audit --omit=dev` — 0 findings |
| `legacy-regression/` | Summary (timings, load averages) and logs of the full legacy regression |

## Results

| Check | Result |
|---|---|
| TypeScript (app, spec, e2e) | 0 errors |
| Development build | Pass — 1.27 MB initial |
| Production build | Pass — 187.72 kB raw / 51.25 kB transfer (budget 500 kB); no `README.md` / `.gitkeep` in the output |
| Unit tests (Vitest 4.1.12) | 1 file, 3 / 3 passed |
| E2E smoke (Playwright 1.66.0) | 1 / 1 passed with system Chrome and with the cached Chromium; discovery limited to `e2e/**/*.e2e.ts` |
| Dependencies | 21 direct, exact pins; `package.json` = lockfile = installed; `npm ls --all` exit 0 |
| `npm ci` reproducibility | **Dry-run only**: `npm ci --dry-run` succeeds (588 packages) with the project `.npmrc`. Lockfile regenerated from scratch (`--package-lock-only`, scratch copy) is byte-identical, SHA-256 `d5de6fc10571fe2b573c438bc5c622cc3d00b288a96791c4bde2a6e436c83e1c`. A real clean install was not performed (`node_modules/` kept as installed). |
| Legacy regression (served from `legacy/` on :4173, start load 5.97) | Phase 01: 9 runs, 0 errors, 0 failed requests; `capture-i18n`: exit 0, 0 page errors; Phase 02: 69 / 69; Phase 03: 109 / 109 |
| Legacy, Blender and GLB integrity | 538 / 540 files match the M0 SHA-256 manifest; all 28 `.glb` and 13 `.blend` files match; the 2 differences are the committed relocation path fixes (`b3dc053`). Backup archive checksum OK. `git status` clean for `legacy/` and `blender/`. |

## Incident: tracked legacy screenshots overwritten and restored

`validate-phase01.mjs` and `capture-i18n.mjs` write screenshots next to the script file, not the
working directory, so running them from a scratch directory still overwrote 18 tracked PNGs
(`legacy/validation/screenshots/i18n_{ar,en}.png` and 16 files in `screenshots/phase01/`). The new
captures were copied out for reference, the 18 files were restored with
`git restore --worktree -- legacy/validation/screenshots`, and the M0 manifest check was re-run
(538 / 540, the two expected relocation differences only). No other file in `legacy/` or `blender/`
was touched. The procedure is now documented in `docs/DECISIONS.md` D-M1-07 and
`docs/HANDOVER.md`.

## Deferred / not performed

- Real clean `npm ci` (not authorized; dry-run only).
- Playwright browser install into the standard cache (not authorized; existing browsers reused).
