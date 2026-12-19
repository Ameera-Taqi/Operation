/**
 * Simulated monitoring data provider (demo mode).
 * Scenarios set raw facts only; monitoring-state.js derives everything else.
 */

import { STATUS, ALERT_LIBRARY, cloneState, generateAttackBars } from './mock-data.js';
import { deriveMonitoringState } from './monitoring-state.js';

export const SCENARIOS = [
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

function setStatus(state, ids, status) {
  for (const id of [].concat(ids)) {
    const asset = state.assets.find((a) => a.id === id);
    if (asset) asset.status = status;
    const device = state.devices.find((d) => d.id === id);
    if (device) device.status = status;
  }
}

function setConnectionStatus(state, id, status, flags = {}) {
  const conn = state.connections.find((c) => c.id === id);
  if (!conn) return;
  conn.status = status;
  if ('abnormal' in flags) conn.abnormal = flags.abnormal;
  if ('disconnected' in flags) conn.disconnected = flags.disconnected;
}

function setAlerts(state, ids) {
  state.alerts = ids.map((id) => ({ id, ...structuredClone(ALERT_LIBRARY[id]) }));
}

function setServices(state, values) {
  state.services = state.services.map((s) => (s.id in values ? { ...s, availability: values[s.id] } : s));
}

function nowAction(textKey) {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return { id: `act-${textKey}`, textKey, time: `${hh}:${mm}` };
}

const range = (prefix, n) => Array.from({ length: n }, (_, i) => `${prefix}-${String(i + 1).padStart(2, '0')}`);

const scenarioHandlers = {
  normal() {},

  dbOutage(state) {
    setStatus(state, 'databases', STATUS.UNAVAILABLE);
    setStatus(state, range('DB', 4), STATUS.UNAVAILABLE);
    setStatus(state, 'applications', STATUS.CRITICAL);
    setStatus(state, ['user-services', 'core-systems'], STATUS.WARNING);
    setStatus(state, ['APP-01', 'APP-02'], STATUS.CRITICAL);
    for (const id of ['c-db-dc', 'c-db-core', 'c-app-db']) {
      setConnectionStatus(state, id, STATUS.CRITICAL, { disconnected: true, abnormal: true });
    }
    setAlerts(state, ['scn-db', 'a1', 'a2', 'a3']);
    state.actions = [nowAction('action.dbFailover'), ...state.actions];
    setServices(state, { erp: 42, docs: 61, portal: 55 });
    state.responseMs = 890;
    state.traffic.inbound = state.traffic.inbound.map((v, i) => (i > 30 ? Math.round(v * 0.4) : v));
  },

  serverFailure(state) {
    setStatus(state, 'rack-2', STATUS.CRITICAL);
    setStatus(state, ['applications', 'user-services'], STATUS.WARNING);
    setStatus(state, ['APP-02', 'APP-04'], STATUS.WARNING);
    setConnectionStatus(state, 'c-app-dc', STATUS.WARNING, { abnormal: true });
    setAlerts(state, ['scn-srv', 'a1', 'a2', 'a4']);
    state.actions = [nowAction('action.serverIsolated'), ...state.actions];
    setServices(state, { portal: 78.4 });
    state.responseMs = 340;
  },

  networkDisconnect(state) {
    setStatus(state, 'corporate-network', STATUS.UNAVAILABLE);
    setStatus(state, range('DS', 4), STATUS.UNAVAILABLE);
    setStatus(state, 'branches', STATUS.CRITICAL);
    setStatus(state, range('BR', 12), STATUS.WARNING);
    setConnectionStatus(state, 'c-corp-dc', STATUS.UNAVAILABLE, { disconnected: true, abnormal: true });
    setConnectionStatus(state, 'c-branch-corp', STATUS.UNAVAILABLE, { disconnected: true, abnormal: true });
    setConnectionStatus(state, 'c-vpn-corp', STATUS.WARNING, { abnormal: true });
    setAlerts(state, ['scn-net', 'a1', 'a3', 'a4']);
    state.actions = [nowAction('action.linkReroute'), ...state.actions];
    setServices(state, { email: 96.4, portal: 88.2 });
    state.responseMs = 520;
    state.traffic.outbound = state.traffic.outbound.map((v) => Math.round(v * 0.35));
  },

  highLatency(state) {
    setStatus(state, ['corporate-network', 'branches'], STATUS.WARNING);
    setStatus(state, ['DS-02', 'DS-03', 'BR-03', 'BR-07'], STATUS.WARNING);
    setConnectionStatus(state, 'c-corp-dc', STATUS.WARNING, { abnormal: true });
    setConnectionStatus(state, 'c-branch-corp', STATUS.WARNING, { abnormal: true });
    state.metricOverrides = { 'DS-02': { responseMs: 212 }, 'DS-03': { responseMs: 184 } };
    setAlerts(state, ['scn-lat', 'a1', 'a3', 'a4']);
    state.actions = [nowAction('action.qosReview'), ...state.actions];
    setServices(state, { email: 98.6, portal: 97.1 });
    state.responseMs = 640;
  },

  appOutage(state) {
    setStatus(state, ['applications', 'user-services'], STATUS.CRITICAL);
    setStatus(state, range('APP', 5), STATUS.CRITICAL);
    setConnectionStatus(state, 'c-svc-app', STATUS.CRITICAL, { abnormal: true });
    setConnectionStatus(state, 'c-app-dc', STATUS.WARNING, { abnormal: true });
    setAlerts(state, ['scn-app', 'a1', 'a2', 'a3']);
    state.actions = [nowAction('action.appRestart'), ...state.actions];
    setServices(state, { erp: 12, portal: 8 });
    state.responseMs = 1200;
  },

  cyberThreat(state) {
    // Suspected threat: the IDS is under load, but no infrastructure has failed.
    setStatus(state, 'ids-ips', STATUS.WARNING);
    setStatus(state, 'IDS-02', STATUS.WARNING);
    setConnectionStatus(state, 'c-inet-fw', STATUS.WARNING, { abnormal: true });
    setConnectionStatus(state, 'c-fw-ids', STATUS.WARNING, { abnormal: true });
    setAlerts(state, ['scn-cyber', 'a1', 'a2', 'a3']);
    state.actions = [nowAction('action.idsAlert'), ...state.actions];
    state.attackWindows = { current24h: 1842, previous24h: 1439 };
    state.attackBars = generateAttackBars().map((v) => Math.min(1, v * 1.4));
    state.responseMs = 155;
  },

  serviceDegradation(state) {
    setStatus(state, ['user-services', 'applications'], STATUS.WARNING);
    setStatus(state, ['SVC-02', 'APP-03'], STATUS.WARNING);
    setConnectionStatus(state, 'c-svc-app', STATUS.WARNING, { abnormal: true });
    state.metricOverrides = { 'SVC-02': { responseMs: 2400 } };
    setAlerts(state, ['scn-deg', 'a1', 'a2', 'a3']);
    state.actions = [nowAction('action.capacityReview'), ...state.actions];
    setServices(state, { portal: 91.5, docs: 97.8 });
    state.responseMs = 480;
  },

  threatBlocked(state) {
    setAlerts(state, ['scn-block', 'a2', 'a3', 'a4']);
    state.actions = [nowAction('action.fwBlock'), ...state.actions];
    state.attackWindows = { current24h: 1310, previous24h: 1489 };
  },

  recovery(state) {
    setAlerts(state, ['scn-rec', 'a1']);
    state.actions = [nowAction('action.healthCheck'), nowAction('action.serviceRestored'), ...state.actions];
  },
};

/**
 * Implements the monitoring provider contract used by the UI:
 * subscribe(fn) · getState() · selectAsset(id) · focusAlert(id) · applyScenario(id).
 * A real integration would replace this class and keep the same contract.
 */
export class SimulationEngine {
  constructor() {
    this.isSimulated = true;
    this.scenarioId = 'normal';
    this.listeners = new Set();
    this.state = this._build('normal');
  }

  _build(scenarioId) {
    const state = cloneState();
    state.scenarioStartedAt = Date.now();
    (scenarioHandlers[scenarioId] || scenarioHandlers.normal)(state);
    return deriveMonitoringState(state);
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** reason: 'scenario' | 'selection' | 'focus' — lets views skip unnecessary rebuilds. */
  emit(reason) {
    for (const fn of this.listeners) fn(this.state, reason);
  }

  getState() {
    return this.state;
  }

  getScenarioId() {
    return this.scenarioId;
  }

  selectAsset(assetId) {
    this.state.selectedAssetId = assetId;
    this.emit('selection');
  }

  focusAlert(alertId) {
    this.state.focusAlertId = alertId;
    this.emit('focus');
  }

  applyScenario(scenarioId) {
    this.scenarioId = scenarioHandlers[scenarioId] ? scenarioId : 'normal';
    this.state = this._build(this.scenarioId);
    this.emit('scenario');
  }
}
