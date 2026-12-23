# Decisions and constraints

Recorded decisions, in chronological order, with their source. Quotes are from the owner's
requests. Decisions whose text is unavailable are listed at the end, not reconstructed.

## Standing constraints (apply to all future work unless the owner lifts them)

- "Do not regenerate Blender assets." / "Do not modify Blender or GLB assets."
- "Do not replace the existing application." / "Do not redesign the entire dashboard."
- "Do not replace interactive 3D scenes with static images."
- "Do not introduce real backend integrations."
- "Do not implement automatic incident remediation."
- "Do not present simulated monitoring data as live production data."
- "Do not remove existing working features."
- "Do not proceed to the internal pages until the dashboard receives explicit approval."
- Read-only platform: never modify databases, restart servers, change firewall/network config.
- "Never generate decorative or fictional network connections." Incident paths only when supported
  by scenario data; do not imply a suspected threat is confirmed.
- Status semantics: green healthy, cyan normal traffic, amber degraded/suspected, red critical or
  confirmed, gray unavailable/disconnected; never colour alone (labels + icons); asset health is
  distinct from incident severity and detection confidence.
- Single active language (AR RTL Cairo / EN LTR Inter); keep acronyms (VPN, IDS/IPS, ERP, IP);
  ~~panel physical positions do not mirror~~ — **superseded 2026-12-20 by DS-01:** the dashboard
  layout mirrors between Arabic RTL and English LTR; the 3D scene is never mirrored.
- Validate with Playwright screenshots and inspect them; never claim visual fidelity without it.
- Relocation-time restrictions (2026-12-19), as amended by the M1 corrective-action authorization
  (2026-12-19):
  - Still in force: do not delete or modify the original Desktop project; do not begin M2; do not
    push to any remote.
  - **Superseded:** "do not install dependencies" (root dependencies were installed and are now
    approved to stay; any further reinstall, removal of `node_modules/` or new download still needs
    approval) and "do not resume M1" (M1 corrective actions authorized).
- Dependency safety (M1 authorization): no `npm audit fix --force`; no unsafe dependency
  overrides; no Angular, Node.js or npm upgrades at this stage; no additional dependency or browser
  downloads without approval; no automatic file deletion.
- Do not generate replacement visual references or implement visual designs without approval.
- Each milestone requires explicit owner approval before the next one starts.

## Decision log

