/**
 * Simulated monitoring inventory, relationships, incidents and metrics (port of
 * `legacy/scripts/mock-data.js`). Raw facts only — every derived figure is computed in
 * `monitoring-state.ts`. Exported constants are shared templates: never mutate them; state
 * builders work on clones.
 */
import {
  AlertDefinition,
  AlertId,
  AttackWindows,
  Connection,
  DataQuality,
  DependencyMap,
  Device,
  DeviceCategory,
  DeviceKind,
  InfrastructureAsset,
  NetworkGroup,
  OperationalStatus,
  RawMonitoringState,
  RecentAction,
  Service,
  STATUS,
  TrafficSeries,
} from '../models';

/** Source of uniform random numbers in [0, 1); injectable for deterministic tests. */
export type RandomSource = () => number;

/**
 * The eleven infrastructure areas (Blender models in the Infrastructure View, hub nodes in the
 * topology). Racks are monitored systems that live inside the Data Center.
 */
export const ASSETS: InfrastructureAsset[] = [
  {
    id: 'dc-core',
    type: 'datacenter',
    labelKey: 'asset.datacenter',
    position: { x: 0, y: 0, z: 0 },
    status: STATUS.HEALTHY,
    adminTool: 'https://example.local/dc-console',
  },
  {
    id: 'rack-1',
    type: 'server',
    labelKey: 'asset.rack1',
    parent: 'dc-core',
    position: { x: -1.2, y: 0, z: 0.3 },
    status: STATUS.HEALTHY,
    adminTool: 'https://example.local/servers',
  },
  {
    id: 'rack-2',
    type: 'server',
    labelKey: 'asset.rack2',
    parent: 'dc-core',
    position: { x: 0, y: 0, z: 0.3 },
    status: STATUS.HEALTHY,
    adminTool: 'https://example.local/servers',
  },
  {
    id: 'rack-3',
    type: 'server',
    labelKey: 'asset.rack3',
    parent: 'dc-core',
    position: { x: 1.2, y: 0, z: 0.3 },
    status: STATUS.HEALTHY,
    adminTool: 'https://example.local/servers',
  },
  {
    id: 'internet',
    type: 'cloud',
    labelKey: 'asset.internet',
    position: { x: 0, y: 0, z: -4.7 },
    status: STATUS.HEALTHY,
    adminTool: null,
  },
  {
    id: 'firewall',
    type: 'firewall',
    labelKey: 'asset.firewall',
    position: { x: -3.1, y: 0, z: -3.1 },
    status: STATUS.HEALTHY,
    adminTool: 'https://example.local/firewall',
  },
  {
    id: 'ids-ips',
    type: 'security',
    labelKey: 'asset.ids',
    position: { x: 3.1, y: 0, z: -3.1 },
    status: STATUS.HEALTHY,
    adminTool: 'https://example.local/ids',
  },
  {
    id: 'vpn',
    type: 'vpn',
    labelKey: 'asset.vpn',
    position: { x: 6.3, y: 0, z: -2.3 },
    status: STATUS.HEALTHY,
    adminTool: 'https://example.local/vpn',
  },
  {
    id: 'core-systems',
    type: 'system',
    labelKey: 'asset.coreSystems',
    position: { x: -6.3, y: 0, z: -0.4 },
    status: STATUS.HEALTHY,
    adminTool: 'https://example.local/core',
  },
  {
    id: 'databases',
    type: 'database',
    labelKey: 'asset.databases',
    position: { x: -4.3, y: 0, z: 2.7 },
    status: STATUS.HEALTHY,
    adminTool: 'https://example.local/db-admin',
  },
  {
    id: 'applications',
    type: 'application',
    labelKey: 'asset.applications',
    position: { x: -1.6, y: 0, z: 4.0 },
    status: STATUS.HEALTHY,
    adminTool: 'https://example.local/apps',
  },
  {
    id: 'user-services',
    type: 'service',
    labelKey: 'asset.userServices',
    position: { x: 1.9, y: 0, z: 4.0 },
    status: STATUS.HEALTHY,
    adminTool: 'https://example.local/services',
  },
  {
    id: 'corporate-network',
    type: 'network',
    labelKey: 'asset.corporateNetwork',
    position: { x: 6.3, y: 0, z: 0.5 },
    status: STATUS.HEALTHY,
    adminTool: 'https://example.local/network',
  },
  {
    id: 'branches',
    type: 'branch',
    labelKey: 'asset.branches',
    position: { x: 4.7, y: 0, z: 3.0 },
    status: STATUS.HEALTHY,
    adminTool: 'https://example.local/branches',
  },
];

