import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import type { OperationalStatus } from '../../../core/models';
import {
  ACCENT_COLOR,
  BEACON,
  EMPHASIS,
  PLINTH,
  PULSE_PERIOD_S,
  STATUS_COLOR,
  STATUS_RING_INTENSITY,
} from '../config/scene-style';
import { DisposalRegistry } from './disposal';

export interface PlinthSpec {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly status: OperationalStatus;
  readonly datacenter: boolean;
  /** Model top: the critical beacon rises from here. */
  readonly modelTop: number;
}

export interface PlinthTextures {
  readonly face: THREE.Texture;
  readonly glow: THREE.Texture;
  readonly shadow: THREE.Texture;
  readonly beacon: THREE.Texture;
}

export interface PlinthEmphasis {
  readonly selectedId: string | null;
  readonly hoveredId: string | null;
  /** Areas outside the incident focus; `null` without focus. */
  readonly dimmed: ReadonlySet<string> | null;
}

const FLAT = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
const NO_EMPHASIS: PlinthEmphasis = { selectedId: null, hoveredId: null, dimmed: null };

/** Bevelled disc profile, radius 1 (instance-scaled), height `PLINTH.height`. */
function discGeometry(): THREE.BufferGeometry {
  const h = PLINTH.height;
  const profile = [
    [0, 0],
    [1, 0],
    [1.03, h * 0.12],
    [1.03, h * 0.62],
    [1.0, h * 0.82],
    [0.97, h],
    [0, h],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(profile, 96);
}

/** Dashed ring for unavailable areas (THREEJS §9). */
function dashedRing(inner: number, outer: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const dashes = 24;
  for (let i = 0; i < dashes; i++) {
    const start = (i / dashes) * Math.PI * 2;
    parts.push(new THREE.RingGeometry(inner, outer, 4, 1, start, (Math.PI * 2) / dashes / 1.8));
  }
  const merged = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return merged.applyMatrix4(FLAT);
}

const hdr = (hex: string, intensity: number) => new THREE.Color(hex).multiplyScalar(intensity);

/**
 * Runtime plinths (DS-14, THREEJS §9, §12, §14): one instanced draw each for discs, faces, rims,
 * glow pools and contact shadows; one status ring per area; beacons only for critical areas.
 * Status-dependent parts are rebuilt on status change with their own registry so GPU memory
 * follows the current scene (VA-3D4).
 */
export class PlinthLayer {
  readonly root = new THREE.Group();
  private readonly registry = new DisposalRegistry();
  private readonly statusRegistry = new DisposalRegistry();
  private readonly statusRoot = new THREE.Group();
  private specs: readonly PlinthSpec[] = [];
  private index = new Map<string, number>();
  private faces: THREE.InstancedMesh | null = null;
  private rims: THREE.InstancedMesh | null = null;
  private glows: THREE.InstancedMesh | null = null;
  private rings = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>();
  private beacons: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private selection: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;
  private emphasis: PlinthEmphasis = NO_EMPHASIS;

  constructor(private readonly textures: PlinthTextures) {
    this.root.name = 'plinths';
    this.statusRoot.name = 'plinth-status';
    this.root.add(this.statusRoot);
  }

  /** Top of the plinth an area's model stands on. */
  topOf(spec: PlinthSpec): number {
    return PLINTH.height + (spec.datacenter ? PLINTH.upperTier.height : 0);
  }

  build(specs: readonly PlinthSpec[]): void {
    this.clear();
    this.specs = specs;
    this.index = new Map(specs.map((s, i) => [s.id, i]));
    const r = this.registry;
    const m = new THREE.Matrix4();
    const tiers = specs.flatMap((s) =>
      s.datacenter
        ? [
            { s, y: 0, radius: s.radius, height: 1 },
            {
              s,
              y: PLINTH.height,
              radius: s.radius * PLINTH.upperTier.radius,
              height: PLINTH.upperTier.height / PLINTH.height,
            },
          ]
        : [{ s, y: 0, radius: s.radius, height: 1 }],
    );

    const discMaterial = r.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: PLINTH.color,
        metalness: PLINTH.metalness,
        roughness: PLINTH.roughness,
        envMapIntensity: 1.1,
      }),
    );
    const discs = new THREE.InstancedMesh(r.track(discGeometry()), discMaterial, tiers.length);
    tiers.forEach((t, i) =>
      discs.setMatrixAt(
        i,
        m.compose(
          new THREE.Vector3(t.s.x, t.y, t.s.z),
          new THREE.Quaternion(),
          new THREE.Vector3(t.radius, t.height, t.radius),
        ),
      ),
    );
    discs.castShadow = discs.receiveShadow = true;
    discs.name = 'plinth-discs';

    // Faces and rims sit on the top tier of each plinth.
    const tops = specs.map((s) => ({
      s,
      y: this.topOf(s),
      radius: s.datacenter ? s.radius * PLINTH.upperTier.radius : s.radius,
    }));
    this.faces = new THREE.InstancedMesh(
      r.track(new THREE.CircleGeometry(0.97, 96).applyMatrix4(FLAT)),
      r.trackMaterial(
        new THREE.MeshBasicMaterial({
          map: this.textures.face,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
      tops.length,
    );
    this.rims = new THREE.InstancedMesh(
      r.track(new THREE.TorusGeometry(1.0, PLINTH.rim.tube, 8, 128).applyMatrix4(FLAT)),
      r.trackMaterial(new THREE.MeshBasicMaterial({ color: 0xffffff })),
      tiers.length,
    );
    tops.forEach((t, i) =>
      this.faces!.setMatrixAt(
        i,
        m.compose(
          new THREE.Vector3(t.s.x, t.y + 0.003, t.s.z),
          new THREE.Quaternion(),
          new THREE.Vector3(t.radius, 1, t.radius),
        ),
      ),
    );
    tiers.forEach((t, i) =>
      this.rims!.setMatrixAt(
        i,
        m.compose(
          new THREE.Vector3(t.s.x, t.y + PLINTH.height * t.height * 0.72, t.s.z),
          new THREE.Quaternion(),
          new THREE.Vector3(t.radius * 1.03, 1, t.radius * 1.03),
        ),
      ),
    );
    this.faces.name = 'plinth-faces';
    this.rims.name = 'plinth-rims';
    this.rims.userData['tierOwner'] = tiers.map((t) => t.s.id);

    const shadows = new THREE.InstancedMesh(
      r.track(new THREE.PlaneGeometry(2, 2).applyMatrix4(FLAT)),
      r.trackMaterial(
        new THREE.MeshBasicMaterial({
          color: 0x000000,
          alphaMap: this.textures.shadow,
          transparent: true,
          opacity: PLINTH.contactShadow.opacity,
          depthWrite: false,
        }),
      ),
      specs.length,
    );
    specs.forEach((s, i) =>
      shadows.setMatrixAt(
        i,
        m.compose(
          new THREE.Vector3(s.x, 0.004, s.z),
          new THREE.Quaternion(),
          new THREE.Vector3(1, 1, 1).multiplyScalar(s.radius * PLINTH.contactShadow.radius),
        ),
      ),
    );
    shadows.name = 'plinth-contact-shadows';
    shadows.renderOrder = -1;

    this.glows = new THREE.InstancedMesh(
      r.track(new THREE.PlaneGeometry(2, 2).applyMatrix4(FLAT)),
      r.trackMaterial(
        new THREE.MeshBasicMaterial({
          map: this.textures.glow,
          transparent: true,
          opacity: PLINTH.glowPool.opacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
      specs.length,
    );
    specs.forEach((s, i) =>
      this.glows!.setMatrixAt(
        i,
        m.compose(
          new THREE.Vector3(s.x, 0.006, s.z),
          new THREE.Quaternion(),
          new THREE.Vector3(1, 1, 1).multiplyScalar(s.radius * PLINTH.glowPool.radius),
        ),
      ),
    );
    this.glows.name = 'plinth-glow';

    this.selection = new THREE.Mesh(
      r.track(
        new THREE.RingGeometry(
          EMPHASIS.selectionRing.radius - EMPHASIS.selectionRing.width,
          EMPHASIS.selectionRing.radius,
          128,
          1,
          0,
          EMPHASIS.selectionRing.arc,
        ).applyMatrix4(FLAT),
      ),
      r.trackMaterial(
        new THREE.MeshBasicMaterial({
          color: hdr(ACCENT_COLOR, EMPHASIS.selectionRing.intensity),
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ),
    );
    this.selection.name = 'selection-ring';
    this.selection.visible = false;

    this.root.add(shadows, this.glows, discs, this.faces, this.rims, this.selection);
    this.setStatus(specs);
  }

  /** Rebuilds status rings, glow tints and beacons (scenario change). */
  setStatus(specs: readonly PlinthSpec[]): void {
    this.specs = specs;
    for (const child of [...this.statusRoot.children]) this.statusRoot.remove(child);
    this.statusRegistry.disposeAll();
    this.rings.clear();
    this.beacons = [];
    const r = this.statusRegistry;
    const { radius, width } = PLINTH.statusRing;
    let solid: THREE.BufferGeometry | null = null;
    let dashed: THREE.BufferGeometry | null = null;
    let beaconGeometry: THREE.BufferGeometry | null = null;

    for (const s of specs) {
      const geometry =
        s.status === 'unavailable'
          ? (dashed ??= r.track(dashedRing(radius - width, radius)))
          : (solid ??= r.track(
              new THREE.RingGeometry(radius - width, radius, 128).applyMatrix4(FLAT),
            ));
      const ring = new THREE.Mesh(
        geometry,
        r.trackMaterial(
          new THREE.MeshBasicMaterial({
            color: hdr(STATUS_COLOR[s.status], STATUS_RING_INTENSITY[s.status]),
            transparent: true,
            depthWrite: false,
          }),
        ),
      );
      ring.position.set(s.x, 0.012, s.z);
      ring.scale.setScalar(s.radius);
      ring.name = `status-ring:${s.id}`;
      ring.userData['status'] = s.status;
      this.statusRoot.add(ring);
      this.rings.set(s.id, ring);

      if (s.status === 'critical') {
        beaconGeometry ??= r.track(
          new THREE.CylinderGeometry(
            BEACON.radius,
            BEACON.radius * 0.55,
            BEACON.height,
            40,
            1,
            true,
          ).translate(0, BEACON.height / 2, 0),
        );
        const beacon = new THREE.Mesh(
          beaconGeometry,
          r.trackMaterial(
            new THREE.MeshBasicMaterial({
              color: hdr(STATUS_COLOR.critical, BEACON.intensity),
              map: this.textures.beacon,
              transparent: true,
              depthWrite: false,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
            }),
          ),
        );
        beacon.position.set(s.x, s.modelTop, s.z);
        beacon.name = `beacon:${s.id}`;
        this.statusRoot.add(beacon);
        this.beacons.push(beacon);
      }
    }
    this.applyEmphasis();
  }

  setEmphasis(emphasis: PlinthEmphasis): void {
    this.emphasis = emphasis;
    this.applyEmphasis();
  }

  /** Breathing critical rings and beacons, rotating selection sweep. Returns true if animated. */
  frame(elapsed: number, reducedMotion: boolean): boolean {
    const pulse = reducedMotion
      ? 1
      : 0.72 + 0.28 * Math.sin((elapsed * Math.PI * 2) / PULSE_PERIOD_S);
    const dimmed = this.emphasis.dimmed;
    for (const [id, ring] of this.rings) {
      if (ring.userData['status'] !== 'critical') continue;
      const dim = dimmed?.has(id) ? EMPHASIS.dimFactor : 1;
      ring.material.color
        .set(STATUS_COLOR.critical)
        .multiplyScalar(STATUS_RING_INTENSITY.critical * pulse * dim);
    }
    for (const beacon of this.beacons) beacon.material.opacity = 0.55 + 0.45 * pulse;
    if (this.selection?.visible && !reducedMotion)
      this.selection.rotation.y = -elapsed * EMPHASIS.selectionRing.speed;
    return !reducedMotion && (this.beacons.length > 0 || !!this.selection?.visible);
  }

  dispose(): void {
    this.clear();
    this.root.removeFromParent();
  }

  private applyEmphasis(): void {
    const { selectedId, hoveredId, dimmed } = this.emphasis;
    const color = new THREE.Color();
    if (this.rims) {
      const owners = this.rims.userData['tierOwner'] as string[];
      const focal = new Set(this.specs.filter((s) => s.datacenter).map((s) => s.id));
      owners.forEach((id, i) => {
        const intensity =
          id === hoveredId || id === selectedId
            ? PLINTH.rim.hover
            : focal.has(id)
              ? PLINTH.rim.datacenter
              : PLINTH.rim.intensity;
        const dim = dimmed?.has(id) ? EMPHASIS.dimFactor : 1;
        this.rims!.setColorAt(i, color.set(ACCENT_COLOR).multiplyScalar(intensity * dim));
      });
      this.rims.instanceColor!.needsUpdate = true;
    }
    for (const s of this.specs) {
      const i = this.index.get(s.id);
      if (i === undefined) continue;
      const dim = dimmed?.has(s.id) ? EMPHASIS.dimFactor : 1;
      const tint =
        s.status === 'warning' || s.status === 'critical' ? STATUS_COLOR[s.status] : ACCENT_COLOR;
      this.faces?.setColorAt(i, color.set(ACCENT_COLOR).multiplyScalar(0.6 * dim));
      this.glows?.setColorAt(i, color.set(tint).multiplyScalar(dim));
      const ring = this.rings.get(s.id);
      if (ring && s.status !== 'critical')
        ring.material.color
          .set(STATUS_COLOR[s.status])
          .multiplyScalar(STATUS_RING_INTENSITY[s.status] * dim);
    }
    if (this.faces?.instanceColor) this.faces.instanceColor.needsUpdate = true;
    if (this.glows?.instanceColor) this.glows.instanceColor.needsUpdate = true;
    for (const beacon of this.beacons) beacon.visible = !dimmed?.has(beacon.name.slice(7));

    const selected = this.specs.find((s) => s.id === selectedId);
    if (this.selection) {
      this.selection.visible = !!selected;
      if (selected) {
        this.selection.position.set(selected.x, 0.02, selected.z);
        this.selection.scale.setScalar(selected.radius);
      }
    }
  }

  private clear(): void {
    for (const child of [...this.root.children])
      if (child !== this.statusRoot) this.root.remove(child);
    for (const child of [...this.statusRoot.children]) this.statusRoot.remove(child);
    this.registry.disposeAll();
    this.statusRegistry.disposeAll();
    this.rings.clear();
    this.beacons = [];
    this.faces = this.rims = this.glows = this.selection = null;
  }
}
