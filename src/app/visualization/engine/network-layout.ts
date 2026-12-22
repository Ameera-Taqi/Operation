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

/** Screen-disc position (unit = globe radius; u right, v up) for the default network camera. */
export interface DiscPoint {
  readonly u: number;
  readonly v: number;
}

/**
 * Point of the visible disc projected back onto the sphere as seen from the network camera
 * (azimuth 0, `viewElevationDeg`): the camera-facing hemisphere maps one-to-one onto the disc.
 */
export function discToGlobe(p: DiscPoint): GlobeAngle {
  const e = NETWORK_LAYOUT.viewElevationDeg * DEG;
  const r = Math.hypot(p.u, p.v);
  const k = r > NETWORK_LAYOUT.maxRadius ? NETWORK_LAYOUT.maxRadius / r : 1;
  const u = p.u * k;
  const v = p.v * k;
  const w = Math.sqrt(Math.max(0, 1 - u * u - v * v));
  // right = (1, 0, 0), up = (0, cos e, −sin e), forward (towards the camera) = (0, sin e, cos e)
  const x = u;
  const y = v * Math.cos(e) + w * Math.sin(e);
  const z = -v * Math.sin(e) + w * Math.cos(e);
  return { lon: Math.atan2(x, z) / DEG, lat: Math.asin(clamp(y, -1, 1)) / DEG };
}

/**
 * Angular screen sectors of the groups around the centre group (NETWORK §4): group order,
 * clockwise from `startDeg`, widths weighted by √(devices) and hub count. Degrees, `from` > `to`.
 */
