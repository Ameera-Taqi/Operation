/**
 * Centralized monitoring state derivation — the single source of truth.
 *
 * A data provider supplies raw facts (statuses, incidents, services, traffic).
 * Everything the UI shows that can be computed — device counts, distribution,
 * percentages, KPIs, per-entity metrics, link states, incident focus — is
 * derived here once, so no two components can disagree.
 */

import { STATUS, DATA_QUALITY, DEPENDENCIES } from './mock-data.js';

const SEVERITY_ORDER = { critical: 0, warning: 1, unavailable: 2, healthy: 3 };
const STATUS_RANK = { healthy: 0, warning: 1, critical: 2, unavailable: 3 };
const ALERT_STATUS_ORDER = { active: 0, investigating: 1, monitoring: 2, contained: 3, resolved: 4 };
const STALE_AFTER_SEC = 300;

/** Metrics relevant per device kind (others are not shown, not reported as missing). */
const METRIC_PROFILE = {
  network: ['availability', 'responseMs', 'cpu', 'mem', 'trafficMbps'],
  security: ['availability', 'responseMs', 'cpu', 'mem', 'trafficMbps'],
  server: ['availability', 'responseMs', 'cpu', 'mem', 'trafficMbps'],
};

const TRAFFIC_RANGE = {
  edgeRouter: [600, 1200], coreSwitch: [2400, 5200], torSwitch: [600, 1800], distSwitch: [400, 1100],
  accessSwitch: [60, 420], accessPoint: [8, 90], branchRouter: [40, 160], branchSwitch: [20, 120],
  firewallNode: [300, 900], idsSensor: [200, 700], vpnGateway: [60, 240], branchFirewall: [30, 120],
  rack: [800, 2200], dbServer: [120, 480], appServer: [80, 360], systemServer: [60, 260], serviceNode: [90, 380],
};

const RESPONSE_RANGE = { network: [1, 4], security: [2, 8], server: [40, 150] };

function hash(id, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

const lerp = ([a, b], f) => a + (b - a) * f;
const worst = (a, b) => (STATUS_RANK[a] >= STATUS_RANK[b] ? a : b);

function propagateReachability(devices, assetById) {
  const byId = new Map(devices.map((d) => [d.id, d]));
  const statusOf = (id) => byId.get(id)?.status ?? assetById.get(id)?.status;
  // A device whose every uplink is unavailable cannot be reached by monitoring.
  for (let pass = 0; pass < 4; pass++) {
    for (const d of devices) {
      if (d.status === STATUS.UNAVAILABLE) continue;
      if (d.uplinks.length && d.uplinks.every((u) => statusOf(u) === STATUS.UNAVAILABLE)) d.status = STATUS.UNAVAILABLE;
    }
  }
}

function deviceMetrics(d, overrides) {
  const cat = d.category;
  const values = {
    availability: +(99.5 + hash(d.id, 1) * 0.49).toFixed(2),
    responseMs: Math.round(lerp(RESPONSE_RANGE[cat], hash(d.id, 2))),
    cpu: Math.round(16 + hash(d.id, 3) * 40),
    mem: Math.round(28 + hash(d.id, 4) * 42),
    trafficMbps: Math.round(lerp(TRAFFIC_RANGE[d.kind] || [20, 200], hash(d.id, 5))),
  };
  let lastCheckSec = Math.round(5 + hash(d.id, 6) * 25);
  let freshness = 'live';

  if (d.status === STATUS.WARNING) {
    values.cpu = Math.min(96, values.cpu + 34);
    values.responseMs = Math.round(values.responseMs * 2.6);
    values.availability = +(98.2 + hash(d.id, 7)).toFixed(2);
  } else if (d.status === STATUS.CRITICAL) {
    values.cpu = 94 + Math.round(hash(d.id, 8) * 5);
    values.responseMs = Math.round(values.responseMs * 7);
    values.availability = +(62 + hash(d.id, 9) * 20).toFixed(1);
    values.trafficMbps = Math.round(values.trafficMbps * 0.3);
  } else if (d.status === STATUS.UNAVAILABLE) {
    for (const k of ['responseMs', 'cpu', 'mem', 'trafficMbps']) values[k] = null;
    values.availability = +(84 + hash(d.id, 10) * 10).toFixed(1);
    lastCheckSec = 60 + Math.round(hash(d.id, 11) * 540);
    freshness = 'unavailable';
  }
  Object.assign(values, overrides[d.id] || {});

  const stale = DATA_QUALITY.stale[d.id];
  if (stale && freshness === 'live') {
    lastCheckSec = stale;
    freshness = 'stale';
  }
  const missing = DATA_QUALITY.missing[d.id] || [];
  for (const k of missing) values[k] = undefined;
  return { values, keys: METRIC_PROFILE[cat], freshness, lastCheckSec, missing, simulated: true };
}

function aggregateMetrics(children, metrics) {
  const vals = children.map((c) => metrics[c.id].values);
  const avg = (k, only = () => true) => {
    const xs = vals.filter((v, i) => only(children[i]) && typeof v[k] === 'number').map((v) => v[k]);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  };
  const sum = (k) => {
    const xs = vals.filter((v) => typeof v[k] === 'number').map((v) => v[k]);
    return xs.length ? xs.reduce((a, b) => a + b, 0) : null;
  };
  const availability = avg('availability');
  const responseMs = avg('responseMs');
  const cpu = avg('cpu');
  const mem = avg('mem');
  const reporting = children.filter((c) => metrics[c.id].freshness !== 'unavailable');
  const lastCheckSec = reporting.length ? Math.min(...reporting.map((c) => metrics[c.id].lastCheckSec)) : null;
  return {
    values: {
      availability: availability == null ? null : +availability.toFixed(2),
      responseMs: responseMs == null ? null : Math.round(responseMs),
      cpu: cpu == null ? null : Math.round(cpu),
      mem: mem == null ? null : Math.round(mem),
      trafficMbps: sum('trafficMbps'),
    },
    keys: ['availability', 'responseMs', 'cpu', 'mem', 'trafficMbps'],
    freshness: reporting.length ? 'live' : 'unavailable',
    lastCheckSec,
    missing: [],
    simulated: true,
    members: { total: children.length, reporting: reporting.length },
  };
}

/** Splits 100% across categories so rounded shares always total exactly 100. */
function percentShares(counts, total) {
  const keys = Object.keys(counts);
  const raw = keys.map((k) => (total ? (counts[k] / total) * 100 : 0));
  const floors = raw.map(Math.floor);
  let rest = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - floors[i], i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (rest <= 0 || !total) break;
    floors[i] += 1;
    rest -= 1;
  }
  return Object.fromEntries(keys.map((k, i) => [k, floors[i]]));
}

