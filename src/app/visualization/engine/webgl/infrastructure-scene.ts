import * as THREE from 'three';

import { EMPHASIS, LAYOUT, PLINTH } from '../config/scene-style';
import type { ContentBounds, Vec3 } from '../framing';
import { linkCurve, particlePlan, rimPoint } from '../layout';
import type { SceneArea, SceneInput, SceneLink } from '../scene-input';
import type { ControllerContext } from './controller-context';
import { DisposalRegistry } from './disposal';
import { InfrastructureFoundationController } from './infrastructure-foundation';
import { LinkLayer, PATH_COLOR, type LinkDrawSpec } from './links';
import { ParticleLayer } from './particles';
import { PlinthLayer, type PlinthSpec } from './plinths';
import { beaconTexture, plinthFaceTexture, radialTexture } from './scene-textures';

/** Height of link end points on the plinth rim. */
const LINK_Y = PLINTH.height * 0.7;

/**
 * Cinematic Infrastructure scene (M6.2, Design 02; THREEJS §9–§15): runtime plinths with status
 * rings and critical beacons, batched connection paths, GPU traffic particles, hover/selection
 * emphasis, incident focus (dimming, reported path, camera framing). Every visual is derived from
 * `SceneInput`; only defined connections are drawn.
 */
export class InfrastructureSceneController extends InfrastructureFoundationController {
  private readonly textureRegistry = new DisposalRegistry();
  private readonly dimRegistry = new DisposalRegistry();
  private readonly dimMaterials = new Map<THREE.Material, THREE.Material>();
  private readonly plinths: PlinthLayer;
  private readonly links = new LinkLayer();
  private readonly particles = new ParticleLayer();
  private curves = new Map<string, Vec3[]>();
  private time = 0;
  private focusKey = '';
  private selectedAreaId: string | null = null;
  private reducedMotion = false;

  constructor(ctx: ControllerContext) {
    super(ctx);
    const r = this.textureRegistry;
    this.plinths = new PlinthLayer({
      face: plinthFaceTexture(r),
      glow: radialTexture(r, [
        [0, 0.55],
        [0.45, 0.22],
        [1, 0],
      ]),
      shadow: radialTexture(r, [
        [0, 1],
        [0.55, 0.6],
        [1, 0],
      ]),
      beacon: beaconTexture(r),
    });
  }

  get particleCount(): number {
    return this.particles.count;
  }

  override frame(dt: number, _elapsed: number): boolean {
    this.reducedMotion = this.ctx.reducedMotion();
    if (!this.reducedMotion) this.time += dt;
    const a = this.plinths.frame(this.time, this.reducedMotion);
    const b = this.links.frame(dt, this.reducedMotion);
    const c = this.particles.frame(this.time, this.reducedMotion);
    return a || b || c;
  }

  override unmount(): void {
    super.unmount();
    this.plinths.dispose();
    this.links.dispose();
    this.particles.dispose();
    this.dimRegistry.disposeAll();
    this.dimMaterials.clear();
    this.textureRegistry.disposeAll();
  }

  protected override baseOf(area: SceneArea): number {
    return PLINTH.height + (area.type === 'datacenter' ? PLINTH.upperTier.height : 0);
  }

  protected override afterBuild(input: SceneInput): void {
    this.plinths.build(this.plinthSpecs());
    this.root.add(this.plinths.root, this.links.root, this.particles.root);
    // Forces links, particles and camera focus to be built by the first emphasis pass.
    this.focusKey = '\u0000';
    this.selectedAreaId = null;
    this.buildCurves(input.links);
    this.onEmphasis(input);
  }

  protected override onStatus(input: SceneInput): void {
    this.plinths.setStatus(this.plinthSpecs());
    this.buildLinks(input);
  }

  protected override onEmphasis(input: SceneInput): void {
    const { focus, selectedAreaId, hoveredAreaId } = input.emphasis;
    const dimmed = focus
      ? new Set(input.areas.filter((a) => !focus.areaIds.has(a.id)).map((a) => a.id))
      : null;

    this.plinths.setEmphasis({ selectedId: selectedAreaId, hoveredId: hoveredAreaId, dimmed });
    let rescaled = false;
    for (const p of this.placed.values()) {
      this.ctx.labels.setState(p.area.id, {
        selected: p.area.id === selectedAreaId,
        hovered: p.area.id === hoveredAreaId,
        dimmed: !!dimmed?.has(p.area.id),
      });
      if (this.applyModelEmphasis(p.group, p.area.id === selectedAreaId, !!dimmed?.has(p.area.id)))
        rescaled = true;
    }

    const key = focus
      ? `${[...focus.areaIds].sort()}|${[...focus.connIds].sort()}|${focus.pathKind ?? ''}`
      : '';
    if (key !== this.focusKey) {
      this.focusKey = key;
      this.buildLinks(input);
      this.ctx.focusCamera(focus && focus.areaIds.size ? this.boundsOf(focus.areaIds) : null);
    }

    if (selectedAreaId !== this.selectedAreaId) {
      this.selectedAreaId = selectedAreaId;
      const p = selectedAreaId ? this.placed.get(selectedAreaId) : undefined;
      this.ctx.ensureVisible(p && !focus ? [p.x, p.top * 0.5, p.z] : null);
    }
    if (rescaled) this.ctx.invalidateShadows();
  }

