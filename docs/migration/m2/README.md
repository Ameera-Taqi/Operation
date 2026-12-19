# M2 — Domain and Simulation Migration: evidence

Date: 2026-12-19. Scope as approved by the owner: typed domain models, the legacy mock data, the ten
simulation scenarios, monitoring-state derivation, selectors, KPI thresholds and golden snapshot
parity tests against the legacy implementation. No providers, RxJS streams, Signals stores,
localization, widgets, charts, Three.js, topology or cybersecurity UI, backend or visual work.

## What was migrated

| Legacy (`legacy/scripts/`, unchanged) | Angular (`src/app/core/`) |
|---|---|
| `mock-data.js` | `domain/mock-data.ts` (+ `models/infrastructure.ts`, `device.ts`, `alert.ts`, `operations.ts`, `metrics.ts`, `status.ts`) |
| `simulation-engine.js` — `SCENARIOS`, the ten scenario handlers, scenario fallback, `selectAsset`, `focusAlert` | `domain/simulation.ts` (+ `models/scenario.ts`) |
| `monitoring-state.js` — derivation and selectors | `domain/monitoring-state.ts` (+ `models/monitoring-state.ts`) |
| `kpi-thresholds.js` | `domain/kpi-thresholds.ts` (+ `models/kpi.ts`) |

Contracts were derived from the legacy source only; no fields, rules or behaviours were added. The
domain is framework-independent (no Angular, RxJS or DOM imports), strictly typed and
deterministic: randomness and time are injected (`RandomSource`, `now`).

Not migrated in M2 (by scope): the `SimulationEngine` listener mechanics (`subscribe`, `emit`,
`getState`, `getScenarioId`, mutable `applyScenario`) become the M3 provider; the KPI gauge ratio
and other presentation helpers in `app.js` belong to the dashboard milestones.

## Golden snapshot parity

**Reference extraction** — `npm run parity:golden` runs `tools/parity/extract-legacy-golden.mjs`:

- imports the four legacy modules in place, read-only; records their SHA-256 before and after
  extraction (`meta.json` → `legacySources`) and fails if they change;
- replaces `Math.random` with a seeded mulberry32 stream (seed `20261219`), reseeded before every
  scenario build, and pins `Date` to `2026-12-19T20:00:00Z`;
- drives the legacy `SimulationEngine` and selectors and writes
  `src/app/core/domain/parity/golden/` (`meta.json`, `static.json`, `scenarios/<id>.json`, 1.8 MB).

Captured per scenario (all ten): the full derived state (devices, assets, connections, alerts with
order, severity, stage and timing, services, KPIs, system counts, distribution, per-entity
metrics, links and link states, traffic and attack series, actions, health, attack statistics);
selectors for every asset and device id plus an unknown id (entity, area, connected ids, related
alerts, dependents); incident focus for the current focus, an unknown alert and every alert; KPI
and service status; and an interaction sequence (select the first alert's asset and focus the
alert, focus an unknown alert, clear selection and focus, re-apply the scenario).
`static.json` holds the constants, a KPI status table (every KPI kind, including an unknown kind,
against boundary, missing and non-finite values) and the unknown-scenario fallback.

**Comparison** — `src/app/core/domain/parity/legacy-parity.spec.ts` replays the same seed and clock
through the TypeScript domain (`parity-testing.ts`) and compares with `toStrictEqual`, field by
field and as a whole.

**Normalization (documented, minimal)**

- Snapshot encoding on both sides: `undefined` → `"$undefined"`, `Set` → `{ "$set": [...] }` in
  insertion order, non-finite numbers → `"$number:NaN"`. Needed because JSON cannot carry these;
  it is lossless for the compared data.
- Recent-action times are local `HH:MM`. They are compared verbatim when the test time zone equals
  the extraction time zone (`Asia/Kuwait`); otherwise both sides are rewritten to the test zone
  (`normalizeActionTimes`). Verified by running the suite under `TZ=UTC` (probe confirmed the
  workers saw `UTC`) — 473/473.