| Date | Decision | Source |
|---|---|---|
| 2026-12-17 | Standalone HTML/CSS/JS + Three.js prototype, simulated data only, prescribed module structure (`index.html`, `styles/tokens.css…`, `scripts/app.js…`, `references/approved-dashboard.png`, `README.md`, `DESIGN-SPEC.md`). Approved dashboard image is the single source of truth. | Phase 01 brief |
| 2026-12-17 | Two visualization modes in one container (Infrastructure View default; Live Network Topology), shared data; switching changes only the centre. | Phase 01 brief |
| 2026-12-18 | Typography Cairo/Inter with target sizes; layout proportions ≈ 8–9 % nav / 64 % main / 25 % bottom, 19/62/19 columns; initial tokens `#030D19`, `#071B2D`, `#0B2238`, `#123B59`, `#27C5FF`, `#087FD8`, `#F1F6FC`, `#A3B8CC`, `#35DB65`, `#FFAD32`, `#FF414D`. | Phase 01 correction |
| 2026-12-18 | Blender Data Center GLB replaces only the procedural Data Center; procedural fallback retained, location never empty; original PBR materials preserved; ACES tone mapping, selective bloom. | Data Center integration / diagnosis / rendering requests |
| 2026-12-18 | Blender asset library: 10 assets + Data Center (11 GLBs), shared material library, contact sheet and composition; palette `#071525`, `#173B59`, `#27C5FF`, `#087FD8`; no baked text, no preview floors/lights in GLBs. | Asset library request |
| 2026-12-19 | Single-language interface application-wide. | Global UI refinement |
| 2026-12-19 | Final composition: DC focal point; internet/security top, core/databases left, corporate/branches right, apps/user services bottom; orthographic isometric camera; bottom card order Network Traffic, Attack Attempts, Critical Service Availability, KPIs. | Phase 01 final composition |
| 2026-12-19 | Phase 02: selectable alerts with incident focus, incident and asset details panels, topology mesh redesign (attached reference), single monitoring state, 8+ scenarios, simulation labelling, modular data provider. | Phase 02 brief |
| 2026-12-19 | Phase 03: panel-aware framing, configurable KPI thresholds (availability 99/95, response 150/300 ms, utilization 70/85 — "demonstration thresholds, not production SLA requirements"), "Critical Services Availability" rename, 4 visible alerts, Dashboard nav active only. "Do not introduce new frameworks or unnecessary dependencies." | Phase 03 brief |
| 2026-12-19 | UI pass with Flaticon UIcons (vendored 3.3.1, attribution kept) and asset rail; "keep the whole logic of the system as same". | UI request |
| 2026-12-19 | Angular migration questionnaire: Angular 21.2 with current Node (22 later); `prototype/` → `legacy/`, `blender/` → root with checksum checks; Git baseline with tag, archive, manifest; in-house ECharts directive over tree-shaken `echarts/core`. Plan approval answer: "Not yet: I have changes to the plan". | Questionnaire (see `ARCHITECTURE.md` for verbatim labels) |
| 2026-12-19 | M0 safety baseline approved; M1 paused. | Owner message, 21:40 |
| 2026-12-19 | Relocate project to `~/Developer/Operation` with verification; relative path fixes applied in the copy only (two docs, two symlinks); original preserved. | Owner approval, 22:14 |
| 2026-12-19 | Product vision: premium, immersive, enterprise-grade operations command center. Legacy prototype = functional reference, not final visual design. Visual direction Design 02 (cinematic 3D dashboard) and Design 03 (holographic topology / cybersecurity); original images to be provided before M3.5. Functional parity mandatory; pixel parity not required. | M1 authorization (see `PROJECT-CONTEXT.md`) |
| 2026-12-19 | Approved roadmap M0 → M9 including M3.5 Design System and Visual Architecture Approval; each milestone needs explicit approval. | M1 authorization (see `ROADMAP.md`) |
| 2026-12-19 | M1 technical decisions D-M1-01 … D-M1-07 below. | M1 authorization |
| 2026-12-19 | M1 approved with documented limitations; M2 scope approved (domain and simulation only, golden parity against legacy, no UI/provider/state work). | Owner M2 authorization |
| 2026-12-19 | M2 technical decisions D-M2-01 … D-M2-04 below. | M2 implementation |
| 2026-12-19 | M2 approved (`ba9d558`); M3 scope approved: provider architecture, Signals stores, Arabic/English localization with the approved ngx-translate dependencies, minimal integration harness; no dashboard, charts, Three.js or integrations. | Owner M3 authorization |
| 2026-12-19 | M3 technical decisions D-M3-01 … D-M3-06 below. | M3 implementation |
| 2026-12-20 | M3 approved (`c35610d`). M3.5 started: design and planning only — no code, token files, components, charts, Three.js, asset changes, dependencies or M4. | Owner M3 approval / M3.5 instructions |
| 2026-12-20 | Design 02 (`design-02.png`, SHA-256 `4d9efa0f…`) and Design 03 (`design-03.png`, `b8aa2516…`) are the official visual references; committed in a dedicated commit (`7f88cde`). Design 02 governs the main dashboard and Infrastructure view; Design 03 the network/cybersecurity view; one shared design system; placeholder bars in Design 03 are guidance only; no geographic locations, threats or data may be invented. | Owner M3.5 instructions |
| 2026-12-20 | M3.5 design proposal delivered (`docs/design-system/`). Proposed decisions DS-01 … DS-18 are **pending owner approval** and are not in force. | M3.5 deliverables |
| 2026-12-20 | **M3.5 approved.** DS-02, DS-03, DS-04, DS-05, DS-07, DS-08, DS-10, DS-12, DS-14, DS-15, DS-16, DS-17 approved as proposed. With conditions: **DS-01** mirror the dashboard layout between Arabic RTL and English LTR, never mirror the 3D scene (supersedes "panel physical positions do not mirror"); **DS-06** abstract holographic globe without invented geographic data, infrastructure platform beneath the globe retained as in Design 03, adaptive quality settings; **DS-09** subtle cinematic environment with depth, grid details and ambient lighting, no distracting decorative elements; **DS-11** verify icon licensing and attribution before reuse; **DS-13** configurable cinematic isometric camera, final framing visually validated against Design 02; **DS-18** preserve all existing assets, reassess their visual quality in M6 and request approval for any improvement. Read-only selectors, incident-context selection and layers control approved provided they introduce no duplicated business logic. The approved visual references take precedence over the legacy dashboard appearance (functional parity still mandatory). Original JPEG uploads preserved next to the PNGs (`7e6e3c0`). M4 waits for the next instruction. | Owner M3.5 approval |
| 2026-12-20 | M3.5 approved at `4b1ea85`; M4 authorized (dashboard shell and widgets; Design 02 primary reference; no ECharts/Three.js scenes, no new dependencies, no M5/M6; 8 GiB disk threshold). | Owner M4 instructions |
| 2026-12-20 | M4 technical decisions D-M4-01 … D-M4-07 below. M4 delivered, awaiting owner approval. | M4 implementation |
| 2026-12-20 | M4 functional and technical results accepted (`880806c`); final visual acceptance pending. M4.1 authorized: harness removal (with `harness.notice` and its 4 tests, after confirming equivalent coverage), desktop visual verification, limited refinement against Design 02 without redesigning the identity, production stylesheet warning, production E2E with existing tools. No ECharts/Three.js, no M5. | Owner M4.1 instructions |
| 2026-12-20 | M4.1 decisions D-M4.1-01 … D-M4.1-03 below. | M4.1 implementation |
| 2026-12-20 | M4/M4.1 functional and technical completion approved (`6503a6a`); final integrated visual acceptance after M6. M5 authorized: interactive analytics with the existing `echarts` dependency through a reusable directive; actual store data only (no generated history or invented metrics); keep effective widgets; Arabic/English with LTR time axes; no other chart libraries, no budget increases, no Three.js/globe, no M6. | Owner M5 instructions |
| 2026-12-20 | M5 decisions D-M5-01 … D-M5-08 below. M5 delivered, awaiting owner approval. | M5 implementation |
| 2026-12-20 | M5 functional and technical completion approved (`9a229b2`); final integrated visual acceptance after M6. Unused `chart.pending` key removed (authorized). M6 split into separately approved milestones: M6.1 Three.js engine foundation and asset pipeline; M6.2 cinematic infrastructure scene (Design 02); M6.3 holographic network and cybersecurity scene (Design 03); M6.4 cinematic refinement, integrated visual acceptance and performance validation. M3.5 visual architecture and all functionality preserved. M6.1 waits for explicit authorization. | Owner M5 approval |
| 2026-12-22 | After the restart pre-flight (workspace clean, disk 16 GiB, references and GLB/blend checksums OK), **M6.1 authorized**: engine foundation and asset pipeline (IMPLEMENTATION-PLAN §M6 items 1, 2 and 7). | Owner authorization |
| 2026-12-22 | M6.1 decisions D-M6.1-01 … D-M6.1-07 below (including Neutral tone mapping per the THREEJS §6 rule). M6.1 delivered, awaiting owner approval; M6.2 not started. | M6.1 implementation |
| 2026-12-22 | **M6.1 approved** at `31d31b6` based on the reported checks and successful local rendering. **M6.2 authorized** (cinematic Infrastructure scene, Design 02 as primary reference); M6.3 and the globe not started. Startup issue investigated: port 4200 is held by an unrelated project's dev server; this app runs on 4201 (no code change). | Owner approval / authorization |
| 2026-12-22 | M6.2 decisions D-M6.2-01 … D-M6.2-08 below. M6.2 delivered, awaiting the owner's visual approval; no asset files changed (DS-18 reassessment in `docs/migration/m6.2/README.md` §7); M6.3 and the globe not started. | M6.2 implementation |
| 2026-12-22 | **M6.2 technical completion approved** at `809140d`; final visual acceptance of the Infrastructure scene deferred to M6.4. **M6.3 authorized** (holographic Live Network and cybersecurity visualization, Design 03 primary reference; asset rail in both modes; two Playwright workers; port 4201); M6.4 not started. | Owner approval / authorization |
| 2026-12-22 | M6.3 decisions D-M6.3-01 … D-M6.3-10 below. M6.3 delivered (holographic Live Network globe, infrastructure platform, cybersecurity incident encoding), awaiting the owner's visual approval; no asset files changed; M6.4 not started. | M6.3 implementation |
| 2026-12-22 | **M6.3 functional and technical completion approved** at `f3b141a`; final visual approval pending. **M6.4A authorized** (cinematic scene composition and visual refinement: globe composition, connections, platform, Design 02 refinement, development-only orthographic/perspective comparison, smart labels, separate incident indicator, dashboard fixes, performance); M6.4B, M6.4C and M7 not started. | Owner approval / authorization |
| 2026-12-22 | M6.4A decisions D-M6.4A-01 … D-M6.4A-09 below; D-M6.3-08 revised (Low tier keeps every pulse). M6.4A delivered, awaiting the owner's visual approval; no asset files changed. | M6.4A implementation |
| 2026-12-23 | Repository pushed to `github.com/Ameera-Taqi/Operation` (`main` at `c58b9db`, tag `baseline/pre-angular`) on the owner's explicit instruction. | Owner instruction |
| 2026-12-24 | Pre-redesign cleanup (owner authorization): generated outputs removed, Git objects packed, obsolete `.gitkeep` files and the dead `.omc-pending` style removed, `viz.pending` removed (closes the open item of D-M6.3-10), `.gitignore` extended; `@angular/forms` kept pending approval (uninstall would add unrelated packages). Checkpoint tag `checkpoint/pre-cleanup-2026-12-23`; report in `docs/migration/cleanup-2026-12/README.md`. Visual redesign awaits approval. | Cleanup |

