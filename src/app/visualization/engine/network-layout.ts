import {
  GLOBE,
  NETWORK_LAYOUT,
  NETWORK_LINK,
  NETWORK_PARTICLE,
  PLATFORM,
} from './config/network-style';
import type { Vec3 } from './framing';
import { hash01, type ParticleSpec } from './layout';
import type { SceneDevice, SceneDeviceLink, SceneGroup, SceneLink } from './scene-input';

const DEG = Math.PI / 180;

/** Angular position on the globe, degrees; longitude 0 faces the default camera. */
export interface GlobeAngle {
  readonly lon: number;
  readonly lat: number;
}

export interface NetworkLayout {
  readonly hubs: ReadonlyMap<string, GlobeAngle>;
  readonly devices: ReadonlyMap<string, GlobeAngle>;
  /** Hub each device is drawn around. */
  readonly hubOf: ReadonlyMap<string, string>;
  readonly captions: ReadonlyMap<string, GlobeAngle>;
}

/** World position of an angle at `radius` (× globe radius) around the globe centre. */
export function globePoint(angle: GlobeAngle, radius: number = NETWORK_LAYOUT.lift): Vec3 {
  const r = GLOBE.radius * radius;
  const lon = angle.lon * DEG;
  const lat = angle.lat * DEG;
  return [
    r * Math.sin(lon) * Math.cos(lat),
    GLOBE.centerY + r * Math.sin(lat),
    r * Math.cos(lon) * Math.cos(lat),
  ];
}