- No other normalization. Expected results were never edited; the goldens are generated output only.

**Results**

| Check | Result |
|---|---|
| Parity suite (`legacy-parity.spec.ts`) | **442/442** on the first run; no discrepancy found |
| Sensitivity check | Two deliberate one-line defects (dbOutage response 890 → 891 ms; severity order critical/warning swapped) produced 22 failures across the affected scenarios; both reverted |
| Re-extraction | Byte-identical to the committed goldens (`logs/01-golden-reextraction.log`) |
| Legacy sources after extraction | SHA-256 unchanged |

Key reference values (identical in legacy and TypeScript): 142 devices (98 network, 24 security,
20 servers), 11 areas + 3 racks, 15 connections, 13 alert definitions, 10 scenarios. Example —
`dbOutage`: distribution healthy 132 / warning 2 / critical 2 / unavailable 6; KPIs availability
64.5 %, response 890 ms, utilization 47 %; alert order `scn-db, a2, a3, a1`.

## Deliberate deviations from the legacy implementation

All are recorded as decisions (`docs/DECISIONS.md` D-M2-02) and covered by tests; none changes any
compared output.

1. **Pure derivation.** `deriveMonitoringState` works on a structured clone; legacy mutated its
   input. Outputs are identical.
2. **Immutable selection and focus.** `selectAsset` / `focusAlert` return a new state instead of
   mutating the engine state. Like legacy, they do not re-derive (an unknown focus id is kept until
   the next derivation).
3. **One clock per build.** `scenarioStartedAt`, the action time stamp and `generatedAt` use one
   injected `now`; legacy called `Date.now()`/`new Date()` separately, milliseconds apart.
4. **Scenario fallback uses own keys.** `resolveScenarioId` uses `Object.hasOwn`; legacy
   `scenarioHandlers[id]` would accept inherited keys such as `toString` and then throw. Ordinary
   unknown ids fall back to `normal` exactly as before.

## Validation

| Check | Result | Log |
|---|---|---|
| Strict TypeScript (app, spec, e2e) | 0 errors | `logs/02-typecheck-format.log` |
| Prettier | clean | `logs/02-typecheck-format.log` |
| Unit tests (Asia/Kuwait) | 473/473 (parity 442, domain 28, M1 app 3) | `logs/03-unit-tests-asia-kuwait.log` |
| Unit tests (TZ=UTC, normalization path) | 473/473 | `logs/04-unit-tests-utc-normalized.log` |
| Development build | pass | `logs/05-build-dev.log` |
| Production build | pass; initial 187.72 kB raw / 51.25 kB transfer (unchanged — the app does not use the domain yet) | `logs/06-build-prod.log` |
| E2E smoke | 1/1 | `logs/07-e2e-smoke.log` |
| Harness argument guard | rejects flag-like output paths (exit 2) | `logs/00-harness-flag-guard.log` |
| Integrity (git status of `legacy/`, Blender, GLB; legacy domain hashes) | no changes | `logs/08-preflight-integrity.log` |
| `npm audit` / `--omit=dev` | 16 dev-tooling (15 moderate, 1 high) / 0 — unchanged from M1 | `logs/09-npm-audit.log` |

The full legacy regression was **not** run: free disk space was 9.85 GiB (below the 10 GiB
threshold) and the owner chose to finish M2 without it. No legacy file changed, and the parity
suite exercises the legacy domain modules directly.

## Incidents during M2

- A mistaken `--help` argument made the harness write a copy of the goldens to `./--help` in the
  workspace. The copy was byte-identical to the goldens; those 12 files and the two empty folders
  (created by the agent minutes earlier) were removed, and the harness now rejects flag-like
  arguments.
- Free disk space fell from 10.96 GiB (after the approved cleanup) to 9.85 GiB during the work;
  M2's own footprint is about 2 MB in the repository plus ~10 MB of build output in `/tmp`. The
  owner approved continuing.
