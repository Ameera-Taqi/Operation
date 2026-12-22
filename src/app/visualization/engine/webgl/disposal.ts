import * as THREE from 'three';

type Disposable = { dispose(): void };

/**
 * Tracks every GPU resource a controller or service creates so `unmount` releases all of them
 * (THREEJS §16, VA-3D4). Shared GLB template resources are never registered here.
 */
export class DisposalRegistry {
  private readonly items = new Set<Disposable>();

  track<T extends Disposable>(item: T): T {
    this.items.add(item);
    return item;
  }

  /** Registers geometries, materials and their textures under `root`. */
  trackObject<T extends THREE.Object3D>(root: T): T {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) this.track(mesh.geometry);
      const materials = mesh.material
        ? Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material]
        : [];
      for (const m of materials) this.trackMaterial(m);
    });
    return root;
  }

  trackMaterial<T extends THREE.Material>(material: T): T {
    this.track(material);
    for (const value of Object.values(material))
      if (value instanceof THREE.Texture) this.track(value);
    const uniforms = (material as unknown as Partial<THREE.ShaderMaterial>).uniforms;
    if (uniforms)
      for (const u of Object.values(uniforms))
        if (u.value instanceof THREE.Texture) this.track(u.value);
    return material;
  }

  get size(): number {
    return this.items.size;
  }

  disposeAll(): void {
    for (const item of this.items) item.dispose();
    this.items.clear();
  }
}