export function sectors(
  groups: readonly SceneGroup[],
  devices: readonly SceneDevice[],
): Map<string, { from: number; to: number }> {
  const count = new Map<string, number>();
  for (const d of devices) count.set(d.parent, (count.get(d.parent) ?? 0) + 1);
  const ring = groups.filter((g) => g.id !== NETWORK_LAYOUT.centreGroup);
  const weights = ring.map(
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
  const out = new Map<string, { from: number; to: number }>();
  let at = NETWORK_LAYOUT.startDeg;
  ring.forEach((g, i) => {
    const width = (360 * weights[i]!) / total;
    out.set(g.id, { from: at, to: at - width });
    at -= width;
  });
  return out;
}

/**
 * Deterministic node placement (NETWORK §4) on the visible disc: the centre group's first hub in
 * the middle with its other hubs on a small ring, the other groups' hubs on the hub ring inside
 * their sector; devices around their hub with the legacy radial tree (`network-topology.js`
 * `_computeLayout`), the first ring fanned away from the disc centre. Independent of status, so
 * positions stay put across scenarios.
 */
export function networkLayout(
  groups: readonly SceneGroup[],
  devices: readonly SceneDevice[],
): NetworkLayout {
  const L = NETWORK_LAYOUT;
  const disc = new Map<string, DiscPoint>();
  const captions = new Map<string, GlobeAngle>();
  const polar = (deg: number, r: number): DiscPoint => ({
    u: Math.cos(deg * DEG) * r,
    v: Math.sin(deg * DEG) * r,
  });
  const centre = groups.find((g) => g.id === L.centreGroup);
  if (centre) {
    centre.hubs.forEach((hub, k) => {
      if (k === 0) disc.set(hub, { u: 0, v: 0 });
      else
        disc.set(
          hub,
          polar(L.startDeg - 90 - (360 * (k - 1)) / (centre.hubs.length - 1), L.centreRing),
        );
    });
  }
  for (const [id, s] of sectors(groups, devices)) {
    const group = groups.find((g) => g.id === id)!;
    const n = group.hubs.length;
    const mid = (s.from + s.to) / 2;
    const width = s.from - s.to;
    group.hubs.forEach((hub, k) => {
      const offset = n === 1 ? 0 : (k / (n - 1) - 0.5) * width * L.hubSpread;
      const r = L.hubRing + (n === 1 ? 0 : (k % 2 === 0 ? 1 : -1) * L.hubStagger);
      disc.set(hub, polar(mid - offset, r));
    });
    const c = polar(mid, L.captionRadius);
    captions.set(id, discToGlobe(c));
  }
  const hubAngles = new Map<string, GlobeAngle>();
  for (const [id, p] of disc) hubAngles.set(id, discToGlobe(p));

  // Legacy tree in layout degrees, converted to disc units by `treeScale`.
  const pos = new Map<string, DiscPoint>(disc);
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
  const { ring0, ring1, ringDeep } = L;
  const place = (parentId: string, hub: string, depth: number, outward: number): void => {
    const list = kids.get(parentId);
    const c = pos.get(parentId);
    if (!list || !c) return;
    const n = list.length;
    const hubPoint = disc.get(hub)!;
    const central = Math.hypot(hubPoint.u, hubPoint.v) < 1e-6;
    list.forEach((d, i) => {
      if (pos.has(d.id)) return;
      let angle: number;
      let r: number;
      if (depth === 0) {
        r = Math.min(ring0.max, Math.max(ring0.min, ring0.min + n * ring0.perDevice));
        if (central) angle = (i / n) * Math.PI * 2 + 0.4;
        else {
          const fan = Math.min(L.fanDeg * DEG, 0.9 + n * 0.5);
          angle = outward + (n === 1 ? 0 : (i / (n - 1) - 0.5) * fan);
        }
      } else {
        const span = Math.min(Math.PI * 1.3, 0.5 + n * 0.32);
        angle = outward + (n === 1 ? 0 : (i / (n - 1) - 0.5) * span);
        r = depth === 1 ? ring1.base + n * ring1.perDevice : ringDeep;
      }
      r *= L.treeScale;
      pos.set(d.id, { u: c.u + Math.cos(angle) * r, v: c.v + Math.sin(angle) * r });
      hubOf.set(d.id, hub);
      place(d.id, hub, depth + 1, angle);
    });
  };
  for (const [hub, p] of disc) place(hub, hub, 0, Math.atan2(p.v, p.u));

  const placed = new Map<string, GlobeAngle>();
  for (const d of devices) {
    const hub = hubOf.get(d.id) ?? d.parent;
    const p = pos.get(d.id);
    hubOf.set(d.id, hub);
    if (p) placed.set(d.id, discToGlobe(p));
    else if (hubAngles.has(hub)) placed.set(d.id, hubAngles.get(hub)!);
  }
  return { hubs: hubAngles, devices: placed, hubOf, captions };
}

/**
 * Platform positions on the horseshoe beneath the globe (NETWORK §5a, Design 03): the Data Center
 * in front of the globe foot, each side walking outward and alternating between a front and a back
 * row. Neighbours on the same row keep their footprints (radius + `gap`) apart; neighbours on the
 * other row may overlap horizontally by `stagger`, so models never stack behind each other on
 * screen. Rows bend back with distance. `angle` is the facing offset, positive right.
 */
export function platformLayout(
  items: readonly { id: string; radius: number }[],
  gap = PLATFORM.gap,
): Map<string, { x: number; z: number; angle: number }> {
  const R = GLOBE.radius;
  const out = new Map<string, { x: number; z: number; angle: number }>();
  const radiusOf = new Map(items.map((i) => [i.id, i.radius]));
  const centre = items.find((i) => i.id === PLATFORM.centre);
  if (centre) out.set(centre.id, { x: 0, z: R * PLATFORM.centreFactor, angle: 0 });
  const listed = new Set<string>([PLATFORM.centre, ...PLATFORM.left, ...PLATFORM.right]);
  const extra = items.filter((i) => !listed.has(i.id)).map((i) => i.id);
  const sides: [readonly string[], number][] = [
    [[...PLATFORM.left, ...extra.filter((_, k) => k % 2 === 0)], -1],
    [[...PLATFORM.right, ...extra.filter((_, k) => k % 2 === 1)], 1],
  ];
  const centreR = centre ? centre.radius : 0;
  for (const [ids, sign] of sides) {
    const last: ({ x: number; r: number } | undefined)[] = [undefined, undefined];
    ids
      .filter((id) => radiusOf.has(id))
      .forEach((id, k) => {
        const r = radiusOf.get(id)!;
        const row = k % 2;
        const same = last[row];
        const other = last[1 - row];
        const x = Math.max(
          centreR + r + gap,
          same ? same.x + same.r + r + gap : 0,
          other ? other.x + (other.r + r) * PLATFORM.stagger : 0,
        );
        const z = R * (row === 0 ? PLATFORM.frontRow : PLATFORM.backRow) - PLATFORM.bend * x * x;
        out.set(id, { x: sign * x, z, angle: sign * Math.atan2(x, R * 2) });
        last[row] = { x, r };
      });
  }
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
