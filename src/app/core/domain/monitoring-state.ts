/**
 * Centralized monitoring state derivation — the single source of truth (port of
 * `legacy/scripts/monitoring-state.js`).
 *
 * A provider supplies raw facts (statuses, incidents, services, traffic). Everything the UI shows
 * that can be computed — device counts, distribution, percentages, KPIs, per-entity metrics, link
 * states, incident focus — is derived here once, so no two components can disagree.
 */
import {
  Alert,
  AlertStatus,
  Device,
  DeviceCategory,
  DeviceKind,
  EntityMetrics,
  EntityRef,
  IncidentFocus,
  InfrastructureAsset,
  Link,
  MetricKey,
  MetricOverrides,
  MetricValues,
  MonitoringState,
  OperationalStatus,
  RawMonitoringState,
  STATUS,
  StatusDistribution,
} from '../models';
import { DATA_QUALITY, DEPENDENCIES } from './mock-data';

const SEVERITY_ORDER: Record<OperationalStatus, number> = {
  critical: 0,
  warning: 1,
  unavailable: 2,
  healthy: 3,
};
const STATUS_RANK: Record<OperationalStatus, number> = {
  healthy: 0,
  warning: 1,
  critical: 2,
  unavailable: 3,
};
const ALERT_STATUS_ORDER: Record<AlertStatus, number> = {
  active: 0,
  investigating: 1,
  monitoring: 2,
  contained: 3,
  resolved: 4,
};

const METRIC_KEYS: MetricKey[] = ['availability', 'responseMs', 'cpu', 'mem', 'trafficMbps'];

/** Metrics relevant per device category (others are not shown, not reported as missing). */
const METRIC_PROFILE: Record<DeviceCategory, MetricKey[]> = {
  network: ['availability', 'responseMs', 'cpu', 'mem', 'trafficMbps'],
  security: ['availability', 'responseMs', 'cpu', 'mem', 'trafficMbps'],
  server: ['availability', 'responseMs', 'cpu', 'mem', 'trafficMbps'],
};

type Range = readonly [number, number];

const TRAFFIC_RANGE: Partial<Record<DeviceKind, Range>> = {
  edgeRouter: [600, 1200],
  coreSwitch: [2400, 5200],
  torSwitch: [600, 1800],
  distSwitch: [400, 1100],
  accessSwitch: [60, 420],
  accessPoint: [8, 90],
  branchRouter: [40, 160],
  branchSwitch: [20, 120],
  firewallNode: [300, 900],
  idsSensor: [200, 700],
  vpnGateway: [60, 240],
  branchFirewall: [30, 120],
  rack: [800, 2200],
  dbServer: [120, 480],
  appServer: [80, 360],
  systemServer: [60, 260],
  serviceNode: [90, 380],
};

const RESPONSE_RANGE: Record<DeviceCategory, Range> = {
  network: [1, 4],
  security: [2, 8],
  server: [40, 150],
};

