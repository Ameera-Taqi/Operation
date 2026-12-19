/**
 * Simulation scenarios (port of the scenario logic in `legacy/scripts/simulation-engine.js`).
 * Scenarios set raw facts only; `monitoring-state.ts` derives everything else. The engine's
 * subscription and emission mechanics belong to the monitoring provider (M3).
 */
import {
  AlertId,
  MonitoringState,
  OperationalStatus,
  RawMonitoringState,
  RecentAction,
  ScenarioDefinition,
  ScenarioId,
  ServiceId,
  STATUS,
} from '../models';
import { ALERT_LIBRARY, createInitialState, generateAttackBars, RandomSource } from './mock-data';
import { deriveMonitoringState } from './monitoring-state';

export const SCENARIOS: ScenarioDefinition[] = [
  { id: 'normal', labelKey: 'scenario.normal' },
  { id: 'dbOutage', labelKey: 'scenario.dbOutage' },
  { id: 'serverFailure', labelKey: 'scenario.serverFailure' },
  { id: 'networkDisconnect', labelKey: 'scenario.networkDisconnect' },
  { id: 'highLatency', labelKey: 'scenario.highLatency' },
  { id: 'appOutage', labelKey: 'scenario.appOutage' },
  { id: 'cyberThreat', labelKey: 'scenario.cyberThreat' },
  { id: 'serviceDegradation', labelKey: 'scenario.serviceDegradation' },
  { id: 'threatBlocked', labelKey: 'scenario.threatBlocked' },
  { id: 'recovery', labelKey: 'scenario.recovery' },
];

/** Inputs that make scenario construction deterministic. */
export interface ScenarioContext {
  /** Epoch ms: scenario start, action clock and derivation time. */
  now: number;
  random: RandomSource;
}

type ScenarioHandler = (state: RawMonitoringState, ctx: ScenarioContext) => void;

function setStatus(
  state: RawMonitoringState,
  ids: string | string[],
  status: OperationalStatus,
): void {
  for (const id of ([] as string[]).concat(ids)) {
    const asset = state.assets.find((a) => a.id === id);
    if (asset) asset.status = status;
    const device = state.devices.find((d) => d.id === id);
    if (device) device.status = status;
  }
}

function setConnectionStatus(
  state: RawMonitoringState,
  id: string,
  status: OperationalStatus,
  flags: { abnormal?: boolean; disconnected?: boolean } = {},
): void {
  const conn = state.connections.find((c) => c.id === id);
  if (!conn) return;
  conn.status = status;
  if ('abnormal' in flags) conn.abnormal = flags.abnormal;
  if ('disconnected' in flags) conn.disconnected = flags.disconnected;
}

function setAlerts(state: RawMonitoringState, ids: AlertId[]): void {
  state.alerts = ids.map((id) => ({ id, ...structuredClone(ALERT_LIBRARY[id]) }));
}

function setServices(state: RawMonitoringState, values: Partial<Record<ServiceId, number>>): void {
  state.services = state.services.map((s) =>
    s.id in values ? { ...s, availability: values[s.id] as number } : s,
  );
}

/** Action stamped with the scenario clock as local `HH:MM`. */
export function nowAction(textKey: string, now: number): RecentAction {
  const d = new Date(now);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return { id: `act-${textKey}`, textKey, time: `${hh}:${mm}` };
}

const range = (prefix: string, n: number): string[] =>
  Array.from({ length: n }, (_, i) => `${prefix}-${String(i + 1).padStart(2, '0')}`);