/** Outward unit normal of a globe position. */
export function globeNormal(p: Vec3): Vec3 {
  const v: Vec3 = [p[0], p[1] - GLOBE.centerY, p[2]];
  const len = Math.hypot(...v) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

/**
 * Sector longitudes for the network groups (NETWORK §4): the front hemisphere split in group
 * order, widths weighted by √(devices) and hub count. The split is made in screen space
 * (sin of longitude) so sectors near the limb are not compressed by the projection.
 */
export function sectors(
  groups: readonly SceneGroup[],
  devices: readonly SceneDevice[],
): Map<string, { from: number; to: number }> {
  const count = new Map<string, number>();
  for (const d of devices) count.set(d.parent, (count.get(d.parent) ?? 0) + 1);
  const weights = groups.map(
    (g) =>
      NETWORK_LAYOUT.sectorWeight.devices *
        Math.sqrt(
          Math.max(
            1,
            g.hubs.reduce((n, h) => n + (count.get(h) ?? 0), 0),
          ),
        ) +
      NETWORK_LAYOUT.sectorWeight.hubs * g.hubs.length,
  );
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const [lo, hi] = NETWORK_LAYOUT.longitude.map((d) => Math.sin(d * DEG));
  const lon = (u: number) => Math.asin(clamp(u, -1, 1)) / DEG;
  const out = new Map<string, { from: number; to: number }>();
  let at = lo!;
  groups.forEach((g, i) => {
    const width = ((hi! - lo!) * weights[i]!) / total;
    out.set(g.id, { from: lon(at), to: lon(at + width) });
    at += width;
  });
  return out;
}

/**
 * Deterministic node placement (NETWORK §4): hubs inside their group sector, devices around their
 * hub with the legacy radial tree (`network-topology.js` `_computeLayout`) mapped to angular
 * offsets. Independent of status, so positions stay put across scenarios.
 */
export function networkLayout(
  groups: readonly SceneGroup[],
  devices: readonly SceneDevice[],
): NetworkLayout {
  const hubs = new Map<string, GlobeAngle>();
  const captions = new Map<string, GlobeAngle>();
  const band = NETWORK_LAYOUT.hubLatitude;
  let sector = 0;
  for (const [id, s] of sectors(groups, devices)) {
    const group = groups.find((g) => g.id === id)!;
    const n = group.hubs.length;
    const centre = (s.from + s.to) / 2;
    const width = s.to - s.from;
    group.hubs.forEach((hub, k) => {
      const lat = n === 1 ? 0 : band - (2 * band * k) / (n - 1);
      const lon = centre + (n === 1 ? 0 : (k - (n - 1) / 2) * width * 0.18);
      hubs.set(hub, { lon, lat });
    });
    const [low, high] = NETWORK_LAYOUT.captionLatitude;
    captions.set(id, { lon: centre, lat: sector++ % 2 === 0 ? high : low });
  }

  // Tangent-plane degrees (x east, y north); converted to lon/lat around each hub at the end.
  const pos = new Map<string, [number, number]>();
  for (const [id, a] of hubs) pos.set(id, [a.lon, a.lat]);
  const known = new Set(devices.map((d) => d.id));
  const kids = new Map<string, SceneDevice[]>();
  devices.forEach((d, i) => {
    const deviceUplinks = d.uplinks.filter((u) => known.has(u));
    const parent =
      deviceUplinks.length > 1 && deviceUplinks.length === d.uplinks.length
        ? d.uplinks[i % d.uplinks.length]!
        : (d.uplinks[0] ?? d.parent);
    kids.set(parent, [...(kids.get(parent) ?? []), d]);
  });

  const hubOf = new Map<string, string>();
  const { ring0, ring1, ringDeep } = NETWORK_LAYOUT;
  const place = (parentId: string, hub: string, depth: number, outward: number): void => {
    const list = kids.get(parentId);
    const c = pos.get(parentId);
    if (!list || !c) return;
    const n = list.length;
    list.forEach((d, i) => {
      if (pos.has(d.id)) return;
      let angle: number;
      let r: number;
      if (depth === 0) {
        r = Math.min(ring0.max, Math.max(ring0.min, ring0.min + n * ring0.perDevice));
        angle = (i / n) * Math.PI * 2 + 0.4;
      } else {
        const span = Math.min(Math.PI * 1.3, 0.5 + n * 0.32);
        angle = outward + (n === 1 ? 0 : (i / (n - 1) - 0.5) * span);
        r = depth === 1 ? ring1.base + n * ring1.perDevice : ringDeep;
      }
      pos.set(d.id, [c[0] + Math.cos(angle) * r, c[1] + Math.sin(angle) * r]);
      hubOf.set(d.id, hub);
      place(d.id, hub, depth + 1, angle);
    });
  };
  for (const hub of hubs.keys()) place(hub, hub, 0, 0);

  const placed = new Map<string, GlobeAngle>();
  for (const d of devices) {
    const hub = hubOf.get(d.id) ?? d.parent;
    const h = hubs.get(hub);
    const p = pos.get(d.id);
    if (!h || !p) {
      if (h) placed.set(d.id, h);
      hubOf.set(d.id, hub);
      continue;
    }
    const lat = clamp(p[1], -75, 75);
    const lon = clamp(h.lon + (p[0] - h.lon) / Math.cos(lat * DEG), -85, 85);
    placed.set(d.id, { lon, lat });
  }
  return { hubs, devices: placed, hubOf, captions };
}

/**
 * Platform positions on the front arc beneath the globe (NETWORK §5a): group order along the arc,
 * neighbours spaced by their footprint radii plus `gap` (world units), the Data Center core at
 * the centre. The arc widens when the footprints do not fit the span.
 */
export function platformLayout(
  items: readonly { id: string; radius: number }[],
  gap = PLATFORM.gap,
): Map<string, { x: number; z: number; angle: number }> {
  const known = PLATFORM.order as readonly string[];
  const order = [
    ...known.flatMap((id) => items.filter((i) => i.id === id)),
    ...items.filter((i) => !known.includes(i.id)),
  ];
  const out = new Map<string, { x: number; z: number; angle: number }>();
  if (!order.length) return out;
  const along = [0];
  for (let i = 1; i < order.length; i++)
    along.push(along[i - 1]! + order[i - 1]!.radius + order[i]!.radius + gap);
  const centre = order.findIndex((i) => i.id === PLATFORM.centre);
  const offset = along[centre < 0 ? Math.floor(order.length / 2) : centre]!;
  const reach = Math.max(offset, along.at(-1)! - offset);
  const r = Math.max(GLOBE.radius * PLATFORM.radiusFactor, reach / (PLATFORM.spanDeg * DEG));
  order.forEach((item, i) => {
    const angle = (along[i]! - offset) / r;
    out.set(item.id, { x: r * Math.sin(angle), z: r * Math.cos(angle), angle });
  });
  return out;
}

/**
 * Great-circle arc between two globe positions (NETWORK §5): spherical interpolation around the
 * centre with a sine-profile lift; `lift` in world units at the midpoint.
 */
export function globeArc(
  a: Vec3,
  b: Vec3,
  lift: number,
  samples: number = NETWORK_LINK.samples,
): Vec3[] {
  const c = GLOBE.centerY;
  const u = globeNormal(a);
  const v = globeNormal(b);
  const ra = Math.hypot(a[0], a[1] - c, a[2]);
  const rb = Math.hypot(b[0], b[1] - c, b[2]);
  const dot = clamp(u[0] * v[0] + u[1] * v[1] + u[2] * v[2], -1, 1);
  const omega = Math.acos(dot);
  const s = Math.sin(omega);
  const points: Vec3[] = [];
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1);
    const k0 = s < 1e-6 ? 1 - t : Math.sin((1 - t) * omega) / s;
    const k1 = s < 1e-6 ? t : Math.sin(t * omega) / s;
    const n: Vec3 = [k0 * u[0] + k1 * v[0], k0 * u[1] + k1 * v[1], k0 * u[2] + k1 * v[2]];
    const len = Math.hypot(...n) || 1;
    const r = ra + (rb - ra) * t + lift * Math.sin(Math.PI * t);
    points.push([(n[0] / len) * r, c + (n[1] / len) * r, (n[2] / len) * r]);
  }
  return points;
}

