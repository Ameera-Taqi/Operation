import * as THREE from 'three';

import { CAMERA_PRESETS, DEFAULT_CAMERA_PRESET } from '../config/camera-presets';
import { LAYOUT, PLINTH } from '../config/scene-style';
import type { ContentBounds } from '../framing';
import { bestSpread, type AreaFootprint, type Spread } from '../layout';
import type { PickResult, SceneController } from '../scene-controller';
import type { SceneArea, SceneChange, SceneInput } from '../scene-input';
import type { ControllerContext } from './controller-context';
import { DisposalRegistry } from './disposal';

const statusPriority: Record<string, number> = {
  critical: 3,
  unavailable: 3,
  warning: 2,
  healthy: 0,
};

/** One placed area: world position after spread, plinth radius, model group. */
export interface PlacedArea {
  readonly area: SceneArea;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  /** Plinth top the model stands on. */
  readonly base: number;
  readonly top: number;
  readonly group: THREE.Group;
  readonly fromGlb: boolean;
}

/**
 * Base layer of the Infrastructure view (M6.1, extended in M6.2): places the eleven library
 * models at their domain positions × the adaptive spread, on top of their plinths, with picking
 * proxies and localized labels below each plinth. `InfrastructureSceneController` adds plinths,
 * links, particles, status indicators and emphasis through the protected hooks.
 */
export class InfrastructureFoundationController implements SceneController {
  readonly mode = 'infrastructure' as const;
  protected readonly root = new THREE.Group();
  protected readonly placed = new Map<string, PlacedArea>();
  protected input: SceneInput | null = null;
  protected spread: Spread = { x: 1, z: 1 };
  private readonly registry = new DisposalRegistry();
  private readonly proxies: THREE.Mesh[] = [];

  constructor(protected readonly ctx: ControllerContext) {
    this.root.name = 'infrastructure';
  }

  async mount(input: SceneInput): Promise<void> {
    await this.ctx.assets.load();
    this.build(input);
    this.ctx.scene.add(this.root);
    this.applyLayers(input);
  }

  update(input: SceneInput, change: SceneChange): void {
    this.input = input;
    if (change.structure) {
      this.clear();
      this.build(input);
    } else {
      if (change.status) {
        for (const area of input.areas) {
          const p = this.placed.get(area.id);
          if (p) this.placed.set(area.id, { ...p, area });
        }
        this.refreshLabels(input);
        this.onStatus(input);
      }
      if (change.emphasis || change.status) this.onEmphasis(input);
    }
    if (change.layers) this.applyLayers(input);
  }

  /** Re-applies label text after a language change. */
  relabel(): void {
    if (this.input) this.refreshLabels(this.input);
  }

  /** Re-spreads the layout when the usable aspect changed noticeably (resize). */
  relayout(): boolean {
    if (!this.input) return false;
    const next = bestSpread(this.footprints(this.input), this.preset, this.ctx.usableAspect());
    if (Math.abs(next.x - this.spread.x) < 0.04 && Math.abs(next.z - this.spread.z) < 0.04)
      return false;
    this.clear();
    this.build(this.input);
    return true;
  }

  frame(_dt: number, _elapsed: number): boolean {
    return false;
  }

  pick(_ndcX: number, _ndcY: number): PickResult | null {
    return null;
  }

  unmount(): void {
    this.clear();
    this.root.removeFromParent();
    this.ctx.setAccent(null);
  }

  // —— Hooks for the cinematic layers ——

  /** Plinth radius of an area from its model footprint (DS-14). */
  protected radiusOf(area: SceneArea): number {
    const anchors = this.ctx.assets.anchorsOf(area.libraryId);
    const r = Math.max(
      PLINTH.minRadius,
      PLINTH.radiusFactor * Math.hypot(anchors.halfX, anchors.halfZ),
    );
    return area.type === 'datacenter' ? r * PLINTH.datacenterScale : r;
  }

  /** Height of the plinth top an area's model stands on. */
  protected baseOf(_area: SceneArea): number {
    return 0;
  }

  protected afterBuild(_input: SceneInput): void {}
  protected onStatus(_input: SceneInput): void {}
  protected onEmphasis(_input: SceneInput): void {}
  protected beforeClear(): void {}

