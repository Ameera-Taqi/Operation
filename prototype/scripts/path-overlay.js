/**
 * Incident path overlay shared by both visualization modes.
 * Drawn only for links the incident data reports; the dashed style matches the legend.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** failed → red (traffic not flowing), observed / degraded → amber. */
export const PATH_COLOR = { failed: 0xff414d, degraded: 0xffad32, observed: 0xffad32 };

export class PathOverlay {
  constructor(parent, { radius = 0.03, dashes = 9 } = {}) {
    this.group = new THREE.Group();
    this.group.renderOrder = 5;
    parent.add(this.group);
    this.radius = radius;
    this.dashes = dashes;
    this.materials = Object.fromEntries(
      Object.entries(PATH_COLOR).map(([k, c]) => [k, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, depthWrite: false })])
    );
  }

  /** @param {{curve: THREE.Curve}[]} items @param {'failed'|'degraded'|'observed'} kind */
  set(items, kind) {
    this.clear();
    if (!items.length || !kind) return;
    const parts = [];
    for (const { curve } of items) {
      const n = this.dashes;
      for (let i = 0; i < n; i++) {
        const t0 = i / n;
        const t1 = t0 + 0.62 / n;
        const pts = [0, 0.25, 0.5, 0.75, 1].map((k) => curve.getPoint(t0 + (t1 - t0) * k));
        parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 4, this.radius, 6, false));
      }
    }
    const geo = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    const mesh = new THREE.Mesh(geo, this.materials[kind] || this.materials.observed);
    mesh.renderOrder = 5;
    this.group.add(mesh);
  }

  clear() {
    for (const c of this.group.children) c.geometry.dispose();
    this.group.clear();
  }

  dispose() {
    this.clear();
    Object.values(this.materials).forEach((m) => m.dispose());
    this.group.removeFromParent();
  }
}
