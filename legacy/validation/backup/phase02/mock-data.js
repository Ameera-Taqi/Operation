/**
 * Simulated asset, connection, incident, and metrics data.
 * Shared by both visualization modes and dashboard panels.
 */

export const STATUS = {
  HEALTHY: 'healthy',
  WARNING: 'warning',
  CRITICAL: 'critical',
  UNAVAILABLE: 'unavailable',
};

/** Base inventory — positions used by infrastructure isometric layout */
export const ASSETS = [
  {
    id: 'dc-core',
    type: 'datacenter',
    labelKey: 'asset.datacenter',
    position: { x: 0, y: 0, z: 0 },
    status: STATUS.HEALTHY,
    metrics: { cpu: 42, mem: 58, availability: 99.9 },
    adminTool: 'https://example.local/dc-console',
  },
  {
    id: 'rack-1',
    type: 'server',
    labelKey: 'asset.rack1',
    parent: 'dc-core',
    position: { x: -1.2, y: 0, z: 0.3 },
    status: STATUS.HEALTHY,
    metrics: { cpu: 38, mem: 55, availability: 99.8 },
    adminTool: 'https://example.local/servers',
  },
  {
    id: 'rack-2',
    type: 'server',
    labelKey: 'asset.rack2',
    parent: 'dc-core',
    position: { x: 0, y: 0, z: 0.3 },
    status: STATUS.HEALTHY,
    metrics: { cpu: 61, mem: 70, availability: 99.7 },
    adminTool: 'https://example.local/servers',
  },
  {
    id: 'rack-3',
    type: 'server',
    labelKey: 'asset.rack3',
    parent: 'dc-core',
    position: { x: 1.2, y: 0, z: 0.3 },
    status: STATUS.HEALTHY,
    metrics: { cpu: 45, mem: 52, availability: 99.9 },
    adminTool: 'https://example.local/servers',
  },
  {
    id: 'internet',
    type: 'cloud',
    labelKey: 'asset.internet',
    position: { x: 0, y: 0, z: -4.7 },
    status: STATUS.HEALTHY,
    metrics: { latency: 12, availability: 100 },
    adminTool: null,
  },
  {
    id: 'firewall',
    type: 'firewall',
    labelKey: 'asset.firewall',
    position: { x: -3.1, y: 0, z: -3.1 },
    status: STATUS.HEALTHY,
    metrics: { blockedToday: 312, rules: 148 },
    adminTool: 'https://example.local/firewall',
  },
  {
    id: 'ids-ips',
    type: 'security',
    labelKey: 'asset.ids',
    position: { x: 3.1, y: 0, z: -3.1 },
    status: STATUS.HEALTHY,
    metrics: { detections: 18, blocked: 14 },
    adminTool: 'https://example.local/ids',
  },
  {
    id: 'vpn',
    type: 'vpn',
    labelKey: 'asset.vpn',
    position: { x: 6.3, y: 0, z: -2.3 },
    status: STATUS.HEALTHY,
    metrics: { sessions: 86, latency: 28 },
    adminTool: 'https://example.local/vpn',
  },
  {
    id: 'core-systems',
    type: 'system',
    labelKey: 'asset.coreSystems',
    position: { x: -6.3, y: 0, z: -0.4 },
    status: STATUS.HEALTHY,
    metrics: { cpu: 48, availability: 99.95 },
    adminTool: 'https://example.local/core',
  },
  {
    id: 'databases',
    type: 'database',
    labelKey: 'asset.databases',
    position: { x: -4.3, y: 0, z: 2.7 },
    status: STATUS.HEALTHY,
    metrics: { connections: 420, qps: 1850, availability: 99.9 },
    adminTool: 'https://example.local/db-admin',
  },
  {
    id: 'applications',
    type: 'application',
    labelKey: 'asset.applications',
    position: { x: -1.6, y: 0, z: 4.0 },
    status: STATUS.HEALTHY,
    metrics: { instances: 24, errors: 0.02, availability: 99.5 },
    adminTool: 'https://example.local/apps',
  },
  {
    id: 'user-services',
    type: 'service',
    labelKey: 'asset.userServices',
    position: { x: 1.9, y: 0, z: 4.0 },
    status: STATUS.HEALTHY,
    metrics: { activeUsers: 1840, availability: 99.6 },
    adminTool: 'https://example.local/services',
  },
  {
    id: 'corporate-network',
    type: 'network',
    labelKey: 'asset.corporateNetwork',
    position: { x: 6.3, y: 0, z: 0.5 },
    status: STATUS.HEALTHY,
    metrics: { devices: 98, utilization: 42 },
    adminTool: 'https://example.local/network',
  },
  {
    id: 'branches',
    type: 'branch',
    labelKey: 'asset.branches',
    position: { x: 4.7, y: 0, z: 3.0 },
    status: STATUS.HEALTHY,
    metrics: { sites: 12, online: 12 },
    adminTool: 'https://example.local/branches',
  },
];