## M1 technical decisions

**D-M1-01 — Toolchain and pins.** Angular 21.2 (runtime 21.2.28, CLI/build 21.2.34), TypeScript
5.9.3, Node 22.21.0, npm 10.9.4, all dependencies pinned exactly. No Angular, Node or npm upgrade
at this stage (Angular 22 needs Node ≥ 22.22.3).

**D-M1-02 — Temporary `legacy-peer-deps=true` in `.npmrc`.**
- Problem: with npm 10.9.4 a lockfile-less `npm install` crashes with `TypeError: Cannot read
  properties of null (reading 'edgesOut')` in Arborist `#loadPeerSet`
  (`build-ideal-tree.js:1289`) while recursing the optional peer chain `vitest@4.1.12` →
  `@vitest/browser-playwright@*` (resolves to 5.1.2) → `vitest@*` / `@vitejs/devtools*`. It is an
  npm resolver defect, not a version conflict: every required peer range is satisfied.
  Reproduced repeatedly in scratch copies; removing `jsdom` does not avoid it.
- Effect: npm does not auto-install peers. The lockfile therefore omits only the optional
  WebAssembly fallbacks `@emnapi/core`, `@emnapi/runtime`, `@emnapi/wasi-threads` (unused on
  macOS arm64). Without the setting, `npm ci` rejects the lockfile ("Missing: @emnapi/core").
- Verification (2026-12-19, dry-run only): `npm ci --dry-run` with the project `.npmrc` succeeds
  (588 packages); a lockfile regenerated from scratch with `--package-lock-only` is byte-identical
  to the committed one. A real clean install was not performed.
- **Removal criteria** (all required, with owner approval): (1) a newer approved npm, or a
  dependency change such as a Vitest upgrade, no longer crashes — verified by a lockfile-less
  `npm install --dry-run --legacy-peer-deps=false` in a scratch copy; (2) the lockfile is
  regenerated without the flag and its diff (expected: the `@emnapi/*` additions) is reviewed;
  (3) `npm ci` (dry-run, then a real clean install when approved), builds, unit and E2E tests pass.

**D-M1-03 — Development-tooling vulnerabilities accepted temporarily, with monitoring.**
- `npm audit` (2026-12-19): 16 findings (15 moderate, 1 high), all in dev tooling;
  `npm audit --omit=dev`: **0**. Raw results: `docs/migration/m1/security/`.
