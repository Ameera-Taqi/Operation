import type { DeviceKind } from '../../../core/models';

/**
 * Visual constants of the Live Network Topology (NETWORK-VISUALIZATION §3–§11). Decorative globe
 * geometry (shell, graticule, lattice, orbit rings, scanner floor) stays below the bloom threshold
 * and in muted cyan; operational nodes, links and pulses are brighter and status-coloured.
 */
export const GLOBE = {
  radius: 4,
  /** Height of the globe centre above the floor: it rests just above the projection base. */
  centerY: 4.75,
  shell: {
    core: '#021019',
    coreAlpha: 0.26,
    rim: '#27c5ff',
    rimAlpha: 0.2,
    rimIntensity: 0.78,
    /** Fresnel exponent: higher keeps the rim thin. */
    rimPower: 3.4,
  },
  atmosphere: { scale: 1.05, color: '#1aa8ff', intensity: 0.3 },
  graticule: { stepDeg: 15, color: '#27c5ff', alpha: 0.07, axisAlpha: 0.12, backAlpha: 0.35 },
  lattice: {
    color: '#5fd4ff',
    sizePx: 1.5,
    frontAlpha: 0.32,
    backAlpha: 0.1,
    twinkleS: [6, 10] as const,
  },
  /** Rings start horizontal, then tilt about X and Z (degrees) so they read as ellipses. */
  orbits: [
    { scale: 1.22, tiltX: 8, tiltZ: 21, alpha: 0.1 },
    { scale: 1.36, tiltX: -6, tiltZ: -27, alpha: 0.07 },
  ],
  /** Concentric platform rings on the floor (projection base inside, platform rings outside). */
  floor: { radiusFactor: 1.75, color: '#27c5ff', alpha: 0.12, sweepS: 8 },
  /** Projection base under the globe and the light column rising into it (additive, 2 draws). */
  projection: {
    baseRadius: 0.62,
    topRadius: 0.82,
    color: '#27c5ff',
    intensity: 0.42,
    baseRingIntensity: 1.1,
  },
} as const;

/** Lattice points and shell segments per quality tier (NETWORK §11). */
export const GLOBE_TIER = {
  high: { lattice: 5000, shell: [96, 64] as const },
  balanced: { lattice: 3500, shell: [64, 48] as const },
  low: { lattice: 2000, shell: [48, 32] as const },
} as const;

/**
 * Node placement (NETWORK §4) in screen space: the visible disc of the globe as seen from the
 * network camera (unit = globe radius), projected back onto the sphere, so the network fills the
 * visible hemisphere evenly. The centre group sits in the middle, the other groups in weighted
 * angular sectors around it; devices follow the legacy radial tree, fanned outwards.
 */
export const NETWORK_LAYOUT = {
  /** Elevation of the default network camera (must match `CAMERA_PRESETS.network`). */
  viewElevationDeg: 18,
  centreGroup: 'datacenter',
  /** Screen angle (degrees, counter-clockwise from screen right) where the first sector starts. */
  startDeg: 228,
  /** Sector width = devices × √(device count) + hubs × (hub count). */
  sectorWeight: { devices: 0.6, hubs: 1.2 },
  /** Disc radius of the hub ring, its alternating radial stagger and the centre group ring. */
  hubRing: 0.58,
  hubStagger: 0.06,
  centreRing: 0.27,
  /** Share of a sector the hubs of one group spread over. */
  hubSpread: 0.5,
  /** Nodes stay inside this disc radius (the limb is foreshortened). */
  maxRadius: 0.92,
  /** Disc units per legacy layout degree. */
  treeScale: 0.0225,
  /** Angular fan of the first device ring of ring hubs, degrees (outwards). */
  fanDeg: 220,
  /** Node lift above the surface. */
  lift: 1.01,
  ring0: { min: 6, max: 10, perDevice: 0.5 },
  ring1: { base: 4, perDevice: 0.4 },
  ringDeep: 3,
  /** Group captions just outside their sector, near the limb. */
  captionRadius: 0.95,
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
    coreWidth: 0.026,
    emphasisWidth: 0.04,
    haloWidth: 0.085,
    haloOpacity: 0.11,
    coreIntensity: 1.75,
    dimFactor: NODE.dim.link,
    dash: { size: 0.14, gap: 0.1 },
  },
  device: {
    coreWidth: 0.0125,
    emphasisWidth: 0.02,
    haloWidth: 0,
    haloOpacity: 0,
    coreIntensity: 0.85,
    dimFactor: NODE.dim.link,
    dash: { size: 0.06, gap: 0.05 },
  },
  /** Arc lift above the surface: R × (base + perRad × angle / π) for area links. */
  areaLift: { base: 0.08, perRad: 0.3 },
  deviceLift: 0.025,
  /** Depth cue: links facing away from the camera fade to `back` × their opacity. */
  depth: { back: 0.45, front: 1 },
} as const;

/** Traffic pulses on the globe (NETWORK §6, legacy topology counts and speeds). */
export const NETWORK_PARTICLE = {
  area: { normal: 0.17, warning: 0.1, critical: 0.26 },
  device: { base: 0.28, spread: 0.2, healthyShare: 0.6 },
  size: 0.21,
  max: 600,
} as const;

/**
 * Infrastructure platform beneath the globe (NETWORK §5a, Design 03): the Data Center in front of
 * the projection base as the focal point, the other areas on a shallow horseshoe around the globe
 * foot, alternating between two depths, opening towards the back.
 */
export const PLATFORM = {
  /** Data Center distance in front of the globe axis (× globe radius). */
  centreFactor: 1.0,
  /** Shallow horseshoe: front and back row depth (× globe radius), staggered into each other's gaps. */
  frontRow: 0.85,
  backRow: 0.42,
  /** Rows bend back with distance from the axis: z -= bend · x² (world units). */
  bend: 0.03,
  /** Horizontal overlap allowed between neighbours on different rows (× summed radii). */
  stagger: 0.55,
  /** Model facing: rotation toward the axis per radian of horizontal offset angle. */
  facing: 0.18,
  /** Uniform scale of the Infrastructure plinths and models on the platform. */
  modelScale: 0.58,
  /** Clearance between neighbouring plinths, world units. */
  gap: 0.2,
  centre: 'dc-core',
  tether: { width: 0.012, intensity: 1.1 },
  /** Left and right side of the horseshoe, front to back (group order). */
  left: ['core-systems', 'firewall', 'ids-ips', 'vpn', 'internet'],
  right: ['databases', 'applications', 'user-services', 'corporate-network', 'branches'],
} as const;
