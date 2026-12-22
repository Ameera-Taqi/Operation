import * as THREE from 'three';

import type { ContentBounds } from '../framing';
import type { PickResult, SceneController } from '../scene-controller';
import type { SceneArea, SceneChange, SceneInput } from '../scene-input';
import type { ControllerContext } from './controller-context';
import { DisposalRegistry } from './disposal';

/** Label clearance above the tallest model, for framing (world units). */
const LABEL_CLEARANCE = 0.6;
/** Labels sit just in front of the platform edge (THREEJS §13: below the plinth). */
const LABEL_FRONT_GAP = 0.25;

const statusPriority: Record<string, number> = {
  critical: 3,
  unavailable: 3,
  warning: 2,
  healthy: 0,
};

/**
 * M6.1 foundation controller for the Infrastructure view: places the eleven library models at
 * their domain positions with picking proxies and localized labels, on the shared environment.
 * Plinths, status rings, links, particles, beacons, hover/focus visuals and the final Design 02
 * framing belong to M6.2 (`InfrastructureSceneController`).
 */
export class InfrastructureFoundationController implements SceneController {
  readonly mode = 'infrastructure' as const;
  private readonly root = new THREE.Group();
  private readonly registry = new DisposalRegistry();
  private readonly proxies: THREE.Mesh[] = [];
  private areas: readonly SceneArea[] = [];
  private proxyMaterial: THREE.MeshBasicMaterial | null = null;

  constructor(private readonly ctx: ControllerContext) {
    this.root.name = 'infrastructure';
  }

  async mount(input: SceneInput): Promise<void> {
    await this.ctx.assets.load();
    this.build(input);
    this.ctx.scene.add(this.root);
    this.applyLayers(input);
  }

  update(input: SceneInput, change: SceneChange): void {
    if (change.structure) {
      this.clear();
      this.build(input);
    } else if (change.status) {
      this.areas = input.areas;
      for (const area of input.areas)
        this.ctx.labels.updateLabel(area.id, this.ctx.translate(area.labelKey), area.status);
    }
    if (change.layers) this.applyLayers(input);
  }

  /** Re-applies label text after a language change. */
  relabel(): void {
    for (const area of this.areas)
      this.ctx.labels.updateLabel(area.id, this.ctx.translate(area.labelKey), area.status);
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

  private build(input: SceneInput): void {
    this.areas = input.areas;
    this.proxyMaterial = this.registry.trackMaterial(
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    const proxyGeometry = this.registry.track(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
    const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, height: 0 };
    const labels = [];

    for (const area of input.areas) {
      const { object, anchors, fromGlb } = this.ctx.assets.instantiate(area.libraryId);
      const group = new THREE.Group();
      group.name = `area:${area.id}`;
      group.userData['areaId'] = area.id;
      group.userData['fromGlb'] = fromGlb;
      group.position.set(area.x, 0, area.z);
      group.add(object);

      const proxy = new THREE.Mesh(proxyGeometry, this.proxyMaterial);
      proxy.scale.set(anchors.halfX * 2, anchors.top, anchors.halfZ * 2);
      proxy.userData['pick'] = { kind: 'area', id: area.id } satisfies PickResult;
      group.add(proxy);
      this.proxies.push(proxy);

      group.traverse((o) => (o.matrixAutoUpdate = false));
      group.updateMatrix();
      group.traverse((o) => o.updateMatrix());
      this.root.add(group);

      bounds.minX = Math.min(bounds.minX, area.x - anchors.halfX);
      bounds.maxX = Math.max(bounds.maxX, area.x + anchors.halfX);
      bounds.minZ = Math.min(bounds.minZ, area.z - anchors.halfZ);
      bounds.maxZ = Math.max(bounds.maxZ, area.z + anchors.halfZ + LABEL_FRONT_GAP);
      bounds.height = Math.max(bounds.height, anchors.top + LABEL_CLEARANCE);

      labels.push({
        id: area.id,
        text: this.ctx.translate(area.labelKey),
        status: area.status,
        anchor: new THREE.Vector3(
          area.x,
          anchors.platformY,
          area.z + anchors.halfZ + LABEL_FRONT_GAP,
        ),
        priority: statusPriority[area.status] ?? 0,
      });
    }

    this.root.updateMatrixWorld(true);
    this.ctx.labels.setLabels(labels);
    this.ctx.setProxies(this.proxies);
    const dc = input.areas.find((a) => a.type === 'datacenter');
    this.ctx.setAccent(dc ? { x: dc.x, z: dc.z } : null);
    if (input.areas.length) this.ctx.setContentBounds(bounds as ContentBounds);
    this.ctx.invalidateShadows();
  }

  private applyLayers(input: SceneInput): void {
    this.ctx.setGrid(input.layers.grid);
    this.ctx.labels.setVisible(input.layers.labels);
  }

  private clear(): void {
    this.ctx.setProxies([]);
    this.ctx.labels.clear();
    for (const child of [...this.root.children]) this.root.remove(child);
    this.proxies.length = 0;
    this.registry.disposeAll();
  }
}
