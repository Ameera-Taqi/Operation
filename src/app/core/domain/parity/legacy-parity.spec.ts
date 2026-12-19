import { KpiKind, ScenarioId } from '../../models';
import { KPI_STATUS_COLOR, KPI_THRESHOLDS, kpiStatus } from '../kpi-thresholds';
import * as mock from '../mock-data';
import { SCENARIOS, resolveScenarioId } from '../simulation';
import meta from './golden/meta.json';
import appOutage from './golden/scenarios/appOutage.json';
import cyberThreat from './golden/scenarios/cyberThreat.json';
import dbOutage from './golden/scenarios/dbOutage.json';
import highLatency from './golden/scenarios/highLatency.json';
import networkDisconnect from './golden/scenarios/networkDisconnect.json';
import normal from './golden/scenarios/normal.json';
import recovery from './golden/scenarios/recovery.json';
import serverFailure from './golden/scenarios/serverFailure.json';
import serviceDegradation from './golden/scenarios/serviceDegradation.json';
import threatBlocked from './golden/scenarios/threatBlocked.json';
import staticGolden from './golden/static.json';
import {
  ParityClock,
  buildForParity,
  captureScenario,
  fromSnapshotScalar,
  normalizeActionTimes,
  toSnapshot,
} from './parity-testing';

type Json = Record<string, unknown>;

const GOLDEN: Record<ScenarioId, Json> = {
  normal,
  dbOutage,
  serverFailure,
  networkDisconnect,
  highLatency,
  appOutage,
  cyberThreat,
  serviceDegradation,
  threatBlocked,
  recovery,
} as unknown as Record<ScenarioId, Json>;

const CLOCK: ParityClock = { seed: meta.seed, fixedNow: meta.fixedNow };
const SAME_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone === meta.timeZone;
const comparable = <T>(snapshot: T): T =>
  SAME_TIME_ZONE ? snapshot : normalizeActionTimes(snapshot);

const STATIC = staticGolden as unknown as {
  constants: Json;
  kpiStatusTable: { kind: string; value: unknown; status: string }[];
  scenarioFallback: { requested: string; scenarioId: string; state: Json };
};

const STATE_FIELDS = [
  'assets',
  'devices',
  'connections',
  'links',
  'alerts',
  'actions',
  'services',
  'systemCounts',
  'distribution',
  'distributionPct',
  'healthPct',
  'overallHealth',
  'metrics',
  'kpis',
  'attackStats',
  'attackWindows',
  'attackBars',
  'traffic',
  'responseMs',
  'metricOverrides',
  'selectedAssetId',
  'focusAlertId',
  'scenarioStartedAt',
  'generatedAt',
] as const;

describe('legacy parity — golden metadata', () => {
  it('covers exactly the ten migrated scenarios in order', () => {
    expect(meta.scenarios).toEqual(SCENARIOS.map((s) => s.id));
    expect(Object.keys(GOLDEN)).toEqual(meta.scenarios);
  });
});

describe('legacy parity — static domain data', () => {
  const actual: Json = {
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
    KPI_THRESHOLDS,
    KPI_STATUS_COLOR,
  };

  it('exports the same set of constants', () => {
    expect(Object.keys(actual).sort()).toEqual(Object.keys(STATIC.constants).sort());
  });

  it.each(Object.keys(STATIC.constants))('%s matches the legacy value', (name) => {
    expect(toSnapshot(actual[name])).toStrictEqual(STATIC.constants[name]);
  });
});

describe('legacy parity — KPI status thresholds', () => {
  it.each(STATIC.kpiStatusTable.map((row) => [row.kind, String(row.value), row] as const))(
    'kpiStatus(%s, %s)',
    (_kind, _label, row) => {
      expect(
        kpiStatus(row.kind as KpiKind, fromSnapshotScalar(row.value) as number | null | undefined),
      ).toBe(row.status);
    },
  );
});

describe('legacy parity — unknown scenario fallback', () => {
  it('falls back to normal with the identical state', () => {
    const { requested, scenarioId, state } = STATIC.scenarioFallback;
    expect(resolveScenarioId(requested)).toBe(scenarioId);
    expect(comparable({ state: toSnapshot(buildForParity(requested, CLOCK)) })).toStrictEqual(
      comparable({ state }),
    );
  });
});

describe.each(meta.scenarios as ScenarioId[])('legacy parity — scenario %s', (scenarioId) => {
  const golden = comparable(GOLDEN[scenarioId]);
  const actual = comparable(captureScenario(scenarioId, CLOCK) as unknown as Json);
  const goldenState = golden['state'] as Json;
  const actualState = actual['state'] as Json;

  it('resolves the scenario id', () => {
    expect(actual['scenarioId']).toBe(golden['scenarioId']);
  });

  it('derived state has the same fields', () => {
    expect(Object.keys(actualState).sort()).toEqual(Object.keys(goldenState).sort());
  });

  it.each(STATE_FIELDS)('state.%s', (field) => {
    expect(actualState[field]).toStrictEqual(goldenState[field]);
  });

  it('full derived state', () => {
    expect(actualState).toStrictEqual(goldenState);
  });

  it('entity selectors (entity, area, connections, related alerts, dependents)', () => {
    expect(actual['selectors']).toStrictEqual(golden['selectors']);
  });

  it('incident focus resolution', () => {
    expect(actual['focus']).toStrictEqual(golden['focus']);
  });

  it('KPI and service availability status', () => {
    expect(actual['kpiStatus']).toStrictEqual(golden['kpiStatus']);
  });

  it('selection and focus interaction', () => {
    expect(actual['interaction']).toStrictEqual(golden['interaction']);
  });
});
