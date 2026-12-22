import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import type { OperationalStatus } from '../../../core/models';
import { NODE } from '../config/network-style';
import {
  ACCENT_COLOR,
  PULSE_PERIOD_S,
  STATUS_COLOR,
  STATUS_RING_INTENSITY,
} from '../config/scene-style';
import type { Vec3 } from '../framing';
import type { PickResult } from '../scene-controller';
import { DisposalRegistry } from './disposal';

export interface NodeSpec {
  readonly id: string;
  readonly position: Vec3;
  readonly normal: Vec3;
  /** Visual radius (devices); hubs use `NODE.hubCore`. */
  readonly radius: number;
  readonly status: OperationalStatus;
}

/** Incident marks on nodes (NETWORK §8). */
export interface NodeMark {
  readonly id: string;
  /** `threat`: security incident (segmented ring); `incident`: asset failure (plain ring). */
  readonly kind: 'threat' | 'incident' | 'detection';
  readonly color: string;
  /** Suspected activity: dashed ring. */
  readonly dashed: boolean;
  /** Active activity breathes; contained / resolved stays still. */
  readonly pulse: boolean;
}

export interface NodeEmphasis {
  readonly selectedId: string | null;
  readonly hoveredId: string | null;
  /** Brightness factor per node; 1 when absent. */
  readonly level: ReadonlyMap<string, number>;
  readonly marks: readonly NodeMark[];
}

const NO_EMPHASIS: NodeEmphasis = {
  selectedId: null,
  hoveredId: null,
  level: new Map(),
  marks: [],
};

/** Rings face a blend of the surface normal and the default view so limb nodes stay legible. */
const VIEW = new THREE.Vector3(0, Math.sin((18 * Math.PI) / 180), Math.cos((18 * Math.PI) / 180));
const Z = new THREE.Vector3(0, 0, 1);
const SPIN = new THREE.Quaternion();

const DEVICE_INTENSITY: Readonly<Record<OperationalStatus, number>> = {
  healthy: NODE.deviceIntensity,
  warning: 1.35,
  critical: 1.7,
  unavailable: 0.7,
};

