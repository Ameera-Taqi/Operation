/**
 * Development-only scenario engine.
 * Mutates shared simulated state consistently across panels and both viz modes.
 */

import {
  STATUS,
  DEPENDENCIES,
  cloneState,
  generateTrafficSeries,
  generateAttackBars,
} from './mock-data.js';

export const SCENARIOS = [
  { id: 'normal', labelKey: 'scenario.normal' },
  { id: 'dbOutage', labelKey: 'scenario.dbOutage' },
  { id: 'serverFailure', labelKey: 'scenario.serverFailure' },
  { id: 'networkDisconnect', labelKey: 'scenario.networkDisconnect' },
  { id: 'appOutage', labelKey: 'scenario.appOutage' },
  { id: 'cyberThreat', labelKey: 'scenario.cyberThreat' },
  { id: 'threatBlocked', labelKey: 'scenario.threatBlocked' },
  { id: 'recovery', labelKey: 'scenario.recovery' },
];

function setAssetStatus(state, id, status) {
  const asset = state.assets.find((a) => a.id === id);
  if (asset) asset.status = status;
}

function setConnectionStatus(state, id, status, flags = {}) {
  const conn = state.connections.find((c) => c.id === id);
  if (!conn) return;
  conn.status = status;
  if ('abnormal' in flags) conn.abnormal = flags.abnormal;
  if ('disconnected' in flags) conn.disconnected = flags.disconnected;
}

function markDependents(state, rootId, status) {
  const deps = DEPENDENCIES[rootId] || [];
  for (const id of deps) {
    setAssetStatus(state, id, status);
  }
  return deps;
}

function recomputeOverall(state) {
  const statuses = state.assets.map((a) => a.status);
  const activeCriticalIncidents = (state.alerts || []).some(
    (a) =>
      a.confirmed &&
      a.severity === STATUS.CRITICAL &&
      a.category !== 'recovery' &&
      a.category !== 'security'
  );
  const activeSecurityCritical = (state.alerts || []).some(
    (a) => a.confirmed && a.severity === STATUS.CRITICAL && a.category === 'security'
  );

  if (statuses.includes(STATUS.CRITICAL) || statuses.includes(STATUS.UNAVAILABLE)) {
    state.overallHealth = STATUS.CRITICAL;
  } else if (statuses.includes(STATUS.WARNING) || activeCriticalIncidents) {
    // Do not report fully healthy while non-security critical incidents remain active
    state.overallHealth = STATUS.WARNING;
  } else if (activeSecurityCritical) {
    state.overallHealth = STATUS.WARNING;
  } else {
    state.overallHealth = STATUS.HEALTHY;
  }

  const base = { healthy: 131, warning: 7, critical: 2, unavailable: 2 };
  const impacted = state.assets.filter(
    (a) => a.status !== STATUS.HEALTHY && !['rack-1', 'rack-2', 'rack-3'].includes(a.id)
  ).length;
  if (state.overallHealth === STATUS.HEALTHY) {
    state.distribution = base;
  } else if (state.overallHealth === STATUS.WARNING) {
    state.distribution = {
      healthy: Math.max(120, base.healthy - 3 - impacted),
      warning: base.warning + 2 + Math.max(1, impacted),
      critical: base.critical,
      unavailable: base.unavailable,
    };
  } else {
    const crit = state.assets.filter((a) => a.status === STATUS.CRITICAL).length;
    const unavail = state.assets.filter((a) => a.status === STATUS.UNAVAILABLE).length;
    state.distribution = {
      healthy: Math.max(110, base.healthy - 8 - impacted),
      warning: base.warning + 3,
      critical: base.critical + Math.max(1, crit),
      unavailable: base.unavailable + Math.max(0, unavail),
    };
  }
}

function nowAction(textKey) {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return { id: `act-${Date.now()}`, textKey, time: `${hh}:${mm}` };
}