/** Defined relationships between infrastructure areas (direction = traffic / dependency flow). */
export const CONNECTIONS: Connection[] = [
  { id: 'c-inet-fw', from: 'internet', to: 'firewall', kind: 'edge', status: STATUS.HEALTHY },
  { id: 'c-fw-ids', from: 'firewall', to: 'ids-ips', kind: 'security', status: STATUS.HEALTHY },
  { id: 'c-ids-dc', from: 'ids-ips', to: 'dc-core', kind: 'edge', status: STATUS.HEALTHY },
  { id: 'c-fw-dc', from: 'firewall', to: 'dc-core', kind: 'edge', status: STATUS.HEALTHY },
  { id: 'c-vpn-dc', from: 'vpn', to: 'dc-core', kind: 'vpn', status: STATUS.HEALTHY },
  { id: 'c-vpn-corp', from: 'vpn', to: 'corporate-network', kind: 'vpn', status: STATUS.HEALTHY },
  {
    id: 'c-core-dc',
    from: 'core-systems',
    to: 'dc-core',
    kind: 'internal',
    status: STATUS.HEALTHY,
  },
  { id: 'c-db-core', from: 'databases', to: 'core-systems', kind: 'data', status: STATUS.HEALTHY },
  { id: 'c-db-dc', from: 'databases', to: 'dc-core', kind: 'data', status: STATUS.HEALTHY },
  { id: 'c-app-db', from: 'applications', to: 'databases', kind: 'data', status: STATUS.HEALTHY },
  { id: 'c-app-dc', from: 'applications', to: 'dc-core', kind: 'internal', status: STATUS.HEALTHY },
  {
    id: 'c-svc-app',
    from: 'user-services',
    to: 'applications',
    kind: 'service',
    status: STATUS.HEALTHY,
  },
  { id: 'c-svc-dc', from: 'user-services', to: 'dc-core', kind: 'service', status: STATUS.HEALTHY },
  {
    id: 'c-corp-dc',
    from: 'corporate-network',
    to: 'dc-core',
    kind: 'internal',
    status: STATUS.HEALTHY,
  },
  {
    id: 'c-branch-corp',
    from: 'branches',
    to: 'corporate-network',
    kind: 'wan',
    status: STATUS.HEALTHY,
  },
];

