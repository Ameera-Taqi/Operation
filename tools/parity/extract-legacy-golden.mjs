#!/usr/bin/env node
/**
 * Extracts golden snapshots from the legacy domain modules (functional reference) for the M2
 * parity tests. Read-only: legacy sources are imported in place, never copied or modified; their
 * SHA-256 is recorded and re-checked after extraction.
 *
 * Determinism: Math.random is replaced by a seeded mulberry32 stream (reseeded before every
 * scenario build) and Date is pinned to FIXED_NOW. The Angular parity spec replays the same seed
 * and clock through the TypeScript domain.
 *
 * Usage: node tools/parity/extract-legacy-golden.mjs [outputDir]
 *        (default outputDir: src/app/core/domain/parity/golden)
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
if (process.argv[2]?.startsWith('-')) {
  console.error('Usage: node tools/parity/extract-legacy-golden.mjs [outputDir]');
  process.exit(2);
}
const OUT = path.resolve(process.argv[2] ?? path.join(ROOT, 'src/app/core/domain/parity/golden'));
const LEGACY_DIR = path.join(ROOT, 'legacy', 'scripts');
const LEGACY_SOURCES = [
  'mock-data.js',
  'simulation-engine.js',
  'monitoring-state.js',
  'kpi-thresholds.js',
];

const SEED = 20261219;
const FIXED_NOW = Date.UTC(2026, 11, 19, 20, 0, 0);

const KPI_STATUS_KINDS = ['availability', 'responseMs', 'utilization', 'unknownKpi'];
const KPI_STATUS_VALUES = [
  null,
  undefined,
  NaN,
  0,
  8,
  12,
  42,
  50,
  69,
  69.9,
  70,
  84.9,
  85,
  86,
  94.9,
  95,
  98.9,
  99,
  99.9,
  100,
  149,
  150,
  151,
  299,
  300,
  301,
  1200,
  2400,
];

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const sourceHashes = () =>
  Object.fromEntries(
    LEGACY_SOURCES.map((f) => [`legacy/scripts/${f}`, sha256(path.join(LEGACY_DIR, f))]),
  );

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** JSON-safe encoding that keeps undefined, Sets and non-finite numbers distinguishable. */
function toSnapshot(value) {
  return JSON.parse(
    JSON.stringify(value, (_key, v) => {
      if (v === undefined) return '$undefined';
      if (v instanceof Set) return { $set: [...v] };
      if (typeof v === 'number' && !Number.isFinite(v)) return `$number:${v}`;
      return v;
    }),
  );
}

const hashesBefore = sourceHashes();

const RealDate = Date;
class FixedDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(FIXED_NOW);
    else super(...args);
  }
  static now() {
    return FIXED_NOW;
  }
}
globalThis.Date = FixedDate;
const reseed = () => {
  Math.random = mulberry32(SEED);
};
reseed();

const load = (f) => import(pathToFileURL(path.join(LEGACY_DIR, f)).href);
const mock = await load('mock-data.js');
const { SimulationEngine, SCENARIOS } = await load('simulation-engine.js');
const ms = await load('monitoring-state.js');
const kpi = await load('kpi-thresholds.js');

const entityRef = (e) => (e ? { kind: e.kind, id: e.item.id, status: e.item.status } : null);
const focusSummary = (f) =>
  f
    ? {
        alertId: f.alert.id,
        ids: f.ids,
        areaIds: f.areaIds,
        connIds: f.connIds,
        linkIds: f.linkIds,
        pathKind: f.pathKind,
      }
    : null;