  // —— Internals ——

  private get preset() {
    return CAMERA_PRESETS[DEFAULT_CAMERA_PRESET];
  }

  private footprints(input: SceneInput): AreaFootprint[] {
    return input.areas.map((area) => ({
      x: area.x,
      z: area.z,
      radius: this.radiusOf(area),
      top: this.baseOf(area) + this.ctx.assets.anchorsOf(area.libraryId).top,
    }));
  }

  private build(input: SceneInput): void {
    this.input = input;
    this.spread = bestSpread(this.footprints(input), this.preset, this.ctx.usableAspect());
    const proxyMaterial = this.registry.trackMaterial(
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    const proxyGeometry = this.registry.track(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
    const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, height: 0 };
    const labels = [];

    for (const area of input.areas) {
      const { object, anchors, fromGlb } = this.ctx.assets.instantiate(area.libraryId);
      const x = area.x * this.spread.x;
      const z = area.z * this.spread.z;
      const radius = this.radiusOf(area);
      const base = this.baseOf(area);
      const top = base + anchors.top;
      const group = new THREE.Group();
      group.name = `area:${area.id}`;
      group.userData['areaId'] = area.id;
      group.userData['fromGlb'] = fromGlb;
      group.position.set(x, base, z);
      group.add(object);

      const proxy = new THREE.Mesh(proxyGeometry, proxyMaterial);
      proxy.scale.set(radius * 2, top - base + 0.2, radius * 2);
      proxy.position.y = -base;
      proxy.userData['pick'] = { kind: 'area', id: area.id } satisfies PickResult;
      group.add(proxy);
      this.proxies.push(proxy);

      group.traverse((o) => (o.matrixAutoUpdate = false));
      group.traverse((o) => o.updateMatrix());
      this.root.add(group);
      this.placed.set(area.id, { area, x, z, radius, base, top, group, fromGlb });

      bounds.minX = Math.min(bounds.minX, x - radius);
      bounds.maxX = Math.max(bounds.maxX, x + radius);
      bounds.minZ = Math.min(bounds.minZ, z - radius);
      bounds.maxZ = Math.max(bounds.maxZ, z + radius + LAYOUT.labelDepth);
      bounds.height = Math.max(bounds.height, top + LAYOUT.labelClearance);

      labels.push({
        id: area.id,
        text: this.ctx.translate(area.labelKey),
        status: area.status,
        anchor: new THREE.Vector3(x, 0, z + radius + 0.12),
        priority: statusPriority[area.status] ?? 0,
      });
    }

    this.ctx.labels.setLabels(labels);
    this.ctx.labels.setObstacles(() =>
      [...this.placed.values()].map((p) => ({
        id: p.area.id,
        box: new THREE.Box3().setFromObject(p.group.children[0]!),
      })),
    );
    this.refreshLabels(input);
    this.ctx.setProxies(this.proxies);
    this.ctx.setGridSpots([...this.placed.values()]);
    const dc = [...this.placed.values()].find((p) => p.area.type === 'datacenter');
    this.ctx.setAccent(dc ? { x: dc.x, z: dc.z } : null);
    this.afterBuild(input);
    this.root.updateMatrixWorld(true);
    if (input.areas.length) this.ctx.setContentBounds(bounds as ContentBounds);
    this.ctx.invalidateShadows();
  }

  private refreshLabels(input: SceneInput): void {
    for (const area of input.areas) {
      this.ctx.labels.updateLabel(area.id, this.ctx.translate(area.labelKey), area.status);
      this.ctx.labels.setIncident(area.id, area.incidents.count, area.incidents.severity);
    }
  }

  private applyLayers(input: SceneInput): void {
    this.ctx.setGrid(input.layers.grid);
    this.ctx.labels.setVisible(input.layers.labels);
  }

  private clear(): void {
    this.beforeClear();
    this.ctx.setProxies([]);
    this.ctx.labels.clear();
    for (const child of [...this.root.children]) this.root.remove(child);
    this.proxies.length = 0;
    this.placed.clear();
    this.registry.disposeAll();
  }
}