const GLOW_VERTEX = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
uniform float uViewportHeight;
uniform float uTime;
uniform float uPulse;
varying vec3 vColor;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  float breathe = mix(1.0, 0.78 + 0.22 * sin(6.2831853 * uTime / ${PULSE_PERIOD_S.toFixed(2)}), uPulse);
  gl_PointSize = aSize * projectionMatrix[1][1] * uViewportHeight * 0.5 / gl_Position.w;
  vColor = aColor * breathe;
}`;

const GLOW_FRAGMENT = /* glsl */ `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = pow(1.0 - d, 2.2);
  gl_FragColor = vec4(vColor * a, a);
}`;

function facing(normal: Vec3): THREE.Quaternion {
  const n = new THREE.Vector3(...normal).addScaledVector(VIEW, 1.2).normalize();
  return new THREE.Quaternion().setFromUnitVectors(Z, n);
}

/** Ring split into `segments` arcs, each covering `fill` of its slot (dashed / segmented). */
function segmentedRing(inner: number, outer: number, segments: number, fill: number) {
  const parts: THREE.BufferGeometry[] = [];
  const slot = (Math.PI * 2) / segments;
  for (let i = 0; i < segments; i++)
    parts.push(new THREE.RingGeometry(inner, outer, 6, 1, i * slot, slot * fill));
  const merged = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return merged;
}

const hdr = (hex: string, k: number) => new THREE.Color(hex).multiplyScalar(k);

/**
 * Network nodes on the globe (NETWORK §4, §7–§9): instanced hub cores, status and identity rings,
 * instanced device nodes sized by kind, soft glow only for non-healthy nodes, beacons for critical
 * hubs, incident marks (threat / incident / detection rings), selection sweep and hover ring.
 * Invisible instanced pick spheres carry `userData.picks`.
 */
export class NetworkNodeLayer {
  readonly root = new THREE.Group();
  private readonly registry = new DisposalRegistry();
  private readonly statusRegistry = new DisposalRegistry();
  private readonly markRegistry = new DisposalRegistry();
  private readonly statusRoot = new THREE.Group();
  private readonly markRoot = new THREE.Group();
  private hubs: readonly NodeSpec[] = [];
  private devices: readonly NodeSpec[] = [];
  private hubIndex = new Map<string, number>();
  private deviceIndex = new Map<string, number>();
  private hubCores: THREE.InstancedMesh | null = null;
  private identity: THREE.InstancedMesh | null = null;
  private deviceMesh: THREE.InstancedMesh | null = null;
  private glow: THREE.ShaderMaterial | null = null;
  private statusRings = new Map<string, { mesh: THREE.InstancedMesh; index: number }>();
  private beacons: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private pulsing: { mesh: THREE.Mesh; material: THREE.MeshBasicMaterial; base: THREE.Color }[] =
    [];
  private detections: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private selection: THREE.Mesh | null = null;
  private hover: THREE.Mesh | null = null;
  private emphasis: NodeEmphasis = NO_EMPHASIS;
  private geometries: {
    threat: THREE.BufferGeometry;
    suspected: THREE.BufferGeometry;
    incident: THREE.BufferGeometry;
    detection: THREE.BufferGeometry;
  } | null = null;
  readonly proxies: THREE.Object3D[] = [];

  constructor(private readonly beaconTexture: THREE.Texture) {
    this.root.name = 'network-nodes';
    this.statusRoot.name = 'network-status';
    this.markRoot.name = 'network-marks';
    this.root.add(this.statusRoot, this.markRoot);
  }

  /** Centre of a node (selection rings, labels, tethers). */
  positionOf(id: string): Vec3 | null {
    const h = this.hubIndex.get(id);
    if (h !== undefined) return this.hubs[h]!.position;
    const d = this.deviceIndex.get(id);
    return d !== undefined ? this.devices[d]!.position : null;
  }

  normalOf(id: string): Vec3 | null {
    const h = this.hubIndex.get(id);
    if (h !== undefined) return this.hubs[h]!.normal;
    const d = this.deviceIndex.get(id);
    return d !== undefined ? this.devices[d]!.normal : null;
  }

  isHub(id: string): boolean {
    return this.hubIndex.has(id);
  }

  build(hubs: readonly NodeSpec[], devices: readonly NodeSpec[]): void {
    this.clear();
    this.hubs = hubs;
    this.devices = devices;
    this.hubIndex = new Map(hubs.map((h, i) => [h.id, i]));
    this.deviceIndex = new Map(devices.map((d, i) => [d.id, i]));
    const r = this.registry;
    const m = new THREE.Matrix4();
    const one = new THREE.Vector3(1, 1, 1);
    const proxyMaterial = r.trackMaterial(new THREE.MeshBasicMaterial({ visible: false }));

    this.hubCores = new THREE.InstancedMesh(
      r.track(new THREE.SphereGeometry(NODE.hubCore, 24, 16)),
      r.trackMaterial(new THREE.MeshBasicMaterial({ color: 0xffffff })),
      hubs.length,
    );
    this.identity = new THREE.InstancedMesh(
      r.track(new THREE.RingGeometry(NODE.identityRing.inner, NODE.identityRing.outer, 64)),
      r.trackMaterial(
        new THREE.MeshBasicMaterial({
          color: hdr(ACCENT_COLOR, 1),
          transparent: true,
          opacity: NODE.identityRing.alpha,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
      hubs.length,
    );
    const hubPicks = new THREE.InstancedMesh(
      r.track(new THREE.SphereGeometry(NODE.hubPick, 12, 8)),
      proxyMaterial,
      hubs.length,
    );
    hubs.forEach((h, i) => {
      const p = new THREE.Vector3(...h.position);
      const q = facing(h.normal);
      this.hubCores!.setMatrixAt(i, m.compose(p, new THREE.Quaternion(), one));
      this.identity!.setMatrixAt(i, m.compose(p, q, one));
      hubPicks.setMatrixAt(i, m.compose(p, new THREE.Quaternion(), one));
    });
    hubPicks.userData['picks'] = hubs.map((h) => ({ kind: 'area', id: h.id }) satisfies PickResult);
    this.hubCores.name = 'network-hubs';
    this.identity.name = 'network-identity-rings';
    hubPicks.name = 'network-hub-picks';

    this.deviceMesh = new THREE.InstancedMesh(
      r.track(new THREE.IcosahedronGeometry(1, 1)),
      r.trackMaterial(new THREE.MeshBasicMaterial({ color: 0xffffff })),
      Math.max(1, devices.length),
    );
    this.deviceMesh.count = devices.length;
    const devicePicks = new THREE.InstancedMesh(
      r.track(new THREE.SphereGeometry(1, 8, 6)),
      proxyMaterial,
      Math.max(1, devices.length),
    );
    devicePicks.count = devices.length;
    devices.forEach((d, i) =>
      devicePicks.setMatrixAt(
        i,
        m.compose(
          new THREE.Vector3(...d.position),
          new THREE.Quaternion(),
          one.clone().multiplyScalar(d.radius * NODE.devicePick),
        ),
      ),
    );
    devicePicks.userData['picks'] = devices.map(
      (d) => ({ kind: 'device', id: d.id }) satisfies PickResult,
    );
    this.deviceMesh.name = 'network-devices';
    devicePicks.name = 'network-device-picks';
    for (const mesh of [hubPicks, devicePicks]) {
      mesh.computeBoundingSphere();
      this.proxies.push(mesh);
    }

    this.geometries = {
      threat: r.track(segmentedRing(NODE.threatRing.inner, NODE.threatRing.outer, 8, 0.82)),
      suspected: r.track(segmentedRing(NODE.threatRing.inner, NODE.threatRing.outer, 20, 0.5)),
      incident: r.track(
        new THREE.RingGeometry(NODE.threatRing.inner, NODE.threatRing.inner + 0.03, 64),
      ),
      detection: r.track(
        mergeGeometries([
          new THREE.RingGeometry(NODE.detection.inner, NODE.detection.outer, 48),
          segmentedRing(NODE.detection.outer + 0.05, NODE.detection.outer + 0.07, 4, 0.5),
        ])!,
      ),
    };
    const ringMaterial = (color: THREE.Color) =>
      r.trackMaterial(
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
    this.selection = new THREE.Mesh(
      r.track(
        new THREE.RingGeometry(
          NODE.selectionRing.inner,
          NODE.selectionRing.outer,
          96,
          1,
          0,
          NODE.selectionRing.arc,
        ),
      ),
      ringMaterial(hdr(ACCENT_COLOR, NODE.selectionRing.intensity)),
    );
    this.selection.name = 'network-selection-ring';
    this.selection.visible = false;
    this.hover = new THREE.Mesh(
      r.track(new THREE.RingGeometry(NODE.hoverRing.inner, NODE.hoverRing.outer, 64)),
      ringMaterial(hdr(ACCENT_COLOR, NODE.hoverRing.intensity)),
    );
    this.hover.name = 'network-hover-ring';
    this.hover.visible = false;

    this.root.add(
      this.hubCores,
      this.identity,
      this.deviceMesh,
      hubPicks,
      devicePicks,
      this.selection,
      this.hover,
    );
    this.setStatus(hubs, devices);
  }

  /** Status rings, glow and beacons follow the scenario (positions never change). */
  setStatus(hubs: readonly NodeSpec[], devices: readonly NodeSpec[]): void {
    this.hubs = hubs;
    this.devices = devices;
    for (const child of [...this.statusRoot.children]) this.statusRoot.remove(child);
    this.statusRegistry.disposeAll();
    this.statusRings.clear();
    this.beacons = [];
    this.glow = null;
    const r = this.statusRegistry;
    const m = new THREE.Matrix4();
    const one = new THREE.Vector3(1, 1, 1);

    const solid = hubs.filter((h) => h.status !== 'unavailable');
    const dashed = hubs.filter((h) => h.status === 'unavailable');
    const ringMesh = (
      name: string,
      list: readonly NodeSpec[],
      geometry: THREE.BufferGeometry,
    ): void => {
      if (!list.length) return;
      const mesh = new THREE.InstancedMesh(
        r.track(geometry),
        r.trackMaterial(
          new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        ),
        list.length,
      );
      list.forEach((h, i) => {
        mesh.setMatrixAt(i, m.compose(new THREE.Vector3(...h.position), facing(h.normal), one));
        mesh.setColorAt(i, new THREE.Color());
        this.statusRings.set(h.id, { mesh, index: i });
      });
      mesh.name = name;
      this.statusRoot.add(mesh);
    };
    ringMesh(
      'network-status-rings',
      solid,
      new THREE.RingGeometry(NODE.hubRing.inner, NODE.hubRing.outer, 64),
    );
    ringMesh(
      'network-status-rings-unavailable',
      dashed,
      segmentedRing(NODE.hubRing.inner, NODE.hubRing.outer, 16, 0.55),
    );

    const critical = hubs.filter((h) => h.status === 'critical');
    if (critical.length) {
      const b = NODE.beacon;
      const geometry = r.track(
        new THREE.CylinderGeometry(b.radius, b.radius * 0.5, b.length, 24, 1, true).translate(
          0,
          b.length / 2,
          0,
        ),
      );
      for (const h of critical) {
        const beacon = new THREE.Mesh(
          geometry,
          r.trackMaterial(
            new THREE.MeshBasicMaterial({
              color: hdr(STATUS_COLOR.critical, b.intensity),
              map: this.beaconTexture,
              transparent: true,
              depthWrite: false,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
            }),
          ),
        );
        beacon.position.set(...h.position);
        beacon.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          new THREE.Vector3(...h.normal),
        );
        beacon.name = `network-beacon:${h.id}`;
        beacon.userData['id'] = h.id;
        this.statusRoot.add(beacon);
        this.beacons.push(beacon);
      }
    }

    const glowing = [...hubs, ...devices].filter((n) => n.status !== 'healthy');
    if (glowing.length) {
      const positions = new Float32Array(glowing.length * 3);
      const sizes = new Float32Array(glowing.length);
      const colors = new Float32Array(glowing.length * 3);
      const c = new THREE.Color();
      glowing.forEach((n, i) => {
        positions.set(n.position, i * 3);
        const hub = this.hubIndex.has(n.id);
        sizes[i] = (hub ? NODE.hubCore : n.radius) * 7;
        c.set(STATUS_COLOR[n.status]).multiplyScalar(n.status === 'unavailable' ? 0.35 : 0.9);
        colors.set([c.r, c.g, c.b], i * 3);
      });
      const geometry = r.track(new THREE.BufferGeometry());
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
      geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
      this.glow = r.trackMaterial(
        new THREE.ShaderMaterial({
          vertexShader: GLOW_VERTEX,
          fragmentShader: GLOW_FRAGMENT,
          uniforms: {
            uViewportHeight: { value: 1 },
            uTime: { value: 0 },
            uPulse: { value: 1 },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      const points = new THREE.Points(geometry, this.glow);
      const viewport = new THREE.Vector4();
      const material = this.glow;
      points.onBeforeRender = (renderer) => {
        renderer.getCurrentViewport(viewport);
        material.uniforms['uViewportHeight']!.value = viewport.w;
      };
      points.name = 'network-status-glow';
      points.frustumCulled = false;
      points.userData['ids'] = glowing.map((n) => n.id);
      this.statusRoot.add(points);
    }
    this.applyEmphasis();
  }

  setEmphasis(emphasis: NodeEmphasis): void {
    this.emphasis = emphasis;
    this.applyEmphasis();
  }

  /** Breathing beacons and active marks, rotating selection sweep, detection pings. */
  frame(time: number, reducedMotion: boolean): boolean {
    const pulse = reducedMotion ? 1 : 0.7 + 0.3 * Math.sin((time * Math.PI * 2) / PULSE_PERIOD_S);
    for (const beacon of this.beacons) beacon.material.opacity = 0.5 + 0.5 * pulse;
    for (const p of this.pulsing) p.material.color.copy(p.base).multiplyScalar(pulse);
    if (this.glow) {
      this.glow.uniforms['uTime']!.value = time;
      this.glow.uniforms['uPulse']!.value = reducedMotion ? 0 : 1;
    }
    for (const d of this.detections) {
      const k = reducedMotion ? 0 : (time / NODE.detection.periodS) % 1;
      d.scale.setScalar((d.userData['scale'] as number) * (1 + k * 0.35));
      d.material.opacity = reducedMotion ? 1 : 1 - k * 0.6;
    }
    const sel = this.selection;
    if (sel?.visible && !reducedMotion)
      sel.quaternion
        .copy(sel.userData['facing'] as THREE.Quaternion)
        .multiply(SPIN.setFromAxisAngle(Z, -time * NODE.selectionRing.speed));
    return (
      !reducedMotion &&
      (this.beacons.length > 0 ||
        this.pulsing.length > 0 ||
        this.detections.length > 0 ||
        !!this.glow ||
        !!this.selection?.visible)
    );
  }

  dispose(): void {
    this.clear();
    this.root.removeFromParent();
  }

  private applyEmphasis(): void {
    const { selectedId, hoveredId, level } = this.emphasis;
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    const lv = (id: string) => level.get(id) ?? 1;

    if (this.hubCores) {
      this.hubs.forEach((h, i) => {
        const scale = h.id === selectedId ? NODE.selectedScale : 1;
        m.compose(
          new THREE.Vector3(...h.position),
          new THREE.Quaternion(),
          new THREE.Vector3(scale, scale, scale),
        );
        this.hubCores!.setMatrixAt(i, m);
        this.hubCores!.setColorAt(
          i,
          c.set(NODE.hubCoreColor).multiplyScalar(NODE.hubCoreIntensity * lv(h.id)),
        );
        this.identity!.setColorAt(i, c.set(ACCENT_COLOR).multiplyScalar(lv(h.id)));
      });
      this.hubCores.instanceMatrix.needsUpdate = true;
      this.hubCores.instanceColor!.needsUpdate = true;
      this.identity!.instanceColor!.needsUpdate = true;
    }
    for (const h of this.hubs) {
      const ring = this.statusRings.get(h.id);
      if (!ring) continue;
      ring.mesh.setColorAt(
        ring.index,
        c.set(STATUS_COLOR[h.status]).multiplyScalar(STATUS_RING_INTENSITY[h.status] * lv(h.id)),
      );
      ring.mesh.instanceColor!.needsUpdate = true;
    }
    if (this.deviceMesh) {
      this.devices.forEach((d, i) => {
        const s = d.radius * (d.id === selectedId ? NODE.selectedScale : 1);
        this.deviceMesh!.setMatrixAt(
          i,
          m.compose(
            new THREE.Vector3(...d.position),
            new THREE.Quaternion(),
            new THREE.Vector3(s, s, s),
          ),
        );
        const base = d.status === 'healthy' ? NODE.healthy : STATUS_COLOR[d.status];
        this.deviceMesh!.setColorAt(
          i,
          c.set(base).multiplyScalar(DEVICE_INTENSITY[d.status] * lv(d.id)),
        );
      });
      this.deviceMesh.instanceMatrix.needsUpdate = true;
      if (this.deviceMesh.instanceColor) this.deviceMesh.instanceColor.needsUpdate = true;
    }
    for (const beacon of this.beacons) beacon.visible = lv(beacon.userData['id'] as string) > 0.5;

    this.placeRing(this.selection, selectedId);
    this.placeRing(this.hover, hoveredId && hoveredId !== selectedId ? hoveredId : null);
    this.buildMarks();
  }

  private placeRing(ring: THREE.Mesh | null, id: string | null): void {
    if (!ring) return;
    const p = id ? this.positionOf(id) : null;
    ring.visible = !!p;
    if (!p || !id) return;
    ring.position.set(...p);
    const q = facing(this.normalOf(id)!);
    ring.quaternion.copy(q);
    ring.userData['facing'] = q;
    const d = this.deviceIndex.get(id);
    ring.scale.setScalar(d !== undefined ? Math.max(0.45, this.devices[d]!.radius * 5) : 1);
  }

  private buildMarks(): void {
    for (const child of [...this.markRoot.children]) this.markRoot.remove(child);
    this.markRegistry.disposeAll();
    this.pulsing = [];
    this.detections = [];
    const g = this.geometries;
    if (!g) return;
    for (const mark of this.emphasis.marks) {
      const p = this.positionOf(mark.id);
      if (!p) continue;
      const geometry =
        mark.kind === 'detection'
          ? g.detection
          : mark.kind === 'incident'
            ? g.incident
            : mark.dashed
              ? g.suspected
              : g.threat;
      const intensity = mark.kind === 'detection' ? NODE.detection.intensity : 1.8;
      const base = hdr(mark.color, intensity);
      const material = this.markRegistry.trackMaterial(
        new THREE.MeshBasicMaterial({
          color: base.clone(),
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...p);
      mesh.quaternion.copy(facing(this.normalOf(mark.id)!));
      const d = this.deviceIndex.get(mark.id);
      const scale =
        d === undefined
          ? 1
          : Math.max(mark.kind === 'detection' ? 0.5 : 0.42, this.devices[d]!.radius * 4.4);
      mesh.scale.setScalar(scale);
      mesh.userData['scale'] = scale;
      mesh.name = `network-mark:${mark.kind}:${mark.id}`;
      mesh.renderOrder = 4;
      this.markRoot.add(mesh);
      if (!mark.pulse) continue;
      if (mark.kind === 'detection')
        this.detections.push(mesh as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>);
      else this.pulsing.push({ mesh, material, base });
    }
  }

  private clear(): void {
    for (const child of [...this.root.children])
      if (child !== this.statusRoot && child !== this.markRoot) this.root.remove(child);
    for (const child of [...this.statusRoot.children]) this.statusRoot.remove(child);
    for (const child of [...this.markRoot.children]) this.markRoot.remove(child);
    this.registry.disposeAll();
    this.statusRegistry.disposeAll();
    this.markRegistry.disposeAll();
    this.statusRings.clear();
    this.beacons = [];
    this.pulsing = [];
    this.detections = [];
    this.proxies.length = 0;
    this.hubCores = this.identity = this.deviceMesh = null;
    this.selection = this.hover = null;
    this.glow = null;
    this.geometries = null;
  }
}