/** Deterministic per-entity value in [0, 1) (FNV-1a). */
function hash(id: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

const lerp = ([a, b]: Range, f: number): number => a + (b - a) * f;
const worst = (a: OperationalStatus, b: OperationalStatus): OperationalStatus =>
  STATUS_RANK[a] >= STATUS_RANK[b] ? a : b;

function propagateReachability(
  devices: Device[],
  assetById: Map<string, InfrastructureAsset>,
): void {
  const byId = new Map(devices.map((d) => [d.id, d]));
  const statusOf = (id: string): OperationalStatus | undefined =>
    byId.get(id)?.status ?? assetById.get(id)?.status;
  // A device whose every uplink is unavailable cannot be reached by monitoring.
  for (let pass = 0; pass < 4; pass++) {
    for (const d of devices) {
      if (d.status === STATUS.UNAVAILABLE) continue;
      if (d.uplinks.length && d.uplinks.every((u) => statusOf(u) === STATUS.UNAVAILABLE))
        d.status = STATUS.UNAVAILABLE;
    }
  }
}

function deviceMetrics(d: Device, overrides: MetricOverrides): EntityMetrics {
  const cat = d.category;
  const values: MetricValues = {
    availability: +(99.5 + hash(d.id, 1) * 0.49).toFixed(2),
    responseMs: Math.round(lerp(RESPONSE_RANGE[cat], hash(d.id, 2))),
    cpu: Math.round(16 + hash(d.id, 3) * 40),
    mem: Math.round(28 + hash(d.id, 4) * 42),
    trafficMbps: Math.round(lerp(TRAFFIC_RANGE[d.kind] || [20, 200], hash(d.id, 5))),
  };
  let lastCheckSec = Math.round(5 + hash(d.id, 6) * 25);
  let freshness: EntityMetrics['freshness'] = 'live';

  if (d.status === STATUS.WARNING) {
    values.cpu = Math.min(96, (values.cpu as number) + 34);
    values.responseMs = Math.round((values.responseMs as number) * 2.6);
    values.availability = +(98.2 + hash(d.id, 7)).toFixed(2);
  } else if (d.status === STATUS.CRITICAL) {
    values.cpu = 94 + Math.round(hash(d.id, 8) * 5);
    values.responseMs = Math.round((values.responseMs as number) * 7);
    values.availability = +(62 + hash(d.id, 9) * 20).toFixed(1);
    values.trafficMbps = Math.round((values.trafficMbps as number) * 0.3);
  } else if (d.status === STATUS.UNAVAILABLE) {
    for (const k of ['responseMs', 'cpu', 'mem', 'trafficMbps'] as const) values[k] = null;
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

function aggregateMetrics(
  children: Device[],
  metrics: Record<string, EntityMetrics | null>,
): EntityMetrics {
  const metricsOf = (c: Device): EntityMetrics => metrics[c.id] as EntityMetrics;
  const vals = children.map((c) => metricsOf(c).values);
  const avg = (k: MetricKey): number | null => {
    const xs = vals.map((v) => v[k]).filter((x): x is number => typeof x === 'number');
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  };
  const sum = (k: MetricKey): number | null => {
    const xs = vals.map((v) => v[k]).filter((x): x is number => typeof x === 'number');
    return xs.length ? xs.reduce((a, b) => a + b, 0) : null;
  };
  const availability = avg('availability');
  const responseMs = avg('responseMs');
  const cpu = avg('cpu');
  const mem = avg('mem');
  const reporting = children.filter((c) => metricsOf(c).freshness !== 'unavailable');
  const lastCheckSec = reporting.length
    ? Math.min(...reporting.map((c) => metricsOf(c).lastCheckSec as number))
    : null;
  return {
    values: {
      availability: availability == null ? null : +availability.toFixed(2),
      responseMs: responseMs == null ? null : Math.round(responseMs),
      cpu: cpu == null ? null : Math.round(cpu),
      mem: mem == null ? null : Math.round(mem),
      trafficMbps: sum('trafficMbps'),
    },
    keys: [...METRIC_KEYS],
    freshness: reporting.length ? 'live' : 'unavailable',
    lastCheckSec,
    missing: [],
    simulated: true,
    members: { total: children.length, reporting: reporting.length },
  };
}

/** Splits 100% across categories so rounded shares always total exactly 100. */
function percentShares(counts: StatusDistribution, total: number): StatusDistribution {
  const keys = Object.keys(counts) as OperationalStatus[];
  const raw = keys.map((k) => (total ? (counts[k] / total) * 100 : 0));
  const floors = raw.map((r) => Math.floor(r));
  let rest = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i): [number, number] => [r - (floors[i] as number), i])
    .sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (rest <= 0 || !total) break;
    floors[i] = (floors[i] as number) + 1;
    rest -= 1;
  }
  return Object.fromEntries(keys.map((k, i) => [k, floors[i]])) as StatusDistribution;
}