/** Midpoint lift of an area arc: R × (0.08 + 0.25 × angle / π). */
export function areaArcLift(a: Vec3, b: Vec3): number {
  const u = globeNormal(a);
  const v = globeNormal(b);
  const angle = Math.acos(clamp(u[0] * v[0] + u[1] * v[1] + u[2] * v[2], -1, 1));
  const { base, perRad } = NETWORK_LINK.areaLift;
  return GLOBE.radius * (base + (perRad * angle) / Math.PI);
}

/**
 * Pulses on the globe (NETWORK §6): area links 2 (3 when critical) at 0.17 / 0.10 / 0.26; device
 * links a deterministic 60 % of healthy traffic links plus every non-healthy link at
 * 0.28 + hash × 0.2. None on unavailable links; `dim` per link; device pulses omitted when
 * `areaOnly` (Low tier). Curve index = area links first, then device links.
 */
export function networkParticlePlan(
  areaLinks: readonly SceneLink[],
  deviceLinks: readonly SceneDeviceLink[],
  options: { dim?: (id: string) => number; areaOnly?: boolean } = {},
): ParticleSpec[] {
  const dim = options.dim ?? (() => 1);
  const out: ParticleSpec[] = [];
  const colorOf = (state: SceneLink['state']) =>
    state === 'warning' ? 'warning' : state === 'critical' ? 'critical' : 'traffic';
  areaLinks.forEach((link, linkIndex) => {
    if (link.state === 'unavailable') return;
    const count = link.state === 'critical' ? 3 : 2;
    const speed =
      NETWORK_PARTICLE.area[
        link.state === 'warning' ? 'warning' : link.state === 'critical' ? 'critical' : 'normal'
      ];
    for (let i = 0; i < count; i++)
      out.push({
        linkIndex,
        phase: (i / count + hash01(`${link.id}${i}`) * 0.2) % 1,
        speed,
        color: colorOf(link.state),
        dim: dim(link.id),
      });
  });
  if (!options.areaOnly) {
    const { base, spread, healthyShare } = NETWORK_PARTICLE.device;
    deviceLinks.forEach((link, i) => {
      if (link.state === 'unavailable') return;
      if (link.state === 'traffic' && hash01(link.id) >= healthyShare) return;
      out.push({
        linkIndex: areaLinks.length + i,
        phase: hash01(`${link.id}p`),
        speed: base + hash01(`${link.id}s`) * spread,
        color: colorOf(link.state),
        dim: dim(link.id),
      });
    });
  }
  return out.slice(0, NETWORK_PARTICLE.max);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
