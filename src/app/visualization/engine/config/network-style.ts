import type { DeviceKind } from '../../../core/models';

/**
 * Visual constants of the Live Network Topology (NETWORK-VISUALIZATION §3–§11). Decorative globe
 * geometry (shell, graticule, lattice, orbit rings, scanner floor) stays below the bloom threshold
 * and in muted cyan; operational nodes, links and pulses are brighter and status-coloured.
 */
export const GLOBE = {
  radius: 4,
  /** Height of the globe centre above the floor: the platform arc sits beneath it. */
  centerY: 5.1,
  shell: {
    core: '#02101c',
    coreAlpha: 0.38,
    rim: '#27c5ff',
    rimAlpha: 0.45,
    rimIntensity: 1.02,
  },
  atmosphere: { scale: 1.07, color: '#1aa8ff', intensity: 0.55 },
  graticule: { stepDeg: 15, color: '#27c5ff', alpha: 0.1, axisAlpha: 0.18, backAlpha: 0.3 },
  lattice: {
    color: '#5fd4ff',
    sizePx: 1.6,
    frontAlpha: 0.5,
    backAlpha: 0.08,
    twinkleS: [6, 10] as const,
  },
  /** Rings start horizontal, then tilt about X and Z (degrees) so they read as ellipses. */
  orbits: [
    { scale: 1.25, tiltX: 8, tiltZ: 21, alpha: 0.12 },
    { scale: 1.4, tiltX: -6, tiltZ: -27, alpha: 0.09 },
  ],
  floor: { radiusFactor: 2.2, color: '#27c5ff', alpha: 0.13, sweepS: 8 },
} as const;

/** Lattice points and shell segments per quality tier (NETWORK §11). */
export const GLOBE_TIER = {
  high: { lattice: 5000, shell: [96, 64] as const },
  balanced: { lattice: 3500, shell: [64, 48] as const },
  low: { lattice: 2000, shell: [48, 32] as const },
} as const;

/** Node placement on the front hemisphere (NETWORK §4), degrees. */
export const NETWORK_LAYOUT = {
  longitude: [-66, 66] as const,
  /** Sector width = devices × √(device count) + hubs × (hub count). */
  sectorWeight: { devices: 0.6, hubs: 1.2 },
  /** Hub latitudes span this band within a sector. */
  hubLatitude: 26,
  /** Node lift above the surface. */
  lift: 1.01,
  ring0: { min: 6, max: 10, perDevice: 0.5 },
  ring1: { base: 4, perDevice: 0.4 },
  ringDeep: 3,
  /** Group captions above the hub band, alternating between two latitudes. */
  captionLatitude: [40, 56] as const,
} as const;

/** Device node radius by kind (legacy `DEVICE_SIZE` × scale). */
export const DEVICE_SIZE: Readonly<Record<DeviceKind, number>> = {
  coreSwitch: 0.11,
  distSwitch: 0.1,
  torSwitch: 0.085,
  rack: 0.1,
  firewallNode: 0.095,
  idsSensor: 0.085,
  edgeRouter: 0.1,
  vpnGateway: 0.09,
  dbServer: 0.095,
  appServer: 0.09,
  systemServer: 0.09,
  serviceNode: 0.09,
  branchRouter: 0.085,
  accessSwitch: 0.07,
  branchSwitch: 0.06,
  branchFirewall: 0.06,
  accessPoint: 0.05,
};
export const DEVICE_SCALE = 0.75;

export const NODE = {
  hubCore: 0.12,
  hubRing: { inner: 0.19, outer: 0.225 },
  identityRing: { inner: 0.3, outer: 0.315, alpha: 0.4 },
  hubPick: 0.35,
  devicePick: 2.4,
  healthy: '#39d0ff',
  hubCoreColor: '#c8f4ff',
  hubCoreIntensity: 1.35,
  deviceIntensity: 0.95,
  beacon: { length: 0.95, radius: 0.07, intensity: 1.9 },
  selectedScale: 1.35,
  selectionRing: { inner: 0.36, outer: 0.39, arc: 1.5 * Math.PI, speed: 1.1, intensity: 2 },
  hoverRing: { inner: 0.34, outer: 0.36, intensity: 1.4 },
  threatRing: { inner: 0.42, outer: 0.47 },
  detection: { inner: 0.24, outer: 0.27, periodS: 2.2, intensity: 1.6 },
  /** Emphasis factors outside the focus/selection (legacy topology). */
  dim: { hub: 0.3, device: 0.16, link: 0.12, particle: 0.08 },
} as const;

/** Connection arcs on the globe (NETWORK §5). */
export const NETWORK_LINK = {
  samples: 40,
  area: {
    coreWidth: 0.022,
    emphasisWidth: 0.034,
    haloWidth: 0.075,
    haloOpacity: 0.1,
    coreIntensity: 1.5,
    dimFactor: NODE.dim.link,
    dash: { size: 0.14, gap: 0.1 },
  },
  device: {
    coreWidth: 0.009,
    emphasisWidth: 0.016,
    haloWidth: 0,
    haloOpacity: 0,
    coreIntensity: 0.55,
    dimFactor: NODE.dim.link,
    dash: { size: 0.06, gap: 0.05 },
  },
  /** Arc lift above the surface: R × (base + perRad × angle / π) for area links. */
  areaLift: { base: 0.08, perRad: 0.25 },
  deviceLift: 0.02,
} as const;

/** Traffic pulses on the globe (NETWORK §6, legacy topology counts and speeds). */
export const NETWORK_PARTICLE = {
  area: { normal: 0.17, warning: 0.1, critical: 0.26 },
  device: { base: 0.28, spread: 0.2, healthyShare: 0.6 },
  size: 0.17,
  max: 600,
} as const;

/** Infrastructure platform beneath the globe (NETWORK §5a). */
export const PLATFORM = {
  /** Minimum arc radius (× globe radius); maximum half-span of the arc, degrees. */
  radiusFactor: 1.45,
  spanDeg: 82,
  /** Uniform scale of the Infrastructure plinths and models on the platform. */
  modelScale: 0.42,
  /** Clearance between neighbouring plinths, world units. */
  gap: 0.22,
  centre: 'dc-core',
  tether: { width: 0.012, intensity: 1.1 },
  /** Hub order along the arc: group order, Data Center at the centre. */
  order: [
    'internet',
    'vpn',
    'firewall',
    'ids-ips',
    'core-systems',
    'dc-core',
    'databases',
    'applications',
    'user-services',
    'corporate-network',
    'branches',
  ],
} as const;
