# Roadmap

Status as of 2026-12-19 (after relocation to `~/Developer/Operation`).

The written migration plan and the owner's "revised migration roadmap" are **not available** (see
`docs/PROJECT-CONTEXT.md` → Unrecoverable context). This file therefore records only what is
evidenced; placeholders mark what the owner must re-supply. Nothing here should be read as a newly
invented plan.

## Completed prototype phases (`legacy/`)

| Phase | Content | Evidence |
|---|---|---|
| Phase 01 | Dashboard UI + interactive prototype; visual corrections; Blender Data Center GLB integration and rendering fixes; Blender 11-asset library; single-language interface; final scene composition | `legacy/validation/` (Phase 01 scripts, screenshots), `blender/` |
| Phase 02 | Intelligent visual monitoring & incident awareness (alert focus, incident/asset panels, topology redesign, centralized monitoring state, 10 scenarios) | `validate-phase02.mjs` 69/69 |
| Phase 03 | Dashboard final refinement (framing, KPI thresholds, alerts density, RTL, navigation, data integrity) | `validate-phase03.mjs` 109/109 |
| UI pass | Flaticon UIcons, infrastructure asset rail, label icon badges (logic unchanged) | Included in the M0 baseline and regressions |

Visual approval of the final dashboard: **not recorded**. Internal pages remain blocked until the
dashboard receives explicit approval.

## Phase 04 — Angular migration

| Milestone | Status | Evidence / notes |
|---|---|---|
| **M0 — Safety baseline** | **Complete; approved by the owner on 2026-12-19** ("I approve the completed M0 safety baseline based on the reported integrity checks and regression results.") | Git repo (commits `e1adf4a`, `9cb1ee2`, `c7916a8`), annotated tag `baseline/pre-angular`, archive + 540-file manifest, `tools/backup/`, `docs/migration/m0/`, `docs/migration/PATH-MAP.md`. Pre-move regression all green; post-move rerun green after one load-related retry. |
| Relocation (inserted by the owner before M1) | **Complete — awaiting owner approval** | `docs/migration/relocation/RELOCATION-REPORT.md` |
| **M1** | **Incomplete — paused by the owner** ("do not resume M1 yet") | Uncommitted scaffold at the root (`angular.json`, `package.json`, `src/`, `public/`, `tsconfig*`, `.vscode/`, `.editorconfig`, `.npmrc`, `.prettierrc`). Dependencies not installed; no root lockfile; scaffold not committed; `src/app/app.html` is still the CLI placeholder. The full M1 scope/acceptance criteria are in the unavailable plan; `PATH-MAP.md` states the root `node_modules/` is "installed in M1". |
| **M2** | Not started — owner instruction: "Do not continue M1 or begin M2." | Scope unknown (unavailable plan). |
| **Design System approval milestone** | Named by the owner (2026-12-19) as part of the revised roadmap | **Position, scope and approval criteria not recoverable.** To be re-supplied. |
| Later milestones | Unknown | To be re-supplied with the revised roadmap. |

The questionnaire's approval option "Approved: start with M0 and M1, then stop for review" shows
the original plan intended a review stop after M1.

## Remaining tasks (in order of dependency)

1. Owner approves the relocation (this hand-over).
2. Owner re-supplies: the revised roadmap, the M1/M2 definitions, the Design System approval
   milestone, the "changes" to the migration plan, and which files are "Design 02" / "Design 03".
3. Decide whether to commit `docs/` context files and relocation records (currently uncommitted).
4. Resume M1 only on explicit instruction: commit scaffold, install root dependencies (needs disk
   space, see risks), produce lockfile, verify `ng build` / `ng test`, keep `legacy/` regression green.
5. Dashboard explicit visual approval before any internal page work.

## Known risks

| Risk | Detail | Mitigation |
|---|---|---|
| Disk space | Volume ~99 % used; ≈3.8 GB free after the copy. Root `npm install` for Angular 21 + Playwright + ECharts + Three is estimated at 0.5–1 GB, plus Playwright browsers if not already cached. | Free space before M1; original Desktop copy (≈0.4 GB) can be removed by the owner once the relocation is approved. |
| Lost planning context | Migration plan, roadmap, Design System milestone, Design 02/03 unavailable. | Do not proceed on assumptions; owner to re-supply. |
| Two copies of the project | `~/Desktop/Operation` (original, iCloud) and `~/Developer/Operation` (working copy) can drift. | Work only in `~/Developer/Operation`; deletion of the original is the owner's manual decision. |
| Cursor history tied to old path | Chats/transcripts remain under the Desktop workspace. | This `docs/` set; old workspace stays openable read-only. |
| CDN dependency of legacy | Three.js loads from CDN; offline runs fail. | Angular target bundles `three` 0.170.0 locally. |
| Regression flakiness under load | Post-move `capture-i18n` / `validate-phase03` timed out once at high system load and passed on retry. | Rerun on a quiet machine; record load average. |
| Node version | Node 22.21.0 blocks Angular 22 (needs ≥ 22.22.3). | Decision recorded: Angular 21.2 now, 22 later. |
| Simulated data | Must never be presented as live. | Simulation badge and `isSimulated` flag preserved. |