const scenarioHandlers = {
  normal(state) {
    state.activeIncident = null;
    state.alerts = structuredClone(cloneState().alerts);
    state.actions = structuredClone(cloneState().actions);
    state.services = structuredClone(cloneState().services);
    state.kpis = structuredClone(cloneState().kpis);
    state.attackStats = { total24h: 1248, deltaPct: -37 };
    state.traffic = generateTrafficSeries();
    state.attackBars = generateAttackBars();
  },

  dbOutage(state) {
    setAssetStatus(state, 'databases', STATUS.UNAVAILABLE);
    const deps = markDependents(state, 'databases', STATUS.CRITICAL);
    setConnectionStatus(state, 'c-db-dc', STATUS.CRITICAL, { disconnected: true, abnormal: true });
    setConnectionStatus(state, 'c-db-core', STATUS.CRITICAL, { disconnected: true, abnormal: true });
    setConnectionStatus(state, 'c-app-db', STATUS.CRITICAL, { disconnected: true, abnormal: true });

    state.activeIncident = {
      confirmedAssetId: 'databases',
      suspectedCause: 'databases',
      confirmed: true,
      dependentIds: deps,
      titleKey: 'alert.dbDown',
    };

    state.alerts = [
      {
        id: 'scn-db',
        severity: STATUS.CRITICAL,
        titleKey: 'alert.dbDown',
        descKey: 'alert.dbDownDesc',
        minutesAgo: 1,
        assetIds: ['databases', 'applications', 'user-services'],
        confirmed: true,
        category: 'database',
      },
      ...state.alerts.slice(0, 3),
    ];
    state.actions = [nowAction('action.dbFailover'), ...state.actions];
    state.services = state.services.map((s) => {
      if (s.id === 'erp') return { ...s, availability: 42 };
      if (s.id === 'docs') return { ...s, availability: 61 };
      if (s.id === 'portal') return { ...s, availability: 55 };
      return s;
    });
    state.kpis = { availability: 91.2, responseMs: 890, utilization: 78 };
    state.traffic = generateTrafficSeries();
    state.traffic.inbound = state.traffic.inbound.map((v, i) => (i > 30 ? v * 0.4 : v));
  },

  serverFailure(state) {
    setAssetStatus(state, 'rack-2', STATUS.CRITICAL);
    setAssetStatus(state, 'applications', STATUS.WARNING);
    setAssetStatus(state, 'user-services', STATUS.WARNING);
    markDependents(state, 'rack-2', STATUS.WARNING);

    state.activeIncident = {
      confirmedAssetId: 'rack-2',
      suspectedCause: 'rack-2',
      confirmed: true,
      dependentIds: DEPENDENCIES['rack-2'] || [],
      titleKey: 'alert.serverFail',
    };

    state.alerts = [
      {
        id: 'scn-srv',
        severity: STATUS.CRITICAL,
        titleKey: 'alert.serverFail',
        descKey: 'alert.serverFailDesc',
        minutesAgo: 0,
        assetIds: ['rack-2', 'applications'],
        confirmed: true,
        category: 'server',
      },
      ...state.alerts.slice(0, 3),
    ];
    state.actions = [nowAction('action.serverIsolated'), ...state.actions];
    state.services = state.services.map((s) =>
      s.id === 'portal' ? { ...s, availability: 78.4 } : s
    );
    state.kpis = { availability: 96.1, responseMs: 340, utilization: 71 };
  },

  networkDisconnect(state) {
    setAssetStatus(state, 'corporate-network', STATUS.UNAVAILABLE);
    setAssetStatus(state, 'branches', STATUS.CRITICAL);
    setConnectionStatus(state, 'c-corp-dc', STATUS.UNAVAILABLE, {
      disconnected: true,
      abnormal: true,
    });
    setConnectionStatus(state, 'c-branch-corp', STATUS.UNAVAILABLE, {
      disconnected: true,
      abnormal: true,
    });

    state.activeIncident = {
      confirmedAssetId: 'corporate-network',
      suspectedCause: 'corporate-network',
      confirmed: true,
      dependentIds: ['branches', 'user-services'],
      titleKey: 'alert.netDown',
    };

    state.alerts = [
      {
        id: 'scn-net',
        severity: STATUS.CRITICAL,
        titleKey: 'alert.netDown',
        descKey: 'alert.netDownDesc',
        minutesAgo: 0,
        assetIds: ['corporate-network', 'branches'],
        confirmed: true,
        category: 'network',
      },
      ...state.alerts.slice(0, 3),
    ];
    state.actions = [nowAction('action.linkReroute'), ...state.actions];
    state.kpis = { availability: 94.5, responseMs: 520, utilization: 55 };
    state.traffic = generateTrafficSeries();
    state.traffic.outbound = state.traffic.outbound.map((v) => v * 0.35);
  },

  appOutage(state) {
    setAssetStatus(state, 'applications', STATUS.CRITICAL);
    setAssetStatus(state, 'user-services', STATUS.CRITICAL);
    setConnectionStatus(state, 'c-svc-app', STATUS.CRITICAL, { abnormal: true });
    setConnectionStatus(state, 'c-app-dc', STATUS.WARNING, { abnormal: true });

    state.activeIncident = {
      confirmedAssetId: 'applications',
      suspectedCause: 'applications',
      confirmed: true,
      dependentIds: ['user-services'],
      titleKey: 'alert.appDown',
    };

    state.alerts = [
      {
        id: 'scn-app',
        severity: STATUS.CRITICAL,
        titleKey: 'alert.appDown',
        descKey: 'alert.appDownDesc',
        minutesAgo: 0,
        assetIds: ['applications', 'user-services'],
        confirmed: true,
        category: 'application',
      },
      ...state.alerts.slice(0, 3),
    ];
    state.actions = [nowAction('action.appRestart'), ...state.actions];
    state.services = state.services.map((s) => {
      if (s.id === 'erp') return { ...s, availability: 12 };
      if (s.id === 'portal') return { ...s, availability: 8 };
      return s;
    });
    state.kpis = { availability: 88.0, responseMs: 1200, utilization: 40 };
  },

  cyberThreat(state) {
    setAssetStatus(state, 'ids-ips', STATUS.WARNING);
    setAssetStatus(state, 'firewall', STATUS.WARNING);
    setAssetStatus(state, 'internet', STATUS.WARNING);
    setConnectionStatus(state, 'c-inet-fw', STATUS.WARNING, { abnormal: true });
    setConnectionStatus(state, 'c-fw-ids', STATUS.WARNING, { abnormal: true });

    state.activeIncident = {
      confirmedAssetId: 'ids-ips',
      suspectedCause: 'internet',
      confirmed: false,
      dependentIds: ['firewall', 'dc-core'],
      titleKey: 'alert.cyberThreat',
    };

    state.alerts = [
      {
        id: 'scn-cyber',
        severity: STATUS.CRITICAL,
        titleKey: 'alert.cyberThreat',
        descKey: 'alert.cyberThreatDesc',
        minutesAgo: 0,
        assetIds: ['ids-ips', 'firewall', 'internet'],
        confirmed: false,
        category: 'security',
      },
      ...state.alerts.slice(0, 3),
    ];
    state.actions = [nowAction('action.idsAlert'), ...state.actions];
    state.attackStats = { total24h: 1842, deltaPct: 28 };
    state.attackBars = generateAttackBars().map((v) => Math.min(1, v * 1.4));
    state.kpis = { availability: 99.5, responseMs: 155, utilization: 68 };
  },

  threatBlocked(state) {
    setAssetStatus(state, 'firewall', STATUS.HEALTHY);
    setAssetStatus(state, 'ids-ips', STATUS.HEALTHY);
    setConnectionStatus(state, 'c-inet-fw', STATUS.HEALTHY, { abnormal: false });

    state.activeIncident = {
      confirmedAssetId: 'firewall',
      suspectedCause: 'internet',
      confirmed: true,
      dependentIds: [],
      titleKey: 'alert.threatBlocked',
      blocked: true,
    };

    state.alerts = [
      {
        id: 'scn-block',
        severity: STATUS.CRITICAL,
        titleKey: 'alert.threatBlocked',
        descKey: 'alert.threatBlockedDesc',
        minutesAgo: 0,
        assetIds: ['firewall'],
        confirmed: true,
        category: 'security',
      },
      ...state.alerts.filter((a) => a.id !== 'a1').slice(0, 3),
    ];
    state.actions = [nowAction('action.fwBlock'), ...state.actions];
    state.attackStats = { total24h: 1310, deltaPct: -12 };
  },

  recovery(state) {
    // Start from a degraded posture then recover
    scenarioHandlers.dbOutage(state);
    // Recover
    for (const a of state.assets) a.status = STATUS.HEALTHY;
    for (const c of state.connections) {
      c.status = STATUS.HEALTHY;
      c.abnormal = false;
      c.disconnected = false;
    }
    state.activeIncident = {
      confirmedAssetId: 'databases',
      suspectedCause: null,
      confirmed: true,
      dependentIds: [],
      titleKey: 'alert.recovered',
      recovered: true,
    };
    state.alerts = [
      {
        id: 'scn-rec',
        severity: STATUS.HEALTHY,
        titleKey: 'alert.recovered',
        descKey: 'alert.recoveredDesc',
        minutesAgo: 0,
        assetIds: ['databases', 'applications', 'user-services'],
        confirmed: true,
        category: 'recovery',
      },
      ...state.alerts.slice(1, 4),
    ];
    state.actions = [nowAction('action.healthCheck'), nowAction('action.serviceRestored'), ...state.actions];
    state.services = structuredClone(cloneState().services);
    state.kpis = structuredClone(cloneState().kpis);
    state.alerts = state.alerts.filter((a) => a.category === 'recovery').concat(
      structuredClone(cloneState().alerts).filter((a) => a.category === 'security').slice(0, 1)
    );
  },
};

export class SimulationEngine {
  constructor() {
    this.state = cloneState();
    this.scenarioId = 'normal';
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this.state, this.scenarioId);
  }

  getState() {
    return this.state;
  }

  getScenarioId() {
    return this.scenarioId;
  }

  selectAsset(assetId) {
    this.state.selectedAssetId = assetId;
    this.emit();
  }

  applyScenario(scenarioId) {
    this.state = cloneState();
    this.state.selectedAssetId = null;
    this.scenarioId = scenarioId;
    const handler = scenarioHandlers[scenarioId] || scenarioHandlers.normal;
    handler(this.state);
    recomputeOverall(this.state);
    // Health already computed by recomputeOverall (considers assets + active incidents)
    this.emit();
  }
}
