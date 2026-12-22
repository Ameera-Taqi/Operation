import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import {
  LIBRARY_IDS,
  emissiveFor,
  envIntensityFor,
  libraryUrl,
  modelScale,
  type LibraryId,
} from '../config/asset-library';

/** Platform rim and model top from the exported `ANCHOR_*` empties (template space, scaled). */
export interface ModelAnchors {
  readonly halfX: number;
  readonly halfZ: number;
  readonly platformY: number;
  readonly top: number;
}

export interface ModelTemplate {
  readonly id: LibraryId;
  readonly root: THREE.Object3D;
  readonly anchors: ModelAnchors;
  readonly meshes: number;
  readonly triangles: number;
}

const RETRY_DELAY_MS = 400;
const FALLBACK_ANCHORS: ModelAnchors = { halfX: 0.8, halfZ: 0.8, platformY: 0, top: 0.9 };

export type LibraryStatus = 'idle' | 'loading' | 'ready' | 'partial' | 'failed';

/**
 * Loads each library GLB once, calibrates materials at runtime (files unchanged, THREEJS §5) and
 * hands out clones that share geometry and materials. Templates live until the stage is
 * destroyed; a failed file falls back to a neutral procedural block so a location is never empty.
 */
export class AssetLibraryService {
  private readonly loader = new GLTFLoader();
  private readonly templates = new Map<LibraryId, ModelTemplate>();
  private readonly errors = new Map<LibraryId, string>();
  private loading: Promise<void> | null = null;
  private fallbackGeometry: THREE.BoxGeometry | null = null;
  private fallbackMaterial: THREE.MeshStandardMaterial | null = null;
  status: LibraryStatus = 'idle';

  constructor(private readonly baseHref: string) {}

  get loaded(): number {
    return this.templates.size;
  }

  get failed(): ReadonlyMap<LibraryId, string> {
    return this.errors;
  }

  load(): Promise<void> {
    this.loading ??= this.loadAll();
    return this.loading;
  }

  template(id: LibraryId): ModelTemplate | undefined {
    return this.templates.get(id);
  }

  /** Anchors of a loaded model, or of the procedural fallback. */
  anchorsOf(id: LibraryId | null): ModelAnchors {
    return (id && this.templates.get(id)?.anchors) || FALLBACK_ANCHORS;
  }

  /** A clone sharing GPU resources with the template, or the procedural fallback. */
  instantiate(id: LibraryId | null): {
    object: THREE.Object3D;
    anchors: ModelAnchors;
    fromGlb: boolean;
  } {
    const template = id ? this.templates.get(id) : undefined;
    if (template) {
      const object = template.root.clone(true);
      object.name = `model:${id}`;
      return { object, anchors: template.anchors, fromGlb: true };
    }
    this.fallbackGeometry ??= new THREE.BoxGeometry(1.4, 0.9, 1.4).translate(0, 0.45, 0);
    this.fallbackMaterial ??= new THREE.MeshStandardMaterial({
      color: 0x1b2d44,
      metalness: 0.5,
      roughness: 0.5,
    });
    const object = new THREE.Mesh(this.fallbackGeometry, this.fallbackMaterial);
    object.castShadow = object.receiveShadow = true;
    object.name = `fallback:${id ?? 'none'}`;
    return { object, anchors: FALLBACK_ANCHORS, fromGlb: false };
  }

  dispose(): void {
    for (const t of this.templates.values()) {
      t.root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
          m.dispose();
        }
      });
    }
    this.templates.clear();
    this.fallbackGeometry?.dispose();
    this.fallbackMaterial?.dispose();
  }

  private async loadAll(): Promise<void> {
    this.status = 'loading';
    await Promise.all(
      LIBRARY_IDS.map(async (id) => {
        const url = new URL(libraryUrl(id), this.baseHref).href;
        try {
          // One retry absorbs a transient network failure before falling back.
          const gltf = await this.loader
            .loadAsync(url)
            .catch(() =>
              new Promise((r) => setTimeout(r, RETRY_DELAY_MS)).then(() =>
                this.loader.loadAsync(url),
              ),
            );
          this.templates.set(id, prepareTemplate(id, gltf.scene));
        } catch (error) {
          console.error(`[scene] ${id}_v01.glb unavailable, using the procedural fallback:`, error);
          this.errors.set(id, String((error as Error)?.message ?? error));
        }
      }),
    );
    this.status = !this.errors.size ? 'ready' : this.templates.size ? 'partial' : 'failed';
  }
}

function prepareTemplate(id: LibraryId, root: THREE.Object3D): ModelTemplate {
  root.scale.setScalar(modelScale(id));
  root.updateMatrixWorld(true);
  let meshes = 0;
  let triangles = 0;
  const anchors: Record<string, THREE.Vector3> = {};
  root.traverse((o) => {
    if (o.name.startsWith('ANCHOR_'))
      anchors[o.name.slice(7)] = o.getWorldPosition(new THREE.Vector3());
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshes++;
    const g = mesh.geometry;
    triangles += (g.index ? g.index.count : g.attributes['position']!.count) / 3;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) calibrate(m);
  });
  if (!meshes) throw new Error(`${id}_v01.glb contains no meshes`);

  const box = new THREE.Box3().setFromObject(root);
  const a = anchors;
  const fromAnchors = a['right'] && a['front'] && a['center'] && a['top'];
  return {
    id,
    root,
    meshes,
    triangles: Math.round(triangles),
    anchors: fromAnchors
      ? {
          halfX: Math.abs(a['right']!.x),
          halfZ: Math.abs(a['front']!.z),
          platformY: a['center']!.y,
          top: a['top']!.y,
        }
      : {
          halfX: (box.max.x - box.min.x) / 2,
          halfZ: (box.max.z - box.min.z) / 2,
          platformY: 0,
          top: box.max.y,
        },
  };
}

function calibrate(material: THREE.Material): void {
  const m = material as THREE.MeshStandardMaterial;
  if (m.emissive && m.emissive.getHex() !== 0)
    m.emissiveIntensity = emissiveFor(m.name, m.emissiveIntensity);
  if ('envMapIntensity' in m)
    m.envMapIntensity = envIntensityFor(m.name, m.metalness ?? 0, m.transparent);
  if (m.transparent) m.depthWrite = false;
  m.needsUpdate = true;
}