/**
 * Derives the monitoring state from raw facts. Pure: the input is not modified.
 * `now` is the derivation time; alerts are timed from `scenarioStartedAt` (or `now`).
 */
export function deriveMonitoringState(
  raw: RawMonitoringState,
  now: number = Date.now(),
): MonitoringState {
  const state = structuredClone(raw);
  const assetById = new Map(state.assets.map((a) => [a.id, a]));

  // Racks are both infrastructure assets and monitored devices: the device record wins.
  for (const d of state.devices) {
    const a = assetById.get(d.id);
    if (a) a.status = d.status;
  }
  propagateReachability(state.devices, assetById);

  // Areas with a failed member are at least degraded; explicit scenario status is kept if worse.
  const children = new Map<string, Device[]>();
  for (const d of state.devices) {
    if (!children.has(d.parent)) children.set(d.parent, []);
    children.get(d.parent)?.push(d);
  }
  for (const a of state.assets) {
    if (a.type === 'server') continue;
    const kids = children.get(a.id) || [];
    const failed = kids.filter((k) => k.status === STATUS.CRITICAL).length;
    const unreachable = kids.filter((k) => k.status === STATUS.UNAVAILABLE).length;
    if (failed || (kids.length && unreachable / kids.length > 0.25))
      a.status = worst(a.status, STATUS.WARNING);
  }

  // Counts and distribution from the device inventory
  const distribution: StatusDistribution = { healthy: 0, warning: 0, critical: 0, unavailable: 0 };
  const categories: Record<DeviceCategory, number> = { network: 0, security: 0, server: 0 };
  for (const d of state.devices) {
    distribution[d.status] += 1;
    categories[d.category] += 1;
  }
  const total = state.devices.length;
  const systemCounts = {
    totalSystems: total,
    networkDevices: categories.network,
    securityDevices: categories.security,
    servers: categories.server,
  };
  const distributionPct = percentShares(distribution, total);
  const healthPct = distributionPct.healthy;

  // Metrics: devices first, areas aggregate their members
  const metrics: Record<string, EntityMetrics | null> = {};
  for (const d of state.devices) metrics[d.id] = deviceMetrics(d, state.metricOverrides || {});
  for (const a of state.assets) {
    if (a.type === 'server') continue;
    const kids = children.get(a.id) || [];
    const areaMetrics = kids.length ? aggregateMetrics(kids, metrics) : null;
    if (a.type === 'cloud' && areaMetrics)
      areaMetrics.keys = ['availability', 'responseMs', 'trafficMbps'];
    metrics[a.id] = areaMetrics;
  }

  // Overall health: any failed area → critical; any degraded system → warning
  const areaStatuses = state.assets.filter((a) => a.type !== 'server').map((a) => a.status);
  let overallHealth: OperationalStatus;
  if (areaStatuses.some((s) => s === STATUS.CRITICAL || s === STATUS.UNAVAILABLE))
    overallHealth = STATUS.CRITICAL;
  else if (areaStatuses.includes(STATUS.WARNING) || distribution.warning || distribution.critical)
    overallHealth = STATUS.WARNING;
  else overallHealth = STATUS.HEALTHY;

  // KPIs
  const svc = state.services;
  const serverCpu = state.devices
    .map((d) => (d.category === 'server' ? metrics[d.id]?.values.cpu : undefined))
    .filter((x): x is number => typeof x === 'number');
  const kpis = {
    availability: +(svc.reduce((s, x) => s + x.availability, 0) / svc.length).toFixed(1),
    responseMs: state.responseMs,
    utilization: serverCpu.length
      ? Math.round(serverCpu.reduce((a, b) => a + b, 0) / serverCpu.length)
      : null,
  };

  // Attack attempts: rolling 24 h compared with the preceding 24 h
  const { current24h, previous24h } = state.attackWindows;
  const attackStats = {
    total24h: current24h,
    previous24h,
    deltaPct: previous24h ? Math.round(((current24h - previous24h) / previous24h) * 100) : 0,
  };

  // Alerts: most important first
  const started = state.scenarioStartedAt || now;
  const alerts: Alert[] = state.alerts.map((a) =>
    Object.assign(a, {
      detectedAt: started - a.minutesAgo * 60000,
      confirmed: a.confidence === 'confirmed',
    }),
  );
  const stage = (a: Alert): number =>
    ALERT_STATUS_ORDER[a.status] <= 1 ? 0 : ALERT_STATUS_ORDER[a.status] === 2 ? 1 : 2;
  alerts.sort(
    (x, y) =>
      stage(x) - stage(y) ||
      SEVERITY_ORDER[x.severity] - SEVERITY_ORDER[y.severity] ||
      x.minutesAgo - y.minutesAgo,
  );
  const focusAlertId =
    state.focusAlertId && !alerts.some((a) => a.id === state.focusAlertId)
      ? null
      : state.focusAlertId;

  return {
    ...state,
    alerts,
    focusAlertId,
    systemCounts,
    distribution,
    distributionPct,
    healthPct,
    metrics,
    overallHealth,
    kpis,
    attackStats,
    links: buildLinks(state.assets, state.devices, state.connections),
    generatedAt: now,
  };
}