export function deriveMonitoringState(state, now = Date.now()) {
  const assetById = new Map(state.assets.map((a) => [a.id, a]));

  // Racks are both infrastructure assets and monitored devices: the device record wins.
  for (const d of state.devices) {
    const a = assetById.get(d.id);
    if (a) a.status = d.status;
  }
  propagateReachability(state.devices, assetById);

  // Areas with a failed member are at least degraded; explicit scenario status is kept if worse.
  const children = new Map();
  for (const d of state.devices) {
    if (!children.has(d.parent)) children.set(d.parent, []);
    children.get(d.parent).push(d);
  }
  for (const a of state.assets) {
    if (a.type === 'server') continue;
    const kids = children.get(a.id) || [];
    const failed = kids.filter((k) => k.status === STATUS.CRITICAL).length;
    const unreachable = kids.filter((k) => k.status === STATUS.UNAVAILABLE).length;
    if (failed || (kids.length && unreachable / kids.length > 0.25)) a.status = worst(a.status, STATUS.WARNING);
  }

  // Counts and distribution from the device inventory
  const distribution = { healthy: 0, warning: 0, critical: 0, unavailable: 0 };
  const categories = { network: 0, security: 0, server: 0 };
  for (const d of state.devices) {
    distribution[d.status] += 1;
    categories[d.category] += 1;
  }
  const total = state.devices.length;
  state.systemCounts = { totalSystems: total, networkDevices: categories.network, securityDevices: categories.security, servers: categories.server };
  state.distribution = distribution;
  state.distributionPct = percentShares(distribution, total);
  state.healthPct = state.distributionPct.healthy;

  // Metrics: devices first, areas aggregate their members
  const metrics = {};
  for (const d of state.devices) metrics[d.id] = deviceMetrics(d, state.metricOverrides || {});
  for (const a of state.assets) {
    if (a.type === 'server') continue;
    const kids = children.get(a.id) || [];
    metrics[a.id] = kids.length ? aggregateMetrics(kids, metrics) : null;
    if (a.type === 'cloud' && metrics[a.id]) {
      metrics[a.id].keys = ['availability', 'responseMs', 'trafficMbps'];
    }
  }
  state.metrics = metrics;

  // Overall health: any failed area → critical; any degraded system → warning
  const areaStatuses = state.assets.filter((a) => a.type !== 'server').map((a) => a.status);
  if (areaStatuses.some((s) => s === STATUS.CRITICAL || s === STATUS.UNAVAILABLE)) state.overallHealth = STATUS.CRITICAL;
  else if (areaStatuses.includes(STATUS.WARNING) || distribution.warning || distribution.critical) state.overallHealth = STATUS.WARNING;
  else state.overallHealth = STATUS.HEALTHY;

  // KPIs
  const svc = state.services;
  const serverCpu = state.devices
    .filter((d) => d.category === 'server' && typeof metrics[d.id].values.cpu === 'number')
    .map((d) => metrics[d.id].values.cpu);
  state.kpis = {
    availability: +(svc.reduce((s, x) => s + x.availability, 0) / svc.length).toFixed(1),
    responseMs: state.responseMs,
    utilization: serverCpu.length ? Math.round(serverCpu.reduce((a, b) => a + b, 0) / serverCpu.length) : null,
  };

  // Attack attempts: rolling 24 h compared with the preceding 24 h
  const { current24h, previous24h } = state.attackWindows;
  state.attackStats = {
    total24h: current24h,
    previous24h,
    deltaPct: previous24h ? Math.round(((current24h - previous24h) / previous24h) * 100) : 0,
  };

  // Alerts: most important first
  const started = state.scenarioStartedAt || now;
  for (const a of state.alerts) {
    a.detectedAt = started - a.minutesAgo * 60000;
    a.confirmed = a.confidence === 'confirmed';
  }
  const stage = (a) => (ALERT_STATUS_ORDER[a.status] <= 1 ? 0 : ALERT_STATUS_ORDER[a.status] === 2 ? 1 : 2);
  state.alerts.sort(
    (x, y) =>
      stage(x) - stage(y) ||
      SEVERITY_ORDER[x.severity] - SEVERITY_ORDER[y.severity] ||
      x.minutesAgo - y.minutesAgo
  );
  if (state.focusAlertId && !state.alerts.some((a) => a.id === state.focusAlertId)) state.focusAlertId = null;

  state.links = buildLinks(state);
  state.generatedAt = now;
  return state;
}