- Chains: `@angular/cli` → `pacote` → `tar` (high; archive extraction / symlink / DoS advisories),
  `glob`, `minimatch`, `ignore-walk`, `npm-packlist`, `sigstore`, `@sigstore/tuf`, `tuf-js`,
  `@tufjs/models`; `@angular/build` → `beasties` → `css-select` → `css-what` (CSS selector parsing);
  `semver` (ReDoS). No production code path; nothing ships to the browser.
- Exposure: `tar`/`pacote` run only when the CLI downloads packages (`ng add`, `ng update`);
  `css-what` only parses the project's own CSS at build time.
- No safe fix exists: plain `npm audit fix` (dry-run) changes nothing; npm's only remedies are
  major upgrades (Angular CLI/build 22 — blocked by Node 22.21.0) or forced/overridden versions
  outside the declared ranges (`tar` 8 vs `pacote`'s `^7`). Not applied.
- Mitigations: no `ng add` / `ng update` with untrusted packages; installs only from the lockfile;
  production audit must stay at 0; re-run both audits at every milestone gate and before any
  dependency change; re-evaluate during the Angular 22 upgrade.

**D-M1-04 — Modular structure.** `src/app/{core,shared,visualization,features}` with the dependency
rules in `src/app/README.md`; `src/styles/`; `public/assets/{models,images,i18n}`; `e2e/`. No domain
logic, providers, state, charts, Three.js engines or features in M1.

**D-M1-05 — Testing split.** Vitest unit tests are `src/**/*.spec.ts`; Playwright tests are
`e2e/**/*.e2e.ts` (`testDir` + `testMatch`). Browser resolution through the standard
`PLAYWRIGHT_BROWSERS_PATH` or `OMC_E2E_CHANNEL=chrome`; no browser downloads without approval.
`e2e/node-env.d.ts` types `process.env` instead of adding `@types/node`.

**D-M1-06 — Neutral placeholder.** The CLI welcome page is replaced by a neutral foundation notice.
It is not, and must not be treated as, the approved dashboard design.

**D-M1-07 — Legacy regression runs on a copy of the validation scripts.** `validate-phase02.mjs`
and `validate-phase03.mjs` write screenshots relative to the working directory, but
`validate-phase01.mjs` and `capture-i18n.mjs` write next to the script file
(`legacy/validation/screenshots/`, tracked). Copy `legacy/validation/*.mjs` into a scratch
directory (with a `node_modules` symlink to `legacy/node_modules`) and run the copies there, as M0
did. During M1 the Phase 01 / i18n scripts were first run in place and overwrote 18 tracked PNGs;
they were restored from Git and re-verified against the M0 manifest (record in
`docs/migration/m1/README.md`).

## M2 technical decisions

M1 approved by the owner on 2026-12-19 with its documented limitations and deferred verification
items (real clean `npm ci`, dev-tooling vulnerabilities, the temporary npm workaround and browser
configuration remain follow-ups).

**D-M2-01 — Framework-independent domain with injected randomness and time.** `core/models` holds
the contracts derived from the legacy source (no new fields or rules); `core/domain` holds pure
functions ported from `mock-data.js`, `simulation-engine.js`, `monitoring-state.js` and
`kpi-thresholds.js`. Random and clock inputs are parameters (`RandomSource`, `now`), defaulting to
`Math.random` / `Date.now()`, so production behaviour is unchanged and tests are deterministic.

**D-M2-02 — Deliberate deviations (no effect on compared output).**
1. `deriveMonitoringState` derives from a structured clone instead of mutating its input.
2. `selectAsset` / `focusAlert` are immutable transitions; like legacy they do not re-derive.
3. One injected `now` per scenario build for `scenarioStartedAt`, action time and `generatedAt`
   (legacy read the clock separately, milliseconds apart).
4. `resolveScenarioId` accepts own scenario keys only (`Object.hasOwn`); legacy would have accepted
   inherited keys such as `toString` and thrown.
5. The engine's listener mechanics (`subscribe`, `emit`, `getState`, `applyScenario`) are not part
   of the domain; they become the replaceable provider in M3.

**D-M2-03 — Golden snapshot parity against the legacy modules.** `tools/parity/extract-legacy-golden.mjs`
(`npm run parity:golden`) imports the legacy modules read-only with a seeded `Math.random`
(mulberry32, seed 20261219, reseeded per scenario) and a pinned clock, and writes the goldens to
`src/app/core/domain/parity/golden/`. They are generated output only: never edited by hand, and
regenerated only when the legacy reference itself changes (with owner approval). Normalization is
limited to lossless encoding (`undefined`, `Set`, non-finite numbers) and rewriting local `HH:MM`
action times when the test time zone differs from the extraction zone (`Asia/Kuwait`). Details and
results: `docs/migration/m2/README.md`.

**D-M2-04 — JSON imports in specs.** `tsconfig.spec.json` sets `resolveJsonModule` so the parity
spec imports the goldens directly; the application configuration is unchanged.

## M3 technical decisions

M2 approved by the owner on 2026-12-19 (commit `ba9d558`); the deferred full legacy regression,
real clean `npm ci`, dev-tooling findings and other documented follow-ups remain open.

**D-M3-01 — Provider contract.** `MonitoringProvider` behind the `MONITORING_PROVIDER` token
(`provideMonitoring(Class)`), with an RxJS `snapshots$` stream of deeply frozen
`MonitoringSnapshot`s `{ state, reason, revision, simulation }`. The stream replays the current
snapshot synchronously and emits once per command, including repeated identical commands
(`revision` makes them observable to Signals); it completes on destroy and later commands are
ignored. `SimulatedMonitoringProvider` reproduces the legacy `SimulationEngine` on the M2 domain;
`SIMULATION_OPTIONS` injects clock and randomness. A future API/WebSocket provider implements the
same interface; `applyScenario` is a no-op and `scenarios` is empty where scenarios do not exist.

**D-M3-02 — Signals stores.** `MonitoringStore` holds monitoring domain state (`toSignal` over the
provider, unsubscribed with the injector) and exposes M2 selectors as `computed` signals with
equality functions; it contains no business rules. `UIStore` holds presentation state only (view
mode, details panel, hover) and the legacy `app.js` interaction rules; the panel reaction to
provider emissions is the pure function `panelAfterChange`. Language state belongs to
`LanguageService`.

**D-M3-03 — Translation files generated from the legacy tables.** `npm run i18n:extract` writes
`public/assets/i18n/{ar,en}.json` and a golden of legacy function outputs. Keys and strings are
kept verbatim; function-valued entries become templates (legacy parameter names) or the plural
group `time.minutesAgo.<form>`; every conversion is verified against the legacy function. Files are
generated output and are not edited by hand; non-legacy keys go to
`tools/i18n/supplementary-translations.json` (M3: only the temporary `harness.notice`, removed in M4; M4 dashboard keys since).

**D-M3-04 — Language behaviour.** ngx-translate 18 with the HTTP loader (only the active language
is fetched). Default Arabic (`ar-SA-u-nu-latn`, RTL); English `en-GB`, LTR; `omc.lang` persistence
with storage failures tolerated; unknown codes → Arabic. Startup: inline pre-paint script in
`src/index.html` plus an app initializer that loads the language before the first render.
Switching: the language signal, document `lang`/`dir` and title change together after loading,
with a synchronous `ApplicationRef.tick()` before `lang`/`dir` change so no frame mixes old text and
new direction; the last overlapping request wins.

**D-M3-05 — No cross-language fallback.** Legacy `t()` fell back to the other table; the Angular app
shows the key instead, so the interface can never mix languages. Both files carry every key
(enforced by the parity tests), so the difference is not observable.

**D-M3-06 — Temporary integration harness.** `src/app/integration-harness/` exercises provider,
stores and localization in the browser for unit and E2E tests. Unstyled, not a design, outside the
`core/shared/visualization/features` areas, and to be removed with `harness.notice` when the M4
dashboard shell exists. *M4:* superseded by D-M4-02.

## M4 technical decisions

**D-M4-01 — Incident context, not root cause.** Design 02's "Root Cause Analysis" card is built
as **Incident context** from the `contextIncident` selector (focused alert, otherwise the
highest-priority active one). The source data has no root-cause field, so none is claimed; impact
and affected-path notes are shown only when present.

**D-M4-02 — Harness retained, unreferenced.** *Superseded in M4.1: removed with owner approval.* `src/app/integration-harness/` is no longer
rendered; its behaviour is covered by `dashboard-page.spec.ts` and the E2E suite. Deletion
(including the `harness.notice` key) waits for owner approval, per the no-automatic-deletion rule.

**D-M4-03 — Status colour check as a tool script.** `npm run tokens:check`
(`tools/tokens/check-status-tokens.mjs`) compares `KPI_STATUS_COLOR` with the SCSS status tokens.
A Vitest spec could not read SCSS files without adding Node types to the spec configuration.

**D-M4-04 — Responsive behaviour.** Grid breakpoints follow `DASHBOARD-LAYOUT.md`; overlays inside
the stage respond to its width through a container query (`stage-top`), so labels collapse
before they overlap. Below md the incidents column becomes a drawer; below sm the page stacks and
scrolls. A global `.omc-sr-below-xl` utility hides secondary labels visually (not from assistive
technology) on smaller desktops.

**D-M4-05 — Header clock component.** The live clock is a separate `header-clock` component so
the header's timer and styles stay small (component style budget 4 kB).

**D-M4-06 — Identifiers are not translated.** Asset codes and evidence values carry
`translate="no"`; the Arabic text check skips them.

**D-M4-07 — E2E file names kept.** `e2e/m3-integration.e2e.ts` keeps its name (history) but now
tests the dashboard; renaming is optional and can follow owner approval.

## M4.1 technical decisions

**D-M4.1-01 — No critical-CSS inlining in production.** `optimization.styles.inlineCritical:
false`. Beasties runs before `public/` assets are written and could not read the icon stylesheets
(build warning). The app is client-rendered, so `index.html` has no content to inline critical
CSS for; minification and font optimization remain enabled.

**D-M4.1-02 — Production E2E with a built-in static server.** `tools/e2e/serve-static.mjs` (Node
built-ins only) serves the production output; `OMC_E2E_TARGET=prod` / `npm run e2e:prod`. No new
packages.

**D-M4.1-03 — Content-sized incident context.** The context and recent-actions cards size to their
content with internal scrolling; the incident feed keeps a minimum share of the column. KPI tiles
show the green threshold from `KPI_THRESHOLDS` as "Target", formatted as an LTR fragment.

## M5 technical decisions

**D-M5-01 — In-house chart directive over a lazy, tree-shaken runtime.** `[omcChart]`
(`shared/charts/chart.directive.ts`) instead of a wrapper library (no new dependency). Only
`shared/charts/echarts-runtime.ts` imports ECharts; it registers line, bar, pie and gauge series,
grid and tooltip components and the SVG renderer, and is loaded by dynamic import after first
render (lazy chunk, initial bundle +14.86 kB).

**D-M5-02 — SVG renderer.** Crisp text at every UI scale, DOM-inspectable output for tests and
E2E, works in jsdom unit tests; the six small charts do not need canvas performance.

**D-M5-03 — Charts are left-to-right in both languages.** Chart hosts carry `dir="ltr"` (DS-16:
time runs left to right). Text inside the SVG is still shaped as Arabic; tooltips set their own
direction from the language.

**D-M5-04 — Relative time axes.** Traffic shows "n min ago" (labels every 15 min) and attacks
"n h ago" / "Now" from `FormatService` and translation keys. The legacy chart's fixed 22:00–22:45
labels were placeholders, not sample times, and are not reproduced.

**D-M5-05 — Attack bars are relative.** `attackBars` holds relative activity (0.08–1), not
counts; bars and tooltips show the share of the peak hour. Counts are only shown where the store
has them (`attackStats`).

**D-M5-06 — Gauge display ranges.** Availability 90–100 %, response time 0–600 ms (twice the
warning threshold), utilization 0–100 %. Presentation only: status and colour come from
`kpiStatus()` / `KPI_STATUS_COLOR`, threshold bands from `KPI_THRESHOLDS`.

**D-M5-07 — Widgets kept without ECharts.** Critical service availability keeps its labelled
progress bars and the summary numbers stay text; a chart would add no information.

**D-M5-08 — Chart typography follows the UI scale.** Axis and tooltip text use the caption/body
sizes times `--omc-ui-scale` (read by `UiScale`) with the 12 px floor of the typography tokens.

## M6.1 technical decisions

**D-M6.1-01 — Engine in a lazy chunk behind a pure boundary.** Only `visualization/engine/webgl/`
imports `three`; it is reached by one dynamic import from `SceneViewportComponent` after first
render and only when a WebGL 2 context can be created (lazy `scene-engine` chunk, 634.77 kB raw /
134.58 kB transfer; initial bundle +11.41 kB). Mapper, framing, presets, governor, motion policy and
declutter are pure and unit-tested in jsdom. Without WebGL a localized notice replaces the 3D view.

**D-M6.1-02 — Library GLBs copied from `blender/library/glb/`.** Byte-identical to
`legacy/assets/models/library/`; verified by `npm run assets:check` against both the Blender export
and the M0 manifest. Measured size 6.12 MB (the architecture documents' 4.9 MB estimate is
corrected here).

**D-M6.1-03 — Neutral tone mapping instead of ACES filmic.** THREEJS §6 adopts
`NeutralToneMapping` only if it keeps rendered status hues within ± 6° of their tokens better than
ACES. Spike: ACES shifts the healthy green by up to 23.5° (AgX 18.6°); Neutral stays within 6.0°
for all statuses and the accent. Exposure 1.0 and the sRGB output are unchanged.

**D-M6.1-04 — Luminance-selective bloom; no layer fallback.** HDR HalfFloat chain with
`UnrealBloomPass` (threshold 1.0, strength 0.45, radius 0.4, half resolution; quarter in *Low*).
Spike: about two thirds of the legacy layer-bloom cost and half its draw calls; with emissive
materials off only 0.005 % of pixels exceed the threshold, so the material-swap fallback is not
needed.

**D-M6.1-05 — Overlay insets from marked elements.** Overlays carry `data-scene-inset`
(`top` / `bottom` / `side`); side overlays count for the side they occupy, so RTL mirroring of the
rail and panel needs no special case. The camera refits on stage resize, panel, mode and focus
changes; while the user has not moved the camera, the home view follows.

**D-M6.1-06 — Camera controls and picking enabled with the foundation.** Toolbar reset/zoom,
orbit/pan/zoom within the preset limits and click-to-select (`UIStore.openEntity`) work as soon
as the 3D view draws; hover sets `UIStore.hoveredId`. Hover/selection visuals follow in M6.2.

**D-M6.1-07 — Engine statistics as data attributes.** The viewport publishes state, assets
loaded, scene draw calls/triangles, GPU memory counts, DPR, tier, p95, loop mode, first-frame time
and context losses (`data-*`, at most every 500 ms and on state changes) for E2E and performance
logs; no globals or debug hooks.

## M6.2 technical decisions

**D-M6.2-01 — Plinth size from the model base, status ring on the floor.** THREEJS §9's
0.62 × footprint diagonal made neighbouring plinths overlap at the legacy positions. Disc radius
is 0.95 × the half-diagonal of the model base (minimum 0.95, height 0.16, Data Center 1.25× and
two-tier); the status ring sits on the floor just outside the disc (radius 1.11 ×) instead of
inside it, so the identity rim and the status colour never compete.

**D-M6.2-02 — Composition: elevation 42°, display scale 1.3, base spread.** `design02` elevation
35° → 42° (tuned against Design 02: models upright, rear labels clear of the Data Center);
`ASSET_DISPLAY_SCALE` 1.16 → 1.3; adaptive spread starts at x 1.15 / z 1.32 and grows to at most
1.4 / 1.5 for the usable stage aspect (legacy `_bestSpread` rule, larger limits for the plinths).

**D-M6.2-03 — Lighting, environment and grid calibrated.** Key 1.6 → 2.6, fill 0.3 → 0.55, rim
0.6 → 1.1, hemisphere 0.35 → 0.6, spot 0.8 → 1.6; environment intensity per material (glass 1.0,
emissive 0.3, steel 1.1, metals 0.95, other 0.45). Grid alpha 0.18/0.28 → 0.03/0.085 with the
fade at 9–22 units ("subtle floor grid"). Compensates the dark asset colours (L2) without asset
changes.

**D-M6.2-04 — Links in world units; particles as one `Points` draw.** `LineSegments2` with
`worldUnits` (core 0.034, emphasis 0.05, halo 0.11) so widths scale with zoom like the models;
all links in four batched draws. Particles use a single `Points` object (point sprites) instead of
an `InstancedMesh` quad: same data-texture approach and counts, one draw, no per-frame CPU work.

**D-M6.2-05 — Panel-aware framing (legacy).** The details panel (`data-scene-inset="panel"`) no
longer shrinks the camera frame; the camera pans only as far as needed to keep the selected area
clear of the panel and restores the previous view when the panel closes. Incident focus frames the
focused areas inside the panel-reduced rectangle (72 % fill, zoom 1–1.25).

**D-M6.2-06 — Shadow-pass draws reported separately.** The shadow map is rendered only when the
scene is rebuilt or a model is rescaled; its draws (146) are counted in `shadowDrawCalls` and
excluded from the per-frame scene draw calls checked against VA-3D3. Emphasis changes no longer
invalidate the shadow map unless a model scale changes.

**D-M6.2-07 — One GLB retry before the proxy fallback.** Under parallel load a model request can
fail transiently; the asset library retries once after 400 ms before using the fallback anchors.
Asset files are unchanged.

**D-M6.2-08 — Status badge inside the label; no separate type icon.** The label pill carries the
status badge (✓ / ! / ×) and the localized name; the asset type is already visible as the 3D model
and in the asset rail. Critical areas add the beacon column and a red pill glow (THREEJS §12).

## M6.3 technical decisions

**D-M6.3-01 — Orthographic network camera.** NETWORK §10 describes a perspective camera
(fov 32°). The Live Network view reuses the orthographic `CameraRig` with a `network` preset
(azimuth 0°, elevation 18°, orbit ±60°, elevation 2–40°, zoom 0.8–2.6), so framing into the usable
rectangle, overlay insets, panel-aware panning, incident focus (72 % fill, zoom 1–1.25), reset and
toolbar zoom behave exactly as in the Infrastructure view. The globe silhouette is an exact circle;
depth comes from the shell fresnel, the back-facing lattice and graticule fade and the platform in
front. `ContentBounds` gained an optional `minY` so focus boxes of raised nodes exclude the floor.

**D-M6.3-02 — Deterministic node placement.** Group sectors split the front hemisphere
(longitude ±66°) in group order, in screen space (sine of longitude) so limb sectors are not
compressed; widths are 0.6 × √(devices) + 1.2 × hubs. Hubs sit at the sector centre, stepped over
latitude ±26° with a small longitude stagger; devices use the legacy topology radial tree
(`_computeLayout`) in angular degrees (first ring 6–10°, second 4 + 0.4 n°, deeper 3°). Placement
never depends on status, so positions are identical in all ten scenarios (unit-tested).

**D-M6.3-03 — Detection points only from the alert's own source.** `source.firewall` marks the
affected firewall devices and `source.ids` the affected IDS/IPS devices (or the area itself when the
alert names no device of it). Database, server, application, synthetic and NMS sources are not
drawn entities and mark nothing. Nothing is inferred beyond `assetIds` and `sourceKey`.

**D-M6.3-04 — Incident encoding.** Security incidents get segmented threat rings: confirmed →
solid, red when critical; suspected (any confidence other than `confirmed`) → dashed amber with a
"Suspected" tag. Asset failures (non-security) get a plain ring in the severity colour and no
security tags. The incident path is drawn only from `pathConnIds`: failed red, confirmed critical
security activity red, otherwise amber; suspected paths use short dashes, confirmed long dashes.
Contained or resolved incidents do not pulse or scroll and carry their lifecycle tag
("Contained"); no route or defensive success is implied beyond the alert's own status and path.
Unrelated nodes and links are dimmed (hubs 0.3, devices 0.16, links 0.12, pulses 0.08), never
hidden.

**D-M6.3-05 — Infrastructure platform beneath the globe.** All eleven library models are cloned
(asset files unchanged) at a uniform 0.42 scale together with their plinths, status rings and
beacons, on a front arc spaced by footprint radius (minimum radius 1.45 R, half-span ≤ 82°), Data
Center centred, each rotated by half its arc angle. Platform captions appear only for hovered,
selected or incident-affected areas (hub labels on the globe already name every area). A dashed
animated tether links the hovered/selected platform model to its hub. The `platform` layer hides
the platform, its captions and its picking proxies.

**D-M6.3-06 — Asset rail and camera tools in both modes.** The topology placeholder is removed; the
asset rail, camera tools and layer popover serve both 3D views (the "available later" note shows
only while the 3D view is unavailable). E2E assertions that encoded the placeholder were updated
(`scene.e2e.ts` camera tools and VA-3D4 loop, `m3-integration.e2e.ts` asset rail).

**D-M6.3-07 — Selection emphasis.** Without an incident focus, a selection keeps the selected
node, the entities connected to it through `state.links`, and its group membership (a hub's own
devices, a device's hub) at full brightness; everything else steps back to 0.5, links touching the
selection are boosted 1.9×. A temporary device label appears for selected, hovered, affected and
detecting devices only. Closing the details panel keeps the selection (legacy behaviour).

**D-M6.3-08 — Quality tiers never remove monitoring information.** Tiers change only decorative
density (lattice 5000 / 3500 / 2000 points, shell segments) and, at Low, device-link pulses
(area-link pulses remain). Nodes, links, labels, status rings and incident marks are drawn at every
tier. *Revised in M6.4A (D-M6.4A-09): Low no longer omits device-link pulses; every pulse is kept
at every tier.*

**D-M6.3-09 — Decorative globe below the bloom threshold.** Shell rim 1.02 × (alpha 0.45),
atmosphere 0.55, graticule 0.10 / 0.18, lattice 0.5 front / 0.08 back, orbit rings 0.12 / 0.09,
scanner floor 0.13; only status-coloured nodes, beacons, marks and pulses exceed it. Healthy area
links use the traffic colour (NETWORK §5). The fresnel exponent base is clamped at 0 (a negative
base produced NaN pixels that bloom spread over the frame).

**D-M6.3-10 — One new translation key.** `viz.detectionPoint` (ar/en) via
`supplementary-translations.json` and `npm run i18n:extract` (D-M3-03); existing keys are used for
the other tags (`confidence.confirmed`, `alerts.suspected`, `alertStatus.*`). `viz.pending` is no
longer displayed; it is kept until its removal is approved (as with `chart.pending` in M5).

## M6.4A technical decisions

**D-M6.4A-01 — Screen-space globe layout.** Nodes are placed on the visible disc of the globe as
seen from the default network camera (elevation 18°, unit = globe radius) and projected back onto
the sphere (`discToGlobe`). The Data Center group occupies a centre ring (0.27); the other groups
get angular sectors (weights as D-M6.3-02, starting at 228°) with hubs on a ring at 0.58 ± 0.06
and devices from the legacy radial tree scaled by 0.0225 disc units per degree, fanned outward,
inside radius 0.92. Placement remains status-independent and identical in all scenarios.
Supersedes the longitude/latitude band of D-M6.3-02.

**D-M6.4A-02 — Network over shell.** The shell, atmosphere, graticule, lattice and orbit rings are
dimmed (rim alpha 0.45 → 0.2, fresnel exponent 3.4); area and device links are wider and brighter,
arcs higher, pulses larger, and far-side links fade to 45 % of their opacity. Link colours, dashes
and states are unchanged (refines D-M6.3-09).

**D-M6.4A-03 — Projection base and horseshoe platform.** A projection base with a light column
(2 additive draws) and concentric floor rings sit under the globe. The Data Center stands in front
of the base as the focal point (rim 1.75). The other ten areas form a shallow horseshoe on two
depths (0.85 R / 0.42 R, bend 0.03 x², neighbours on different rows may overlap 55 % of their
summed radii), in group order front to back, models at 0.58 scale, turned 0.18 × their angle
toward the axis. Supersedes the arc of D-M6.3-05; GLB files unchanged.

**D-M6.4A-04 — Design 02 refinement without asset changes.** Tighter `design02` framing
(fitMargin 0.035, spread x 1.55), brighter Data Center rim, stronger contact shadows (1.3 / 0.95),
a front light strip in the environment for metal highlights, and a localized floor-grid glow under
up to 12 plinths (one uniform array in the floor shader, no extra draw call).

**D-M6.4A-05 — Obstacle-aware label placement.** `declutterLabels` evaluates candidates (anchor,
above its own model, sideways at four heights, downward steps) and takes the one with the least
overlap with projected model boxes (inset 18 %); overlap with other labels and leaving the
viewport (6 px edge) are not allowed. Priority: selected +20, open incident +3, dimmed −5. Moved
labels get a CSS leader line to their anchor. Declutter runs on structure, layer, status, selection
or focus changes and after camera moves settle, not on hover.

**D-M6.4A-06 — Incident indicator separate from health.** Each area carries
`incidents: { count, severity }` from the domain `alertsFor(area)` filtered to unresolved alerts;
labels in both views show a chip (`!` + count, highest severity colour) and the asset-rail button
appends "— Open incidents: n" (`viz.openIncidents`, the only new translation key). Area health,
status rings and status icons are never changed by the indicator; monitoring rules are unchanged.

**D-M6.4A-07 — Panel safe-area framing.** When the details panel opens from the home view (or the
scene was already fitted), the camera fits the content into the area left of the panel with an
orthographic zoom floor of 0.5 (OrbitControls' `minZoom` is lowered while the panel is open);
otherwise it only ensures the selection is visible. Closing the panel restores the zoom limits and
the previous pose. Labels switch to their compact form at the reduced zoom.

**D-M6.4A-08 — Development-only perspective comparison.** With `isDevMode()` and
`localStorage['omc.dev.camera'] = 'persp'`, `CameraRig` drives a perspective camera (fov 30°) at
the same pose, distance = visible half-height / tan(fov / 2); picking, labels and post-processing
use the active view, point sprites divide by `gl_Position.w`. The orthographic preset remains the
only production camera (D-M6.3-01). Recommendation recorded in `docs/migration/m6.4a/README.md` §4.

**D-M6.4A-09 — Low tier keeps every pulse.** The governor's Low tier now reduces only decorative
globe density (lattice, shell segments); all 133 pulses remain (revises D-M6.3-08), so the
direction of traffic is readable at every tier.

Dashboard compaction (not a separate decision, disclosed): alert cards use less vertical padding
and line height 1.25 (font sizes unchanged), the xl bottom row is 240 px (was 256), and the focus
banner starts after the asset rail. Group captions equal to a hub name are not drawn.

## Decisions not available

- The original migration plan text and the owner's requested changes to it (superseded for
  planning by the approved roadmap).
- ~~The original Design 02 / Design 03 image files.~~ **Supplied** 2026-12-20 (`7f88cde`).
- ~~The Design System.~~ **Approved** 2026-12-20 (M3.5, `docs/design-system/`, decisions
  DS-01 … DS-18 with the recorded conditions). State management and the i18n library were settled in M3 (the
  owner's M3 authorization names the approved ngx-translate dependencies; D-M3-02, D-M3-04).