/** All topology relationships: area links plus each device's defined uplinks. */
function buildLinks(
  assets: InfrastructureAsset[],
  devices: Device[],
  connections: RawMonitoringState['connections'],
): Link[] {
  const statusOf = new Map<string, OperationalStatus>(
    [...assets, ...devices].map((x) => [x.id, x.status]),
  );
  const deviceById = new Map(devices.map((d) => [d.id, d]));
  const links: Link[] = connections.map((c) => ({ ...c, level: 'area' }));
  for (const d of devices) {
    for (const u of d.uplinks) {
      const a = statusOf.get(d.id);
      const b = statusOf.get(u);
      let status: OperationalStatus = STATUS.HEALTHY;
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

/** Areas resolve as assets; racks and other monitored systems resolve as devices. */
export function getEntity(state: MonitoringState, id: string): EntityRef | null {
  const asset = state.assets.find((a) => a.id === id && a.type !== 'server');
  if (asset) return { kind: 'asset', item: asset };
  const device = state.devices.find((d) => d.id === id);
  if (device) return { kind: 'device', item: device };
  return null;
}

export function getAreaOf(state: MonitoringState, id: string): string | null {
  if (state.assets.some((a) => a.id === id && a.type !== 'server')) return id;
  return state.devices.find((d) => d.id === id)?.parent ?? null;
}

/** Directly connected entities through defined relationships. */
export function connectedIds(state: MonitoringState, id: string): string[] {
  const out = new Set<string>();
  for (const l of state.links) {
    if (l.from === id) out.add(l.to);
    else if (l.to === id) out.add(l.from);
  }
  return [...out];
}

export function dependentsOf(id: string): readonly string[] {
  return DEPENDENCIES[id] || [];
}

export function alertsFor(state: MonitoringState, id: string): Alert[] {
  const area = getAreaOf(state, id);
  return state.alerts.filter(
    (a) =>
      a.assetIds.includes(id) ||
      (area === id && a.assetIds.some((x) => getAreaOf(state, x) === id)),
  );
}

/**
 * Entities and relationships for an incident. Areas come from the incident's assets; the path is
 * only what the source reported (empty when the data does not support one).
 */
export function resolveFocus(
  state: MonitoringState,
  alertId: string | null = state.focusAlertId,
): IncidentFocus | null {
  const alert = state.alerts.find((a) => a.id === alertId);
  if (!alert) return null;
  const ids = new Set(alert.assetIds);
  const areaIds = new Set<string>();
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