/** All topology relationships: area links plus each device's defined uplinks. */
function buildLinks(state) {
  const statusOf = new Map([...state.assets, ...state.devices].map((x) => [x.id, x.status]));
  const deviceById = new Map(state.devices.map((d) => [d.id, d]));
  const links = state.connections.map((c) => ({ ...c, level: 'area' }));
  for (const d of state.devices) {
    for (const u of d.uplinks) {
      const a = statusOf.get(d.id);
      const b = statusOf.get(u);
      let status = STATUS.HEALTHY;
      if (a === STATUS.UNAVAILABLE || b === STATUS.UNAVAILABLE) status = STATUS.UNAVAILABLE;
      else if (a === STATUS.CRITICAL) status = STATUS.CRITICAL;
      else if (a === STATUS.WARNING) status = STATUS.WARNING;
      links.push({
        id: `${d.id}>${u}`,
        from: d.id,
        to: u,
        kind: deviceById.get(u)?.kind === d.kind ? 'peer' : 'uplink',
        status,
        disconnected: status === STATUS.UNAVAILABLE,
        level: 'device',
      });
    }
  }
  return links;
}

export function getEntity(state, id) {
  const asset = state.assets.find((a) => a.id === id && a.type !== 'server');
  if (asset) return { kind: 'asset', item: asset };
  const device = state.devices.find((d) => d.id === id);
  if (device) return { kind: 'device', item: device };
  return null;
}

export function getAreaOf(state, id) {
  if (state.assets.some((a) => a.id === id && a.type !== 'server')) return id;
  return state.devices.find((d) => d.id === id)?.parent ?? null;
}

/** Directly connected entities through defined relationships. */
export function connectedIds(state, id) {
  const out = new Set();
  for (const l of state.links) {
    if (l.from === id) out.add(l.to);
    else if (l.to === id) out.add(l.from);
  }
  return [...out];
}

export function dependentsOf(id) {
  return DEPENDENCIES[id] || [];
}

export function alertsFor(state, id) {
  const area = getAreaOf(state, id);
  return state.alerts.filter((a) => a.assetIds.includes(id) || (area === id && a.assetIds.some((x) => getAreaOf(state, x) === id)));
}

/**
 * Entities and relationships for an incident. Areas come from the incident's assets;
 * the path is only what the source reported (empty when the data does not support one).
 */
export function resolveFocus(state, alertId = state.focusAlertId) {
  const alert = state.alerts.find((a) => a.id === alertId);
  if (!alert) return null;
  const ids = new Set(alert.assetIds);
  const areaIds = new Set();
  for (const id of ids) {
    const area = getAreaOf(state, id);
    if (area) areaIds.add(area);
  }
  return {
    alert,
    ids,
    areaIds,
    connIds: new Set(alert.pathConnIds.filter((c) => !c.includes('>'))),
    linkIds: new Set(alert.pathConnIds),
    pathKind: alert.pathConnIds.length ? alert.pathKind : null,
  };
}