  protected override beforeClear(): void {
    this.plinths.root.removeFromParent();
    this.links.root.removeFromParent();
    this.particles.root.removeFromParent();
  }

  // —— Internals ——

  private plinthSpecs(): PlinthSpec[] {
    return [...this.placed.values()].map((p) => ({
      id: p.area.id,
      x: p.x,
      z: p.z,
      radius: p.radius,
      status: p.area.status,
      datacenter: p.area.type === 'datacenter',
      modelTop: p.top,
    }));
  }

  private buildCurves(links: readonly SceneLink[]): void {
    this.curves.clear();
    for (const link of links) {
      const a = this.placed.get(link.from);
      const b = this.placed.get(link.to);
      if (!a || !b) continue;
      this.curves.set(
        link.id,
        linkCurve(rimPoint(a, b, a.radius, LINK_Y), rimPoint(b, a, b.radius, LINK_Y)),
      );
    }
  }

  private buildLinks(input: SceneInput): void {
    const focus = input.emphasis.focus;
    const drawn = input.links.filter((l) => this.curves.has(l.id));
    const dimmed = (l: SceneLink) => !!focus && !focus.connIds.has(l.id);
    const specs: LinkDrawSpec[] = drawn.map((l) => ({
      id: l.id,
      state: l.state,
      points: this.curves.get(l.id)!,
      dimmed: dimmed(l),
    }));
    const path = focus ? drawn.filter((l) => focus.connIds.has(l.id)) : [];
    this.links.build(
      specs,
      path.map((l) => this.curves.get(l.id)!),
      focus?.pathKind ? { color: PATH_COLOR[focus.pathKind], animated: true } : null,
    );
    this.particles.build(
      drawn.map((l) => this.curves.get(l.id)!),
      particlePlan(drawn, dimmed),
      this.time,
    );
  }

  /**
   * Selected model scale 1.03; models outside the incident focus use pre-built dim materials.
   * Returns true when the scale changed (the static shadow map must be re-rendered).
   */
  private applyModelEmphasis(group: THREE.Group, selected: boolean, dimmed: boolean): boolean {
    const scale = selected ? EMPHASIS.selectedScale : 1;
    const rescaled = group.scale.x !== scale;
    if (rescaled) {
      group.scale.setScalar(scale);
      group.updateMatrix();
      group.updateMatrixWorld(true);
    }
    group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData['pick']) return;
      const original = (mesh.userData['omcMaterial'] ??= mesh.material) as
        THREE.Material | THREE.Material[];
      mesh.material = dimmed
        ? Array.isArray(original)
          ? original.map((m) => this.dimOf(m))
          : this.dimOf(original)
        : original;
    });
    return rescaled;
  }

  private dimOf(material: THREE.Material): THREE.Material {
    let dim = this.dimMaterials.get(material);
    if (!dim) {
      const m = material.clone() as THREE.MeshStandardMaterial;
      m.color?.multiplyScalar(EMPHASIS.dimFactor);
      if (m.emissive) m.emissiveIntensity *= EMPHASIS.dimFactor;
      if ('envMapIntensity' in m) m.envMapIntensity *= EMPHASIS.dimFactor;
      dim = this.dimRegistry.track(m);
      this.dimMaterials.set(material, dim);
    }
    return dim;
  }

  private boundsOf(ids: ReadonlySet<string>): ContentBounds | null {
    const areas = [...ids].map((id) => this.placed.get(id)).filter((p) => !!p);
    if (!areas.length) return null;
    return {
      minX: Math.min(...areas.map((p) => p.x - p.radius)),
      maxX: Math.max(...areas.map((p) => p.x + p.radius)),
      minZ: Math.min(...areas.map((p) => p.z - p.radius)),
      maxZ: Math.max(...areas.map((p) => p.z + p.radius + LAYOUT.labelDepth)),
      height: Math.max(...areas.map((p) => p.top + LAYOUT.labelClearance)),
    };
  }
}