/** Directed dependency / connectivity graph */
export const CONNECTIONS = [
  { id: 'c-inet-fw', from: 'internet', to: 'firewall', kind: 'edge', status: STATUS.HEALTHY },
  { id: 'c-fw-ids', from: 'firewall', to: 'ids-ips', kind: 'security', status: STATUS.HEALTHY },
  { id: 'c-ids-dc', from: 'ids-ips', to: 'dc-core', kind: 'edge', status: STATUS.HEALTHY },
  { id: 'c-fw-dc', from: 'firewall', to: 'dc-core', kind: 'edge', status: STATUS.HEALTHY },
  { id: 'c-vpn-dc', from: 'vpn', to: 'dc-core', kind: 'vpn', status: STATUS.HEALTHY },
  { id: 'c-vpn-corp', from: 'vpn', to: 'corporate-network', kind: 'vpn', status: STATUS.HEALTHY },
  { id: 'c-core-dc', from: 'core-systems', to: 'dc-core', kind: 'internal', status: STATUS.HEALTHY },
  { id: 'c-db-core', from: 'databases', to: 'core-systems', kind: 'data', status: STATUS.HEALTHY },
  { id: 'c-db-dc', from: 'databases', to: 'dc-core', kind: 'data', status: STATUS.HEALTHY },
  { id: 'c-app-db', from: 'applications', to: 'databases', kind: 'data', status: STATUS.HEALTHY },
  { id: 'c-app-dc', from: 'applications', to: 'dc-core', kind: 'internal', status: STATUS.HEALTHY },
  { id: 'c-svc-app', from: 'user-services', to: 'applications', kind: 'service', status: STATUS.HEALTHY },
  { id: 'c-svc-dc', from: 'user-services', to: 'dc-core', kind: 'service', status: STATUS.HEALTHY },
  { id: 'c-corp-dc', from: 'corporate-network', to: 'dc-core', kind: 'internal', status: STATUS.HEALTHY },
  { id: 'c-branch-corp', from: 'branches', to: 'corporate-network', kind: 'wan', status: STATUS.HEALTHY },
];

/** Dependency map: asset → assets that depend on it */
export const DEPENDENCIES = {
  databases: ['applications', 'user-services', 'core-systems'],
  'core-systems': ['applications', 'user-services'],
  applications: ['user-services'],
  'dc-core': ['applications', 'user-services', 'databases', 'core-systems', 'corporate-network'],
  'rack-1': ['databases', 'applications'],
  'rack-2': ['applications', 'user-services'],
  'rack-3': ['core-systems'],
  firewall: ['dc-core', 'corporate-network', 'vpn'],
  'ids-ips': ['dc-core'],
  'corporate-network': ['branches', 'user-services'],
  vpn: ['branches', 'corporate-network'],
};

export const SYSTEM_COUNTS = {
  totalSystems: 142,
  networkDevices: 98,
  securityDevices: 24,
};

export const HEALTH_DISTRIBUTION = {
  healthy: 131,
  warning: 7,
  critical: 2,
  unavailable: 2,
};

export function healthPercentage(dist = HEALTH_DISTRIBUTION) {
  const total = dist.healthy + dist.warning + dist.critical + dist.unavailable;
  return total ? Math.round((dist.healthy / total) * 100) : 0;
}

export const BASE_ALERTS = [
  {
    id: 'a1',
    severity: STATUS.CRITICAL,
    titleKey: 'alert.blockedAttack',
    descKey: 'alert.blockedAttackDesc',
    minutesAgo: 2,
    assetIds: ['firewall', 'ids-ips'],
    confirmed: true,
    category: 'security',
  },
  {
    id: 'a2',
    severity: STATUS.WARNING,
    titleKey: 'alert.latencySpike',
    descKey: 'alert.latencySpikeDesc',
    minutesAgo: 12,
    assetIds: ['corporate-network'],
    confirmed: false,
    category: 'network',
  },
  {
    id: 'a3',
    severity: STATUS.WARNING,
    titleKey: 'alert.lowServerPerf',
    descKey: 'alert.lowServerPerfDesc',
    minutesAgo: 19,
    assetIds: ['rack-2'],
    confirmed: true,
    category: 'server',
  },
  {
    id: 'a4',
    severity: STATUS.CRITICAL,
    titleKey: 'alert.tempOutage',
    descKey: 'alert.tempOutageDesc',
    minutesAgo: 22,
    assetIds: ['user-services'],
    confirmed: true,
    category: 'service',
  },
];

export const BASE_ACTIONS = [
  { id: 'act1', textKey: 'action.portBlocked', time: '23:41' },
  { id: 'act2', textKey: 'action.ruleApplied', time: '22:35' },
  { id: 'act3', textKey: 'action.serviceRestored', time: '21:37' },
];

export const SERVICES = [
  { id: 'erp', nameKey: 'service.erp', availability: 100 },
  { id: 'docs', nameKey: 'service.docs', availability: 99.9 },
  { id: 'email', nameKey: 'service.email', availability: 100 },
  { id: 'portal', nameKey: 'service.portal', availability: 95.8 },
];