const SCENARIO_HANDLERS: Record<ScenarioId, ScenarioHandler> = {
  normal() {},

  dbOutage(state, { now }) {
    setStatus(state, 'databases', STATUS.UNAVAILABLE);
    setStatus(state, range('DB', 4), STATUS.UNAVAILABLE);
    setStatus(state, 'applications', STATUS.CRITICAL);
    setStatus(state, ['user-services', 'core-systems'], STATUS.WARNING);
    setStatus(state, ['APP-01', 'APP-02'], STATUS.CRITICAL);
    for (const id of ['c-db-dc', 'c-db-core', 'c-app-db']) {
      setConnectionStatus(state, id, STATUS.CRITICAL, { disconnected: true, abnormal: true });
    }
    setAlerts(state, ['scn-db', 'a1', 'a2', 'a3']);
    state.actions = [nowAction('action.dbFailover', now), ...state.actions];
    setServices(state, { erp: 42, docs: 61, portal: 55 });
    state.responseMs = 890;
    state.traffic.inbound = state.traffic.inbound.map((v, i) => (i > 30 ? Math.round(v * 0.4) : v));
  },

  serverFailure(state, { now }) {
    setStatus(state, 'rack-2', STATUS.CRITICAL);
    setStatus(state, ['applications', 'user-services'], STATUS.WARNING);
    setStatus(state, ['APP-02', 'APP-04'], STATUS.WARNING);
    setConnectionStatus(state, 'c-app-dc', STATUS.WARNING, { abnormal: true });
    setAlerts(state, ['scn-srv', 'a1', 'a2', 'a4']);
    state.actions = [nowAction('action.serverIsolated', now), ...state.actions];
    setServices(state, { portal: 78.4 });
    state.responseMs = 340;
  },

  networkDisconnect(state, { now }) {
    setStatus(state, 'corporate-network', STATUS.UNAVAILABLE);
    setStatus(state, range('DS', 4), STATUS.UNAVAILABLE);
    setStatus(state, 'branches', STATUS.CRITICAL);
    setStatus(state, range('BR', 12), STATUS.WARNING);
    setConnectionStatus(state, 'c-corp-dc', STATUS.UNAVAILABLE, {
      disconnected: true,
      abnormal: true,
    });
    setConnectionStatus(state, 'c-branch-corp', STATUS.UNAVAILABLE, {
      disconnected: true,
      abnormal: true,
    });
    setConnectionStatus(state, 'c-vpn-corp', STATUS.WARNING, { abnormal: true });
    setAlerts(state, ['scn-net', 'a1', 'a3', 'a4']);
    state.actions = [nowAction('action.linkReroute', now), ...state.actions];
    setServices(state, { email: 96.4, portal: 88.2 });
    state.responseMs = 520;
    state.traffic.outbound = state.traffic.outbound.map((v) => Math.round(v * 0.35));
  },

  highLatency(state, { now }) {
    setStatus(state, ['corporate-network', 'branches'], STATUS.WARNING);
    setStatus(state, ['DS-02', 'DS-03', 'BR-03', 'BR-07'], STATUS.WARNING);
    setConnectionStatus(state, 'c-corp-dc', STATUS.WARNING, { abnormal: true });
    setConnectionStatus(state, 'c-branch-corp', STATUS.WARNING, { abnormal: true });
    state.metricOverrides = { 'DS-02': { responseMs: 212 }, 'DS-03': { responseMs: 184 } };
    setAlerts(state, ['scn-lat', 'a1', 'a3', 'a4']);
    state.actions = [nowAction('action.qosReview', now), ...state.actions];
    setServices(state, { email: 98.6, portal: 97.1 });
    state.responseMs = 640;
  },

  appOutage(state, { now }) {
    setStatus(state, ['applications', 'user-services'], STATUS.CRITICAL);
    setStatus(state, range('APP', 5), STATUS.CRITICAL);
    setConnectionStatus(state, 'c-svc-app', STATUS.CRITICAL, { abnormal: true });
    setConnectionStatus(state, 'c-app-dc', STATUS.WARNING, { abnormal: true });
    setAlerts(state, ['scn-app', 'a1', 'a2', 'a3']);
    state.actions = [nowAction('action.appRestart', now), ...state.actions];
    setServices(state, { erp: 12, portal: 8 });
    state.responseMs = 1200;
  },

  cyberThreat(state, { now, random }) {
    // Suspected threat: the IDS is under load, but no infrastructure has failed.
    setStatus(state, 'ids-ips', STATUS.WARNING);
    setStatus(state, 'IDS-02', STATUS.WARNING);
    setConnectionStatus(state, 'c-inet-fw', STATUS.WARNING, { abnormal: true });
    setConnectionStatus(state, 'c-fw-ids', STATUS.WARNING, { abnormal: true });
    setAlerts(state, ['scn-cyber', 'a1', 'a2', 'a3']);
    state.actions = [nowAction('action.idsAlert', now), ...state.actions];
    state.attackWindows = { current24h: 1842, previous24h: 1439 };
    state.attackBars = generateAttackBars(24, random).map((v) => Math.min(1, v * 1.4));
    state.responseMs = 155;
  },

  serviceDegradation(state, { now }) {
    setStatus(state, ['user-services', 'applications'], STATUS.WARNING);
    setStatus(state, ['SVC-02', 'APP-03'], STATUS.WARNING);
    setConnectionStatus(state, 'c-svc-app', STATUS.WARNING, { abnormal: true });
    state.metricOverrides = { 'SVC-02': { responseMs: 2400 } };
    setAlerts(state, ['scn-deg', 'a1', 'a2', 'a3']);
    state.actions = [nowAction('action.capacityReview', now), ...state.actions];
    setServices(state, { portal: 91.5, docs: 97.8 });
    state.responseMs = 480;
  },

  threatBlocked(state, { now }) {
    setAlerts(state, ['scn-block', 'a2', 'a3', 'a4']);
    state.actions = [nowAction('action.fwBlock', now), ...state.actions];
    state.attackWindows = { current24h: 1310, previous24h: 1489 };
  },

  recovery(state, { now }) {
    setAlerts(state, ['scn-rec', 'a1']);
    state.actions = [
      nowAction('action.healthCheck', now),
      nowAction('action.serviceRestored', now),
      ...state.actions,
    ];
  },
};

export function isScenarioId(id: string): id is ScenarioId {
  return Object.hasOwn(SCENARIO_HANDLERS, id);
}

/** Unknown scenario ids fall back to `normal`. */
export function resolveScenarioId(id: string): ScenarioId {
  return isScenarioId(id) ? id : 'normal';
}

/** Builds and derives the monitoring state of a scenario. Selection and focus start empty. */
export function buildScenarioState(
  scenarioId: string,
  { now = Date.now(), random = Math.random }: Partial<ScenarioContext> = {},
): MonitoringState {
  const state = createInitialState(random);
  state.scenarioStartedAt = now;
  SCENARIO_HANDLERS[resolveScenarioId(scenarioId)](state, { now, random });
  return deriveMonitoringState(state, now);
}

/** Selects an asset or device (`null` clears). The id is stored as given. */
export function selectAsset(state: MonitoringState, assetId: string | null): MonitoringState {
  return { ...state, selectedAssetId: assetId };
}

/** Focuses an incident (`null` exits focus). The id is stored as given; see `resolveFocus`. */
export function focusAlert(state: MonitoringState, alertId: string | null): MonitoringState {
  return { ...state, focusAlertId: alertId };
}
