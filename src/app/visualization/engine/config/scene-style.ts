import { KPI_STATUS_COLOR } from '../../../core/domain/kpi-thresholds';
import type { OperationalStatus } from '../../../core/models';
import type { LinkState } from '../scene-input';

/**
 * Visual constants of the Infrastructure scene (THREEJS-VISUAL-ARCHITECTURE §9–§14). Status
 * colours are the domain's (DS-12, `npm run tokens:check`); intensities are linear HDR multipliers:
 * only values whose luminance exceeds the bloom threshold (1.0) glow.
 */
export const TRAFFIC_COLOR = '#27c5ff';
export const ACCENT_COLOR = '#27c5ff';

export const STATUS_COLOR: Readonly<Record<OperationalStatus, string>> = KPI_STATUS_COLOR;

/** Legacy link colours (`infrastructure-view.js` `LINK_COLOR`). */
export const LINK_COLOR: Readonly<Record<LinkState, string>> = {
  healthy: STATUS_COLOR.healthy,
  traffic: TRAFFIC_COLOR,
  warning: STATUS_COLOR.warning,
  critical: STATUS_COLOR.critical,
  unavailable: STATUS_COLOR.unavailable,
};

/** Layout: legacy adaptive spread limits (THREEJS §3 "Content spread"). */
export const LAYOUT = {
  /** Starting spread: plinths circumscribe the model bases, so neighbours need this spacing. */
  baseSpread: { x: 1.15, z: 1.32 },
  maxSpread: { x: 1.55, z: 1.5 },
  /** Label band below each plinth, for spread and framing (world units). */
  labelDepth: 0.55,
  labelClearance: 0.35,
} as const;

/**
 * Runtime plinths (DS-14, THREEJS §9). The disc circumscribes the model's square base:
 * radius = factor × half-diagonal (the spec's 0.62 × diagonal made neighbouring plinths overlap).
 */
export const PLINTH = {
  radiusFactor: 0.95,
  minRadius: 0.95,
  height: 0.16,
  datacenterScale: 1.25,
  /** Second tier of the Data Center plinth, as a fraction of its radius. */
  upperTier: { radius: 0.82, height: 0.1 },
  color: '#0c1826',
  metalness: 0.85,
  roughness: 0.32,
  /** `datacenter`: brighter rim on the focal asset (Design 02 hierarchy). */
  rim: { color: ACCENT_COLOR, intensity: 1.35, datacenter: 1.75, hover: 2.1, tube: 0.022 },
  /** Status halo on the floor just outside the disc. */
  statusRing: { radius: 1.11, width: 0.035 },
  glowPool: { radius: 1.5, opacity: 0.5 },
  contactShadow: { radius: 1.3, opacity: 0.95 },
} as const;

/** Status ring intensity (THREEJS §9): healthy stays below the bloom threshold. */
export const STATUS_RING_INTENSITY: Readonly<Record<OperationalStatus, number>> = {
  healthy: 0.6,
  warning: 1.6,
  critical: 2.4,
  unavailable: 0.45,
};

/** Breathing pulse of critical rings and beacons (THREEJS §12). */
export const PULSE_PERIOD_S = 1.6;

export const BEACON = { height: 3.2, radius: 0.32, intensity: 1.9 } as const;

/** Connection paths (THREEJS §10); widths in world units so they scale with zoom like D02. */
export const LINK = {
  samples: 48,
  lift: { base: 0.3, perUnit: 0.05 },
  coreWidth: 0.034,
  emphasisWidth: 0.05,
  haloWidth: 0.11,
  haloOpacity: 0.09,
  coreIntensity: 1.6,
  dash: { size: 0.16, gap: 0.12 },
  /** Opacity factor of links outside the incident focus. */
  dimFactor: 0.15,
} as const;

/** Traffic particles (THREEJS §11, legacy counts and speeds). */
export const PARTICLE = {
  speed: { normal: 0.26, warning: 0.16, critical: 0.42 },
  jitter: 0.1,
  size: 0.38,
  intensity: 2.6,
  maxInstances: 600,
} as const;

/** Hover, selection and incident focus (THREEJS §14). */
export const EMPHASIS = {
  selectedScale: 1.03,
  selectionRing: { radius: 1.24, width: 0.045, arc: 1.5 * Math.PI, intensity: 2, speed: 0.9 },
  dimFactor: 0.25,
  focusFill: 0.72,
  focusZoom: [1, 1.25] as const,
} as const;

/** Labels show icon and status only below this zoom (THREEJS §13 LOD). */
export const LABEL_COMPACT_ZOOM = 0.95;