export const KPIS = {
  availability: 99.8,
  responseMs: 132,
  utilization: 63,
};

/** Simulated traffic series (inbound / outbound) — 45 minutes */
export function generateTrafficSeries(points = 45) {
  const inbound = [];
  const outbound = [];
  for (let i = 0; i < points; i++) {
    const t = i / points;
    const wave = Math.sin(t * Math.PI * 4) * 0.3 + Math.sin(t * Math.PI * 2.2) * 0.2;
    inbound.push(0.45 + wave + Math.random() * 0.08);
    outbound.push(0.35 + wave * 0.7 + Math.random() * 0.1);
  }
  return { inbound, outbound };
}

/** Attack attempt bars — last 24h */
export function generateAttackBars(count = 24) {
  return Array.from({ length: count }, (_, i) => {
    const base = 0.2 + Math.sin(i / 3) * 0.15 + Math.random() * 0.35;
    return Math.max(0.08, Math.min(1, base));
  });
}

export const ATTACK_STATS = {
  total24h: 1248,
  deltaPct: -37,
};

/**
 * Extra nodes for Live Network Topology mode.
 * Derived from assets + synthetic edge devices for density.
 */
export function buildTopologyNodes(assets) {
  const nodes = assets.map((a) => ({
    id: a.id,
    labelKey: a.labelKey,
    type: a.type,
    status: a.status,
    cluster: clusterFor(a.type),
    isPrimary: true,
  }));

  const synthetic = [];
  const clusters = ['edge', 'core', 'dmz', 'app', 'data', 'branch'];
  let n = 0;
  for (const cluster of clusters) {
    const count = cluster === 'core' ? 18 : cluster === 'edge' ? 14 : 12;
    for (let i = 0; i < count; i++) {
      synthetic.push({
        id: `n-${cluster}-${i}`,
        labelKey: null,
        label: `${cluster.toUpperCase()}-${i + 1}`,
        type: 'node',
        status: STATUS.HEALTHY,
        cluster,
        isPrimary: false,
      });
      n++;
    }
  }
  return [...nodes, ...synthetic];
}

function clusterFor(type) {
  const map = {
    cloud: 'edge',
    firewall: 'dmz',
    security: 'dmz',
    vpn: 'edge',
    datacenter: 'core',
    server: 'core',
    system: 'core',
    database: 'data',
    application: 'app',
    service: 'app',
    network: 'core',
    branch: 'branch',
  };
  return map[type] || 'core';
}

export function buildTopologyLinks(connections, nodes) {
  const links = connections.map((c) => ({
    id: c.id,
    from: c.from,
    to: c.to,
    status: c.status,
    kind: c.kind,
    abnormal: false,
    disconnected: false,
  }));

  // Dense web within clusters
  const byCluster = {};
  for (const node of nodes) {
    if (!byCluster[node.cluster]) byCluster[node.cluster] = [];
    byCluster[node.cluster].push(node.id);
  }

  let lid = 0;
  for (const ids of Object.values(byCluster)) {
    for (let i = 0; i < ids.length; i++) {
      const peers = 2 + (i % 3);
      for (let p = 1; p <= peers; p++) {
        const j = (i + p) % ids.length;
        if (i === j) continue;
        links.push({
          id: `tl-${lid++}`,
          from: ids[i],
          to: ids[j],
          status: STATUS.HEALTHY,
          kind: 'mesh',
          abnormal: false,
          disconnected: false,
        });
      }
    }
  }

  // Cross-cluster bridges
  const clusterNames = Object.keys(byCluster);
  for (let i = 0; i < clusterNames.length; i++) {
    const a = byCluster[clusterNames[i]];
    const b = byCluster[clusterNames[(i + 1) % clusterNames.length]];
    for (let k = 0; k < 4; k++) {
      links.push({
        id: `tb-${lid++}`,
        from: a[k % a.length],
        to: b[(k * 3) % b.length],
        status: STATUS.HEALTHY,
        kind: 'bridge',
        abnormal: false,
        disconnected: false,
      });
    }
  }

  return links;
}

/** Deep clone helpers for scenario mutations */
export function cloneState() {
  return {
    assets: structuredClone(ASSETS),
    connections: structuredClone(CONNECTIONS),
    alerts: structuredClone(BASE_ALERTS),
    actions: structuredClone(BASE_ACTIONS),
    services: structuredClone(SERVICES),
    kpis: structuredClone(KPIS),
    distribution: structuredClone(HEALTH_DISTRIBUTION),
    systemCounts: structuredClone(SYSTEM_COUNTS),
    attackStats: structuredClone(ATTACK_STATS),
    traffic: generateTrafficSeries(),
    attackBars: generateAttackBars(),
    overallHealth: STATUS.HEALTHY,
    selectedAssetId: null,
    activeIncident: null,
  };
}
