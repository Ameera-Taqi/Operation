import type { IsoCameraPreset } from './config/camera-presets';
import { LAYOUT, LINK, PARTICLE } from './config/scene-style';
import { viewBasis, viewDirection, type Vec3 } from './framing';
import type { SceneLink } from './scene-input';

/** An area's extent around its domain position (world units, before spread). */
export interface AreaFootprint {
  readonly x: number;
  readonly z: number;
  /** Plinth radius. */
  readonly radius: number;
  /** Model top. */
  readonly top: number;
}

export interface Spread {
  readonly x: number;
  readonly z: number;
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Projected width / height of the layout for a spread (label band included). */
export function layoutAspect(
  areas: readonly AreaFootprint[],
  preset: IsoCameraPreset,
  spread: Spread,
): number {
  const { right, up } = viewBasis(viewDirection(preset.azimuthDeg, preset.elevationDeg));
  let u0 = Infinity;
  let u1 = -Infinity;
  let v0 = Infinity;
  let v1 = -Infinity;
  for (const a of areas) {
    const cx = a.x * spread.x;
    const cz = a.z * spread.z;
    for (const dx of [-a.radius, a.radius]) {
      for (const dz of [-a.radius, a.radius + LAYOUT.labelDepth]) {
        for (const y of [0, a.top]) {
          const p: Vec3 = [cx + dx, y, cz + dz];
          const u = dot(p, right);
          const v = dot(p, up);
          u0 = Math.min(u0, u);
          u1 = Math.max(u1, u);
          v0 = Math.min(v0, v);
          v1 = Math.max(v1, v);
        }
      }
    }
  }
  return (u1 - u0) / Math.max(1e-3, v1 - v0);
}

/**
 * Legacy adaptive spread (`infrastructure-view.js` `_bestSpread`): spacing grows along the axis
 * that brings the layout's projected aspect towards the usable stage aspect, so empty bands are
 * filled by spacing rather than by shrinking the models. Never below the base spread, capped.
 */
export function bestSpread(
  areas: readonly AreaFootprint[],
  preset: IsoCameraPreset,
  targetAspect: number,
): Spread {
  if (!areas.length || !Number.isFinite(targetAspect) || targetAspect <= 0)
    return { ...LAYOUT.baseSpread };
  const max = LAYOUT.maxSpread;
  let x: number = LAYOUT.baseSpread.x;
  let z: number = LAYOUT.baseSpread.z;
  if (layoutAspect(areas, preset, { x, z }) > targetAspect) {
    while (z < max.z && layoutAspect(areas, preset, { x, z }) > targetAspect) z += 0.01;
  } else {
    while (x < max.x && layoutAspect(areas, preset, { x, z }) < targetAspect) x += 0.01;
  }
  return { x: Math.min(max.x, +x.toFixed(2)), z: Math.min(max.z, +z.toFixed(2)) };
}

/** Quadratic Bézier between two rim points, midpoint lifted with distance (legacy, THREEJS §10). */
export function linkCurve(a: Vec3, b: Vec3, samples: number = LINK.samples): Vec3[] {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const mid: Vec3 = [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2 + LINK.lift.base + d * LINK.lift.perUnit,
    (a[2] + b[2]) / 2,
  ];
  const points: Vec3[] = [];
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1);
    const k0 = (1 - t) * (1 - t);
    const k1 = 2 * (1 - t) * t;
    const k2 = t * t;
    points.push([
      k0 * a[0] + k1 * mid[0] + k2 * b[0],
      k0 * a[1] + k1 * mid[1] + k2 * b[1],
      k0 * a[2] + k1 * mid[2] + k2 * b[2],
    ]);
  }
  return points;
}

/** Rim point of a plinth facing another position (flat, at plinth height). */
export function rimPoint(
  from: { x: number; z: number },
  towards: { x: number; z: number },
  radius: number,
  y: number,
): Vec3 {
  const dx = towards.x - from.x;
  const dz = towards.z - from.z;
  const len = Math.hypot(dx, dz) || 1;
  return [from.x + (dx / len) * radius, y, from.z + (dz / len) * radius];
}

/** FNV-1a hash of a string mapped to [0, 1): deterministic jitter (THREEJS §11). */
export function hash01(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) / 0x100000000;
}

export interface ParticleSpec {
  readonly linkIndex: number;
  /** Start position along the curve, 0–1. */
  readonly phase: number;
  /** Curve fraction per second. */
  readonly speed: number;
  /** Colour class: healthy links pulse in the traffic colour (legacy). */
  readonly color: 'traffic' | 'warning' | 'critical';
  /** Brightness factor (dimmed outside a focus); 1 when omitted. */
  readonly dim?: number;
}

/**
 * Pulses per link with the legacy rules: none on unavailable links or links dimmed by an incident
 * focus; 3 when critical, 2 for edge/data links, otherwise 1; speed by state with ±10 %
 * deterministic jitter; evenly spaced phases. Direction is the connection's `from → to`.
 */
export function particlePlan(
  links: readonly SceneLink[],
  hidden: (link: SceneLink) => boolean = () => false,
): ParticleSpec[] {
  const out: ParticleSpec[] = [];
  links.forEach((link, linkIndex) => {
    if (link.state === 'unavailable' || hidden(link)) return;
    const count =
      link.state === 'critical' ? 3 : link.kind === 'edge' || link.kind === 'data' ? 2 : 1;
    const base =
      link.state === 'warning'
        ? PARTICLE.speed.warning
        : link.state === 'critical'
          ? PARTICLE.speed.critical
          : PARTICLE.speed.normal;
    const color =
      link.state === 'warning' ? 'warning' : link.state === 'critical' ? 'critical' : 'traffic';
    for (let i = 0; i < count; i++) {
      const h = hash01(`${link.id}#${i}`);
      out.push({
        linkIndex,
        phase: (i / count + h * 0.15) % 1,
        speed: base * (1 - PARTICLE.jitter + 2 * PARTICLE.jitter * hash01(`${link.id}~${i}`)),
        color,
      });
    }
  });
  return out.slice(0, PARTICLE.maxInstances);
}