/** Dependency map: asset → assets that depend on it. */
export const DEPENDENCIES: DependencyMap = {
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

/** Topology network groups (identification zones). */
export const NETWORK_GROUPS: NetworkGroup[] = [
  { id: 'edge', labelKey: 'group.edge', hubs: ['internet', 'vpn'] },
  { id: 'security', labelKey: 'group.security', hubs: ['firewall', 'ids-ips'] },
  {
    id: 'datacenter',
    labelKey: 'group.datacenter',
    hubs: ['dc-core', 'core-systems', 'databases'],
  },
  { id: 'apps', labelKey: 'group.apps', hubs: ['applications', 'user-services'] },
  { id: 'campus', labelKey: 'group.campus', hubs: ['corporate-network'] },
  { id: 'wan', labelKey: 'group.wan', hubs: ['branches'] },
];

/** Category of each device kind (drives System Stats counts). */
export const DEVICE_KINDS: Record<DeviceKind, DeviceCategory> = {
  edgeRouter: 'network',
  coreSwitch: 'network',
  torSwitch: 'network',
  distSwitch: 'network',
  accessSwitch: 'network',
  accessPoint: 'network',
  branchRouter: 'network',
  branchSwitch: 'network',
  firewallNode: 'security',
  idsSensor: 'security',
  vpnGateway: 'security',
  branchFirewall: 'security',
  rack: 'server',
  dbServer: 'server',
  appServer: 'server',
  systemServer: 'server',
  serviceNode: 'server',
};

const pad = (n: number): string => String(n).padStart(2, '0');

type DeviceRecord = Omit<Device, 'category' | 'status'>;

/**
 * Monitored systems inventory (142). Each device belongs to one infrastructure area (`parent`)
 * and lists its defined uplinks — the only relationships drawn in the topology.
 */
function buildDevices(): Device[] {
  const d: DeviceRecord[] = [];
  const add = (id: string, kind: DeviceKind, parent: string, uplinks: string[]): void => {
    d.push({ id, label: id.toUpperCase(), kind, parent, uplinks });
  };

  for (let i = 1; i <= 2; i++) add(`ER-${pad(i)}`, 'edgeRouter', 'internet', ['internet']);
  add('CS-01', 'coreSwitch', 'dc-core', ['dc-core']);
  add('CS-02', 'coreSwitch', 'dc-core', ['dc-core', 'CS-01']);
  for (let i = 1; i <= 6; i++) add(`TOR-${pad(i)}`, 'torSwitch', 'dc-core', ['CS-01', 'CS-02']);
  for (let i = 1; i <= 4; i++)
    add(`DS-${pad(i)}`, 'distSwitch', 'corporate-network', ['corporate-network']);
  for (let i = 1; i <= 20; i++) {
    const k = Math.floor((i - 1) / 5);
    add(`AS-${pad(i)}`, 'accessSwitch', 'corporate-network', [
      `DS-${pad(k + 1)}`,
      `DS-${pad(((k + 1) % 4) + 1)}`,
    ]);
  }
  for (let i = 1; i <= 40; i++)
    add(`AP-${pad(i)}`, 'accessPoint', 'corporate-network', [`AS-${pad(Math.ceil(i / 2))}`]);
  for (let i = 1; i <= 12; i++) add(`BR-${pad(i)}`, 'branchRouter', 'branches', ['branches']);
  for (let i = 1; i <= 12; i++) add(`BS-${pad(i)}`, 'branchSwitch', 'branches', [`BR-${pad(i)}`]);

  add('FW-01', 'firewallNode', 'firewall', ['firewall']);
  add('FW-02', 'firewallNode', 'firewall', ['firewall', 'FW-01']);
  add('FW-03', 'firewallNode', 'firewall', ['firewall']);
  add('FW-04', 'firewallNode', 'firewall', ['firewall', 'FW-03']);
  for (let i = 1; i <= 6; i++) add(`IDS-${pad(i)}`, 'idsSensor', 'ids-ips', ['ids-ips']);
  for (let i = 1; i <= 2; i++) add(`VPN-${pad(i)}`, 'vpnGateway', 'vpn', ['vpn']);
  for (let i = 1; i <= 12; i++)
    add(`BFW-${pad(i)}`, 'branchFirewall', 'branches', [`BR-${pad(i)}`]);

  for (let i = 1; i <= 3; i++) {
    d.push({
      id: `rack-${i}`,
      label: `RACK-0${i}`,
      labelKey: `asset.rack${i}`,
      kind: 'rack',
      parent: 'dc-core',
      uplinks: [`TOR-${pad(2 * i - 1)}`, `TOR-${pad(2 * i)}`],
    });
  }
  add('DB-01', 'dbServer', 'databases', ['databases']);
  add('DB-02', 'dbServer', 'databases', ['databases', 'DB-01']);
  add('DB-03', 'dbServer', 'databases', ['databases']);
  add('DB-04', 'dbServer', 'databases', ['databases', 'DB-03']);
  for (let i = 1; i <= 5; i++) add(`APP-${pad(i)}`, 'appServer', 'applications', ['applications']);
  for (let i = 1; i <= 4; i++)
    add(`SYS-${pad(i)}`, 'systemServer', 'core-systems', ['core-systems']);
  for (let i = 1; i <= 4; i++)
    add(`SVC-${pad(i)}`, 'serviceNode', 'user-services', ['user-services']);

  return d.map((x) => ({ ...x, category: DEVICE_KINDS[x.kind], status: STATUS.HEALTHY }));
}

export const DEVICES: Device[] = buildDevices();

/** Baseline device conditions present in normal operations (simulated). */
export const BASELINE_DEVICE_STATUS: Readonly<Record<string, OperationalStatus>> = {
  'rack-2': STATUS.WARNING,
  'DS-02': STATUS.WARNING,
  'AP-31': STATUS.UNAVAILABLE,
  'AP-32': STATUS.UNAVAILABLE,
};

/** Simulated data-quality conditions: stale telemetry and unreported metrics. */
export const DATA_QUALITY: DataQuality = {
  stale: { 'BS-09': 540, 'AP-12': 420 },
  missing: { 'SVC-04': ['mem'], 'BR-07': ['cpu'] },
};

/**
 * Incident catalogue. `pathConnIds` lists only relationships on which the monitoring source
 * actually observed the condition; it is never inferred.
 */
export const ALERT_LIBRARY: Record<AlertId, AlertDefinition> = {
  a1: {
    titleKey: 'alert.blockedAttack',
    descKey: 'alert.blockedAttackDesc',
    severity: STATUS.CRITICAL,
    status: 'contained',
    confidence: 'confirmed',
    sourceKey: 'source.firewall',
    minutesAgo: 2,
    category: 'security',
    assetIds: ['firewall', 'FW-01'],
    pathConnIds: ['c-inet-fw'],
    pathKind: 'observed',
    impactKey: 'impact.none',
    evidence: [
      ['evidence.blockedSessions', '312'],
      ['evidence.sourceIps', '4'],
      ['evidence.rule', 'FW-R-118'],
    ],
    stepKeys: ['step.reviewFwLog', 'step.checkRepeat', 'step.confirmNoBypass'],
    tool: 'firewall',
  },
  a2: {
    titleKey: 'alert.latencySpike',
    descKey: 'alert.latencySpikeDesc',
    severity: STATUS.WARNING,
    status: 'investigating',
    confidence: 'medium',
    sourceKey: 'source.nms',
    minutesAgo: 12,
    category: 'network',
    assetIds: ['corporate-network', 'DS-02'],
    pathConnIds: [],
    impactKey: 'impact.latency',
    evidence: [
      ['evidence.latency', '86 ms'],
      ['evidence.baseline', '14 ms'],
      ['evidence.packetLoss', '0.4%'],
    ],
    stepKeys: ['step.checkUplinks', 'step.compareBaseline', 'step.checkChanges'],
    tool: 'corporate-network',
  },
  a3: {
    titleKey: 'alert.lowServerPerf',
    descKey: 'alert.lowServerPerfDesc',
    severity: STATUS.WARNING,
    status: 'active',
    confidence: 'confirmed',
    sourceKey: 'source.servers',
    minutesAgo: 19,
    category: 'server',
    assetIds: ['rack-2'],
    pathConnIds: [],
    impactKey: 'impact.perf',
    evidence: [
      ['evidence.cpu', '91%'],
      ['evidence.duration', '@min:19'],
    ],
    stepKeys: ['step.topProcesses', 'step.checkWorkload', 'step.checkCapacity'],
    tool: 'rack-2',
  },
  a4: {
    titleKey: 'alert.tempOutage',
    descKey: 'alert.tempOutageDesc',
    severity: STATUS.CRITICAL,
    status: 'monitoring',
    confidence: 'confirmed',
    sourceKey: 'source.apm',
    minutesAgo: 22,
    category: 'service',
    assetIds: ['user-services', 'SVC-02'],
    pathConnIds: [],
    impactKey: 'impact.restored',
    evidence: [
      ['evidence.downtime', '@min:4'],
      ['evidence.failedChecks', '6'],
    ],
    stepKeys: ['step.verifyStable', 'step.reviewRootCause'],
    tool: 'user-services',
  },
  'scn-db': {
    titleKey: 'alert.dbDown',
    descKey: 'alert.dbDownDesc',
    severity: STATUS.CRITICAL,
    status: 'active',
    confidence: 'confirmed',
    sourceKey: 'source.dbmon',
    minutesAgo: 1,
    category: 'database',
    assetIds: ['databases', 'DB-01', 'DB-02', 'DB-03', 'DB-04', 'applications', 'user-services'],
    pathConnIds: ['c-db-dc', 'c-db-core', 'c-app-db'],
    pathKind: 'failed',
    impactKey: 'impact.db',
    evidence: [
      ['evidence.connFailures', '1,284'],
      ['evidence.lastHeartbeat', '22:41:07'],
      ['evidence.replication', '@value.stopped'],
    ],
    stepKeys: [
      'step.checkDbCluster',
      'step.checkStorage',
      'step.checkDbNetwork',
      'step.notifyOwners',
    ],
    tool: 'databases',
  },
  'scn-srv': {
    titleKey: 'alert.serverFail',
    descKey: 'alert.serverFailDesc',
    severity: STATUS.CRITICAL,
    status: 'active',
    confidence: 'confirmed',
    sourceKey: 'source.servers',
    minutesAgo: 0,
    category: 'server',
    assetIds: ['rack-2', 'dc-core', 'applications'],
    pathConnIds: ['rack-2>TOR-03', 'rack-2>TOR-04'],
    pathKind: 'failed',
    impactKey: 'impact.server',
    evidence: [
      ['evidence.powerState', '@value.off'],
      ['evidence.hostsDown', '8 / 8'],
    ],
    stepKeys: ['step.checkPower', 'step.checkHw', 'step.checkFailover'],
    tool: 'rack-2',
  },
  'scn-net': {
    titleKey: 'alert.netDown',
    descKey: 'alert.netDownDesc',
    severity: STATUS.CRITICAL,
    status: 'active',
    confidence: 'confirmed',
    sourceKey: 'source.nms',
    minutesAgo: 0,
    category: 'network',
    assetIds: ['corporate-network', 'branches', 'DS-01', 'DS-02', 'DS-03', 'DS-04'],
    pathConnIds: ['c-corp-dc', 'c-branch-corp'],
    pathKind: 'failed',
    impactKey: 'impact.net',
    evidence: [
      ['evidence.linkState', '@value.down'],
      ['evidence.unreachable', '12 / 12'],
    ],
    stepKeys: ['step.checkUplinks', 'step.checkCarrier', 'step.checkChanges'],
    tool: 'corporate-network',
  },
  'scn-lat': {
    titleKey: 'alert.highLatency',
    descKey: 'alert.highLatencyDesc',
    severity: STATUS.WARNING,
    status: 'investigating',
    confidence: 'high',
    sourceKey: 'source.nms',
    minutesAgo: 3,
    category: 'network',
    assetIds: ['corporate-network', 'branches', 'DS-02', 'DS-03'],
    pathConnIds: ['c-corp-dc', 'c-branch-corp'],
    pathKind: 'degraded',
    impactKey: 'impact.latency',
    evidence: [
      ['evidence.latency', '212 ms'],
      ['evidence.baseline', '14 ms'],
      ['evidence.packetLoss', '2.1%'],
    ],
    stepKeys: ['step.checkUplinks', 'step.checkWanQos', 'step.compareBaseline'],
    tool: 'corporate-network',
  },
  'scn-app': {
    titleKey: 'alert.appDown',
    descKey: 'alert.appDownDesc',
    severity: STATUS.CRITICAL,
    status: 'active',
    confidence: 'confirmed',
    sourceKey: 'source.apm',
    minutesAgo: 0,
    category: 'application',
    assetIds: ['applications', 'user-services', 'APP-01', 'APP-02', 'APP-03', 'APP-04', 'APP-05'],
    pathConnIds: ['c-svc-app', 'c-app-dc'],
    pathKind: 'failed',
    impactKey: 'impact.app',
    evidence: [
      ['evidence.http5xx', '97%'],
      ['evidence.failedChecks', '18'],
    ],
    stepKeys: ['step.checkAppLogs', 'step.checkDeploy', 'step.checkDeps'],
    tool: 'applications',
  },
  'scn-cyber': {
    titleKey: 'alert.cyberThreat',
    descKey: 'alert.cyberThreatDesc',
    severity: STATUS.CRITICAL,
    status: 'investigating',
    confidence: 'medium',
    sourceKey: 'source.ids',
    minutesAgo: 0,
    category: 'security',
    assetIds: ['ids-ips', 'IDS-02', 'firewall', 'internet'],
    pathConnIds: ['c-inet-fw', 'c-fw-ids'],
    pathKind: 'observed',
    impactKey: 'impact.security',
    evidence: [
      ['evidence.signature', 'SID-2024-1187'],
      ['evidence.sessions', '1,906'],
      ['evidence.sourceIps', '37'],
    ],
    stepKeys: [
      'step.reviewIdsEvent',
      'step.correlateSiem',
      'step.checkTargets',
      'step.escalateSoc',
    ],
    tool: 'ids-ips',
  },
  'scn-block': {
    titleKey: 'alert.threatBlocked',
    descKey: 'alert.threatBlockedDesc',
    severity: STATUS.CRITICAL,
    status: 'contained',
    confidence: 'confirmed',
    sourceKey: 'source.firewall',
    minutesAgo: 0,
    category: 'security',
    assetIds: ['firewall', 'FW-01', 'FW-02'],
    pathConnIds: ['c-inet-fw'],
    pathKind: 'observed',
    impactKey: 'impact.none',
    evidence: [
      ['evidence.blockedSessions', '1,906'],
      ['evidence.rule', 'FW-R-121'],
    ],
    stepKeys: ['step.reviewFwLog', 'step.confirmNoBypass'],
    tool: 'firewall',
  },
  'scn-deg': {
    titleKey: 'alert.svcDegraded',
    descKey: 'alert.svcDegradedDesc',
    severity: STATUS.WARNING,
    status: 'active',
    confidence: 'high',
    sourceKey: 'source.synthetic',
    minutesAgo: 4,
    category: 'service',
    assetIds: ['user-services', 'applications', 'SVC-02', 'APP-03'],
    pathConnIds: ['c-svc-app'],
    pathKind: 'degraded',
    impactKey: 'impact.slow',
    evidence: [
      ['evidence.responseP95', '@sec:2.4'],
      ['evidence.errorRate', '3.2%'],
    ],
    stepKeys: ['step.checkAppLogs', 'step.checkCapacity', 'step.checkDeps'],
    tool: 'user-services',
  },
  'scn-rec': {
    titleKey: 'alert.recovered',
    descKey: 'alert.recoveredDesc',
    severity: STATUS.HEALTHY,
    status: 'resolved',
    confidence: 'confirmed',
    sourceKey: 'source.dbmon',
    minutesAgo: 0,
    category: 'recovery',
    assetIds: ['databases', 'applications', 'user-services'],
    pathConnIds: [],
    impactKey: 'impact.restored',
    evidence: [['evidence.downtime', '@min:11']],
    stepKeys: ['step.verifyStable', 'step.reviewRootCause'],
    tool: 'databases',
  },
};

export const BASE_ALERT_IDS: AlertId[] = ['a1', 'a2', 'a3', 'a4'];

export const BASE_ACTIONS: RecentAction[] = [
  { id: 'act1', textKey: 'action.portBlocked', time: '23:41' },
  { id: 'act2', textKey: 'action.ruleApplied', time: '22:35' },
  { id: 'act3', textKey: 'action.serviceRestored', time: '21:37' },
];

export const SERVICES: Service[] = [
  { id: 'erp', nameKey: 'service.erp', availability: 100 },
  { id: 'docs', nameKey: 'service.docs', availability: 99.9 },
  { id: 'email', nameKey: 'service.email', availability: 100 },
  { id: 'portal', nameKey: 'service.portal', availability: 95.8 },
];

/** Application response time reported by APM (ms). */
export const BASE_RESPONSE_MS = 132;

/** Detected attack attempts: current and previous rolling 24-hour windows. */
export const ATTACK_WINDOWS: AttackWindows = { current24h: 1248, previous24h: 1981 };

/** Simulated perimeter traffic (Mbps), one point per minute for 45 minutes. */
export function generateTrafficSeries(
  points = 45,
  random: RandomSource = Math.random,
): TrafficSeries {
  const inbound: number[] = [];
  const outbound: number[] = [];
  for (let i = 0; i < points; i++) {
    const t = i / points;
    const wave = Math.sin(t * Math.PI * 4) * 0.3 + Math.sin(t * Math.PI * 2.2) * 0.2;
    inbound.push(Math.round((0.45 + wave + random() * 0.08) * 900));
    outbound.push(Math.round((0.35 + wave * 0.7 + random() * 0.1) * 900));
  }
  return { inbound, outbound };
}

/** Attack attempt bars — hourly share of the current 24-hour window. */
export function generateAttackBars(count = 24, random: RandomSource = Math.random): number[] {
  return Array.from({ length: count }, (_, i) => {
    const base = 0.2 + Math.sin(i / 3) * 0.15 + random() * 0.35;
    return Math.max(0.08, Math.min(1, base));
  });
}

/** Fresh raw state for a scenario (legacy `cloneState`). */
export function createInitialState(random: RandomSource = Math.random): RawMonitoringState {
  const devices = structuredClone(DEVICES);
  for (const dev of devices) dev.status = BASELINE_DEVICE_STATUS[dev.id] || STATUS.HEALTHY;
  return {
    assets: structuredClone(ASSETS),
    connections: structuredClone(CONNECTIONS),
    devices,
    alerts: BASE_ALERT_IDS.map((id) => ({ id, ...structuredClone(ALERT_LIBRARY[id]) })),
    actions: structuredClone(BASE_ACTIONS),
    services: structuredClone(SERVICES),
    responseMs: BASE_RESPONSE_MS,
    attackWindows: structuredClone(ATTACK_WINDOWS),
    traffic: generateTrafficSeries(45, random),
    attackBars: generateAttackBars(24, random),
    metricOverrides: {},
    selectedAssetId: null,
    focusAlertId: null,
  };
}