function captureScenario(scenarioId) {
  const engine = new SimulationEngine();
  reseed();
  engine.applyScenario(scenarioId);
  const state = engine.getState();
  const ids = [
    ...new Set([...state.assets.map((a) => a.id), ...state.devices.map((d) => d.id)]),
    'unknown-entity',
  ];

  const snapshot = {
    scenarioId: engine.getScenarioId(),
    state: toSnapshot(state),
    selectors: ids.map((id) => ({
      id,
      entity: entityRef(ms.getEntity(state, id)),
      area: ms.getAreaOf(state, id),
      connected: ms.connectedIds(state, id),
      alerts: ms.alertsFor(state, id).map((a) => a.id),
      dependents: ms.dependentsOf(id),
    })),
    focus: {
      current: focusSummary(ms.resolveFocus(state)),
      unknownAlert: focusSummary(ms.resolveFocus(state, 'unknown-alert')),
      byAlert: state.alerts.map((a) => ({
        alertId: a.id,
        focus: focusSummary(ms.resolveFocus(state, a.id)),
      })),
    },
    kpiStatus: {
      kpis: Object.fromEntries(
        Object.entries(state.kpis).map(([k, v]) => [k, kpi.kpiStatus(k, v)]),
      ),
      services: state.services.map((s) => ({
        id: s.id,
        status: kpi.kpiStatus('availability', s.availability),
      })),
    },
  };

  const first = state.alerts[0];
  engine.selectAsset(first.assetIds[0]);
  engine.focusAlert(first.id);
  const selected = engine.getState();
  const afterSelectAndFocus = {
    selectedAssetId: selected.selectedAssetId,
    focusAlertId: selected.focusAlertId,
    focus: focusSummary(ms.resolveFocus(selected)),
    selectedArea: ms.getAreaOf(selected, selected.selectedAssetId),
  };
  engine.focusAlert('unknown-alert');
  const afterUnknownFocus = {
    focusAlertId: engine.getState().focusAlertId,
    focus: focusSummary(ms.resolveFocus(engine.getState())),
  };
  engine.selectAsset(null);
  engine.focusAlert(null);
  const afterClear = {
    selectedAssetId: engine.getState().selectedAssetId,
    focusAlertId: engine.getState().focusAlertId,
  };
  engine.selectAsset(first.assetIds[0]);
  engine.focusAlert(first.id);
  reseed();
  engine.applyScenario(scenarioId);
  const afterScenarioReapply = {
    selectedAssetId: engine.getState().selectedAssetId,
    focusAlertId: engine.getState().focusAlertId,
  };

  snapshot.interaction = toSnapshot({
    afterSelectAndFocus,
    afterUnknownFocus,
    afterClear,
    afterScenarioReapply,
  });
  snapshot.selectors = toSnapshot(snapshot.selectors);
  snapshot.focus = toSnapshot(snapshot.focus);
  return snapshot;
}

const fallbackEngine = new SimulationEngine();
reseed();
fallbackEngine.applyScenario('bogus-scenario');

const staticGolden = toSnapshot({
  constants: {
    ASSETS: mock.ASSETS,
    CONNECTIONS: mock.CONNECTIONS,
    DEPENDENCIES: mock.DEPENDENCIES,
    NETWORK_GROUPS: mock.NETWORK_GROUPS,
    DEVICE_KINDS: mock.DEVICE_KINDS,
    DEVICES: mock.DEVICES,
    BASELINE_DEVICE_STATUS: mock.BASELINE_DEVICE_STATUS,
    DATA_QUALITY: mock.DATA_QUALITY,
    ALERT_LIBRARY: mock.ALERT_LIBRARY,
    BASE_ALERT_IDS: mock.BASE_ALERT_IDS,
    BASE_ACTIONS: mock.BASE_ACTIONS,
    SERVICES: mock.SERVICES,
    BASE_RESPONSE_MS: mock.BASE_RESPONSE_MS,
    ATTACK_WINDOWS: mock.ATTACK_WINDOWS,
    SCENARIOS,
    KPI_THRESHOLDS: kpi.KPI_THRESHOLDS,
    KPI_STATUS_COLOR: kpi.KPI_STATUS_COLOR,
  },
  kpiStatusTable: KPI_STATUS_KINDS.flatMap((kind) =>
    KPI_STATUS_VALUES.map((value) => ({ kind, value, status: kpi.kpiStatus(kind, value) })),
  ),
  scenarioFallback: {
    requested: 'bogus-scenario',
    scenarioId: fallbackEngine.getScenarioId(),
    state: fallbackEngine.getState(),
  },
});

const scenarios = Object.fromEntries(SCENARIOS.map((s) => [s.id, captureScenario(s.id)]));

globalThis.Date = RealDate;
const hashesAfter = sourceHashes();
if (JSON.stringify(hashesBefore) !== JSON.stringify(hashesAfter)) {
  console.error('Legacy sources changed during extraction — aborting.');
  process.exit(1);
}

const meta = {
  description:
    'Golden snapshots of the legacy domain (functional reference) for the M2 parity tests.',
  generator: 'tools/parity/extract-legacy-golden.mjs',
  legacySources: hashesBefore,
  seed: SEED,
  random: 'mulberry32, reseeded before every scenario build',
  fixedNow: FIXED_NOW,
  fixedNowIso: new RealDate(FIXED_NOW).toISOString(),
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  node: process.version,
  scenarios: SCENARIOS.map((s) => s.id),
  encoding: {
    $undefined: 'property or element whose value is undefined',
    $set: 'Set serialized in insertion order',
    '$number:': 'non-finite number (NaN, Infinity)',
  },
};

fs.mkdirSync(path.join(OUT, 'scenarios'), { recursive: true });
const write = (rel, data) =>
  fs.writeFileSync(path.join(OUT, rel), `${JSON.stringify(data, null, 1)}\n`);
write('meta.json', meta);
write('static.json', staticGolden);
for (const [id, snap] of Object.entries(scenarios)) write(`scenarios/${id}.json`, snap);

console.log(
  `Golden snapshots written to ${path.relative(ROOT, OUT)}: meta, static, ${Object.keys(scenarios).length} scenarios.`,
);
