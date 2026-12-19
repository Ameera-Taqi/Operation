/**
 * Premium infrastructure asset factory.
 * Loads the Blender asset library GLBs; while loading or on failure it builds
 * multi-mesh PBR fallbacks (not single primitive placeholders).
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STATUS } from './mock-data.js';

export const STATUS_COLOR = {
  [STATUS.HEALTHY]: 0x35db65,
  [STATUS.WARNING]: 0xffad32,
  [STATUS.CRITICAL]: 0xff414d,
  [STATUS.UNAVAILABLE]: 0x6d8096,
};

export const CYAN = 0x27c5ff;
export const BLUE = 0x087fd8;
export const METAL = 0x1a2d42;
export const METAL_DARK = 0x0c1826;

const loader = new GLTFLoader();
const glbCache = new Map();

export function metalMat(opts = {}) {
  return new THREE.MeshStandardMaterial({
    color: opts.color ?? METAL,
    metalness: opts.metalness ?? 0.82,
    roughness: opts.roughness ?? 0.28,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    envMapIntensity: 1.2,
  });
}

export function emissiveMat(color = CYAN, intensity = 1.0) {
  return new THREE.MeshStandardMaterial({
    color: 0x040a12,
    emissive: color,
    emissiveIntensity: intensity,
    metalness: 0.35,
    roughness: 0.22,
  });
}

function tag(root, asset) {
  root.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
      c.userData.assetId = asset.id;
      c.userData.asset = asset;
    }
  });
  return root;
}

/** Beveled illuminated platform */
export function createPlatform(width = 1.8, depth = 1.8, accent = CYAN) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hd = depth / 2;
  const r = 0.08;
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(
    geo,
    metalMat({
      color: METAL_DARK,
      metalness: 0.9,
      roughness: 0.25,
      emissive: accent,
      emissiveIntensity: 0.22,
    })
  );
  mesh.position.y = 0.02;
  g.add(mesh);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(Math.min(width, depth) * 0.42, Math.min(width, depth) * 0.48, 48),
    new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.14;
  g.add(ring);

  return g;
}

export function statusLed(status, y = 2.4) {
  const color = STATUS_COLOR[status] || STATUS_COLOR[STATUS.HEALTHY];
  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 14, 14),
    metalMat({ color: 0x111111, emissive: color, emissiveIntensity: 1.6, metalness: 0.2, roughness: 0.25 })
  );
  led.position.set(0.62, y, 0.52);
  led.userData.isStatusLed = true;
  return led;
}

async function loadGlb(url) {
  if (glbCache.has(url)) return glbCache.get(url).clone(true);
  const gltf = await loader.loadAsync(url);
  glbCache.set(url, gltf.scene);
  return gltf.scene.clone(true);
}

/**
 * Normalize a Blender GLB into scene units:
 * - uniform scale so the largest axis fits `targetSize`
 * - center XZ on origin
 * - sit on y = 0
 * Preserves authored materials (no rematerialization).
 */
export function normalizeGlbModel(object, targetSize = 3.4) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z);
  if (maxDim > 0.0001) {
    const s = targetSize / maxDim;
    object.scale.multiplyScalar(s);
  }

  object.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(object);
  const center2 = new THREE.Vector3();
  box2.getCenter(center2);
  object.position.x += -center2.x;
  object.position.z += -center2.z;
  object.position.y += -box2.min.y;
  object.updateMatrixWorld(true);
  return object;
}

export function inspectModelStats(root, label = 'model') {
  let meshes = 0;
  let tris = 0;
  let materials = new Set();
  root.traverse((c) => {
    if (!c.isMesh) return;
    meshes += 1;
    const geo = c.geometry;
    if (geo?.index) tris += geo.index.count / 3;
    else if (geo?.attributes?.position) tris += geo.attributes.position.count / 3;
    const mats = Array.isArray(c.material) ? c.material : [c.material];
    mats.forEach((m) => m && materials.add(m.uuid));
  });
  const stats = {
    label,
    meshes,
    triangles: Math.round(tris),
    uniqueMaterials: materials.size,
  };
  console.info(`[asset] ${label}:`, stats);
  return stats;
}

/** Enable shadows / pick IDs without altering Blender materials */
function prepareImportedMeshes(root, asset) {
  root.traverse((c) => {
    if (!c.isMesh) return;
    c.castShadow = true;
    c.receiveShadow = true;
    c.userData.assetId = asset.id;
    c.userData.asset = asset;
    // Safe perf: skip frustum culling issues on tight orthographic framing
    c.frustumCulled = true;
    const mats = Array.isArray(c.material) ? c.material : [c.material];
    mats.forEach((m) => {
      if (!m) return;
      // Keep Blender PBR values; only ensure color space / env response
      if ('envMapIntensity' in m && m.envMapIntensity == null) m.envMapIntensity = 1.0;
      m.needsUpdate = true;
    });
  });
  return root;
}

function restyleGlb(root, accent = CYAN) {
  root.traverse((c) => {
    if (!c.isMesh) return;
    const src = Array.isArray(c.material) ? c.material : [c.material];
    const next = src.map((m, idx) => {
      const mat = metalMat({
        color: idx % 2 === 0 ? 0x152536 : 0x1a3048,
        metalness: 0.78,
        roughness: 0.3,
        emissive: accent,
        emissiveIntensity: 0.18,
      });
      // Preserve original emissive LEDs if present
      if (m?.emissive && (m.emissiveIntensity ?? 0) > 0.15) {
        mat.emissive.setHex(accent);
        mat.emissiveIntensity = 0.95;
        mat.color.setHex(0x0a121c);
      }
      return mat;
    });
    c.material = next.length === 1 ? next[0] : next;
  });
}

/** Dark command-center rack assembly (preferred aesthetic vs light office-kit GLBs) */
export function buildProceduralRack(asset) {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 2.7, 0.85),
    metalMat({ color: 0x101c28, roughness: 0.35 })
  );
  frame.position.y = 1.35;
  g.add(frame);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 2.5, 0.04),
    metalMat({ color: 0x0a121c, metalness: 0.55, roughness: 0.18, emissive: 0x081018, emissiveIntensity: 0.2 })
  );
  door.position.set(0, 1.35, 0.44);
  g.add(door);

  for (let i = 0; i < 12; i++) {
    const u = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.14, 0.62),
      metalMat({ color: i % 2 ? 0x152536 : 0x1a3048 })
    );
    u.position.set(0, 0.35 + i * 0.2, 0.05);
    g.add(u);
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.03, 0.02),
      emissiveMat(i % 4 === 0 ? BLUE : CYAN, 0.95)
    );
    strip.position.set(-0.05, 0.35 + i * 0.2, 0.47);
    g.add(strip);
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.04, 0.02),
      emissiveMat(STATUS_COLOR[asset.status], 1.35)
    );
    led.position.set(0.34, 0.35 + i * 0.2, 0.47);
    g.add(led);
  }

  const top = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.08, 0.85),
    emissiveMat(CYAN, 0.55)
  );
  top.position.y = 2.74;
  g.add(top);

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.07, 2.72, 0.87)),
    new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.28 })
  );
  edges.position.y = 1.35;
  g.add(edges);
  return g;
}

/**
 * Blender infrastructure asset library (prototype/blender/library), one GLB per type.
 * Every asset shares metric scale, a 0.125 m illuminated platform, +Z forward,
 * a ground-level centered origin and ANCHOR_* rim empties for connections.
 */
const LIBRARY_URL = './assets/models/library';
const LIBRARY_IDS = {
  datacenter: 'data_center',
  cloud: 'internet',
  firewall: 'firewall',
  security: 'ids_ips',
  vpn: 'vpn',
  database: 'databases',
  system: 'core_systems',
  application: 'applications',
  service: 'user_services',
  network: 'corporate_network',
  branch: 'branches',
};
const LIBRARY_SCALE = { data_center: 1.22 };
const LIBRARY_DEFAULT_SCALE = 1.04;

/**
 * Blender emission strengths are calibrated for Cycles exposure; at face value the
 * realtime bloom clips them to white. Authored colors, metalness and roughness are kept.
 */
const LIBRARY_EMISSIVE = {
  OMC_PlatformEdge: 1.1,
  OMC_PlatformEdgeSoft: 0.1,
  OMC_AccentSoft: 0.45,
  OMC_CyanEmit: 0.9,
  OMC_BlueEmit: 0.9,
  OMC_RedEmit: 0.9,
  OMC_MortarRed: 0.3,
  OMC_Screen: 0.5,
  OMC_ScreenUI: 0.9,
  OMC_ScreenUI2: 0.9,
  OMC_Window: 0.3,
  OMC_WindowLit: 0.65,
  OMC_CloudGlass: 0.2,
  OMC_CloudCore: 0.7,
};
const LIBRARY_LED_EMISSIVE = 1.1;
/** Smooth dark metal reflecting the room environment at full strength reads as white. */
const LIBRARY_ENV_INTENSITY = 0.2;

/** status: 'idle' | 'loading' | 'ready' | 'partial' | 'failed' */
const library = { status: 'idle', templates: new Map(), errors: new Map(), listeners: new Set() };

export function getLibraryState() {
  return {
    status: library.status,
    loaded: [...library.templates.keys()],
    failed: Object.fromEntries(library.errors),
    url: LIBRARY_URL,
  };
}

/** Fires once when every library GLB has loaded or failed, so the view rebuilds once. */
export function onLibrarySettled(cb) {
  library.listeners.add(cb);
  return () => library.listeners.delete(cb);
}

export function getDataCenterGlbState() {
  const t = library.templates.get('data_center');
  return {
    status: t ? 'ready' : library.errors.has('data_center') ? 'failed' : library.status,
    stats: t?.userData.stats ?? null,
    error: library.errors.get('data_center') ?? null,
    url: `${LIBRARY_URL}/data_center_v01.glb`,
  };
}

function calibrateLibraryMaterials(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.emissive && m.emissive.getHex() !== 0) {
      m.emissiveIntensity = m.name.startsWith('OMC_LED_')
        ? LIBRARY_LED_EMISSIVE
        : LIBRARY_EMISSIVE[m.name] ?? Math.min(1.0, m.emissiveIntensity * 0.32);
    }
    if ('envMapIntensity' in m) m.envMapIntensity = LIBRARY_ENV_INTENSITY;
    if (m.transparent) m.depthWrite = false;
    m.needsUpdate = true;
  });
}

/** Platform rim and asset top from the exported ANCHOR_* empties (template space). */
function readLibraryAnchors(root) {
  root.updateMatrixWorld(true);
  const a = {};
  root.traverse((o) => {
    if (o.name.startsWith('ANCHOR_')) a[o.name.slice(7)] = o.getWorldPosition(new THREE.Vector3());
  });
  if (!a.right || !a.front || !a.center || !a.top) return null;
  return { hx: Math.abs(a.right.x), hz: Math.abs(a.front.z), y: a.center.y, top: a.top.y, yaw: 0 };
}

function loadLibrary() {
  if (library.status !== 'idle') return;
  library.status = 'loading';
  const jobs = Object.values(LIBRARY_IDS).map((id) =>
    loader
      .loadAsync(`${LIBRARY_URL}/${id}_v01.glb`)
      .then((gltf) => {
        const template = gltf.scene;
        const stats = inspectModelStats(template, `${id}_v01`);
        if (!stats.meshes) throw new Error(`${id}_v01.glb contains 0 meshes`);
        template.scale.setScalar(LIBRARY_SCALE[id] ?? LIBRARY_DEFAULT_SCALE);
        calibrateLibraryMaterials(template);
        template.userData.platform = readLibraryAnchors(template);
        template.userData.stats = stats;
        library.templates.set(id, template);
      })
      .catch((err) => {
        console.error(`[asset] ${id}_v01.glb unavailable, keeping procedural model:`, err);
        library.errors.set(id, String(err?.message || err));
      })
  );
  Promise.all(jobs).then(() => {
    library.status = !library.errors.size ? 'ready' : library.templates.size ? 'partial' : 'failed';
    library.listeners.forEach((cb) => cb(getLibraryState()));
  });
}

/**
 * Library GLB when loaded; otherwise the procedural model, so a location is never
 * empty while loading or if a file fails.
 */
async function createLibraryModel(asset, buildFallback) {
  loadLibrary();
  const id = LIBRARY_IDS[asset.type];
  const template = library.templates.get(id);
  if (!template) {
    const g = buildFallback(asset);
    g.userData.fromGlb = false;
    g.userData.proceduralFallback = true;
    return g;
  }
  const g = new THREE.Group();
  const model = template.clone(true);
  prepareImportedMeshes(model, asset);
  g.add(model);
  g.userData.fromGlb = true;
  g.userData.libraryId = id;
  g.userData.modelStats = template.userData.stats;
  g.userData.platform = template.userData.platform;
  return tag(g, asset);
}

function buildProceduralDataCenter(asset) {
  const g = new THREE.Group();
  for (let i = -1; i <= 1; i++) {
    const rack = buildProceduralRack(asset);
    rack.position.x = i * 1.35;
    g.add(rack);
  }
  g.add(createPlatform(4.6, 2.0, CYAN));
  g.userData.platform = { hx: 2.3, hz: 1.0, y: 0.2, top: 2.8, yaw: 0 };
  return tag(g, asset);
}

export function createDataCenter(asset) {
  return createLibraryModel(asset, buildProceduralDataCenter);
}

export async function createServerRack(asset) {
  return tag(buildProceduralRack(asset), asset);
}

export function createCloud(asset) {
  const g = new THREE.Group();
  const mat = metalMat({ color: 0x1a3550, emissive: CYAN, emissiveIntensity: 0.28, roughness: 0.35 });
  const lobes = [
    [0, 1.45, 0, 0.78],
    [-0.7, 1.28, 0.08, 0.55],
    [0.72, 1.28, -0.06, 0.52],
    [-0.28, 1.72, 0.12, 0.4],
    [0.32, 1.7, 0, 0.38],
    [0, 1.15, 0.35, 0.42],
  ];
  for (const [x, y, z, r] of lobes) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat);
    s.position.set(x, y, z);
    g.add(s);
  }
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.05, 0.045, 12, 48),
    emissiveMat(CYAN, 0.8)
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.05;
  g.add(ring);
  return tag(g, asset);
}

export function createFirewall(asset) {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, 1.7, 0.48),
    metalMat({ color: 0x2a1814, metalness: 0.25, roughness: 0.62 })
  );
  wall.position.y = 1.0;
  g.add(wall);

  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 6; col++) {
      const ox = row % 2 ? 0.14 : 0;
      const brick = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.26, 0.14),
        metalMat({
          color: (row + col) % 2 ? 0x8a3c2c : 0x6b2e22,
          metalness: 0.12,
          roughness: 0.72,
          emissive: 0x2a100c,
          emissiveIntensity: 0.12,
        })
      );
      brick.position.set(-0.78 + col * 0.32 + ox, 0.35 + row * 0.3, 0.3);
      g.add(brick);
    }
  }
  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.14, 0.55),
    metalMat({ color: 0x152536, emissive: CYAN, emissiveIntensity: 0.35 })
  );
  cap.position.y = 1.92;
  g.add(cap);
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.2, 0.04),
    emissiveMat(0xff414d, 0.9)
  );
  badge.position.set(0, 1.35, 0.36);
  g.add(badge);
  return tag(g, asset);
}

export function createShield(asset) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.45);
  shape.lineTo(0.82, 1.05);
  shape.lineTo(0.82, 0.1);
  shape.quadraticCurveTo(0.82, -0.65, 0, -1.15);
  shape.quadraticCurveTo(-0.82, -0.65, -0.82, 0.1);
  shape.lineTo(-0.82, 1.05);
  shape.lineTo(0, 1.45);
  const mesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.32,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 3,
    }),
    metalMat({ color: 0x14324c, emissive: BLUE, emissiveIntensity: 0.4 })
  );
  mesh.position.set(0, 1.35, -0.16);
  g.add(mesh);
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.3, 28), emissiveMat(CYAN, 1.15));
  core.position.set(0, 1.45, 0.2);
  g.add(core);
  return tag(g, asset);
}

export function createVpn(asset) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.78, 0.42),
    metalMat({ color: 0x1a3048 })
  );
  body.position.y = 0.95;
  g.add(body);
  const shackle = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.08, 14, 32, Math.PI),
    metalMat({ color: 0x27c5ff, metalness: 0.95, roughness: 0.18, emissive: CYAN, emissiveIntensity: 0.45 })
  );
  shackle.position.y = 1.5;
  shackle.rotation.z = Math.PI;
  g.add(shackle);
  const key = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.08, 18),
    emissiveMat(CYAN, 1.2)
  );
  key.rotation.x = Math.PI / 2;
  key.position.set(0, 0.95, 0.24);
  g.add(key);
  return tag(g, asset);
}

export function createDatabase(asset) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 0.36, 36),
      metalMat({
        color: 0x163048,
        emissive: i % 2 ? CYAN : BLUE,
        emissiveIntensity: 0.22,
      })
    );
    cyl.position.y = 0.45 + i * 0.42;
    g.add(cyl);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.7, 0.035, 10, 40),
      emissiveMat(CYAN, 0.7)
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.45 + i * 0.42;
    g.add(rim);
  }
  return tag(g, asset);
}

export function createCoreSystems(asset) {
  const g = new THREE.Group();
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 2.1, 1.2),
    metalMat({ color: 0x142838 })
  );
  chassis.position.y = 1.15;
  g.add(chassis);
  for (let i = 0; i < 6; i++) {
    const vent = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.08, 0.05),
      emissiveMat(i % 2 ? CYAN : BLUE, 0.75)
    );
    vent.position.set(0, 0.45 + i * 0.3, 0.63);
    g.add(vent);
  }
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.38), emissiveMat(CYAN, 1.0));
  screen.position.set(0, 1.7, 0.62);
  g.add(screen);
  return tag(g, asset);
}

export function createApplications(asset) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 1.25, 1.1),
    metalMat({ color: 0x153044 })
  );
  body.position.y = 1.05;
  g.add(body);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.6), emissiveMat(CYAN, 0.85));
  screen.position.set(0, 1.15, 0.57);
  g.add(screen);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.1, 1.1), emissiveMat(BLUE, 0.55));
  bar.position.y = 1.72;
  g.add(bar);
  for (let i = 0; i < 3; i++) {
    const node = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.35, 0.28),
      metalMat({ color: 0x1a3a55, emissive: CYAN, emissiveIntensity: 0.2 })
    );
    node.position.set(-0.4 + i * 0.4, 0.35, 0.7);
    g.add(node);
  }
  return tag(g, asset);
}

export function createUserServices(asset) {
  const g = new THREE.Group();
  // Compact workstation cluster (procedural — full desk GLB is a whole room)
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.1, 0.9),
    metalMat({ color: 0x1a2e42 })
  );
  desk.position.y = 0.75;
  g.add(desk);
  const legs = [
    [-0.7, 0.35],
    [0.7, 0.35],
    [-0.7, -0.3],
    [0.7, -0.3],
  ];
  for (const [x, z] of legs) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.05, 0.7, 10),
      metalMat({ color: 0x0e1a28 })
    );
    leg.position.set(x, 0.35, z);
    g.add(leg);
  }
  const monitor = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.55, 0.07),
    metalMat({ color: 0x0a1018 })
  );
  monitor.position.set(0, 1.25, -0.1);
  g.add(monitor);
  const display = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.45), emissiveMat(CYAN, 0.95));
  display.position.set(0, 1.25, -0.05);
  g.add(display);
  const tower = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.7, 0.55),
    metalMat({ color: 0x152536, emissive: BLUE, emissiveIntensity: 0.15 })
  );
  tower.position.set(0.85, 0.45, 0.1);
  g.add(tower);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.4, 0.02), emissiveMat(CYAN, 1.1));
  strip.position.set(1.04, 0.5, 0.1);
  g.add(strip);
  return tag(g, asset);
}

export function createCorporateNetwork(asset) {
  const g = new THREE.Group();
  const switchBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.35, 1.15),
    metalMat({ color: 0x142636 })
  );
  switchBox.position.y = 0.45;
  g.add(switchBox);
  for (let i = 0; i < 8; i++) {
    const port = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.08, 0.08),
      emissiveMat(i % 2 ? CYAN : BLUE, 0.95)
    );
    port.position.set(-0.7 + i * 0.2, 0.58, 0.55);
    g.add(port);
  }
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.4, 12),
    metalMat({ color: 0x27c5ff, emissive: CYAN, emissiveIntensity: 0.35 })
  );
  mast.position.y = 1.25;
  g.add(mast);
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    metalMat({ color: 0x1a3550, emissive: CYAN, emissiveIntensity: 0.25 })
  );
  dish.position.y = 1.95;
  dish.rotation.x = Math.PI;
  g.add(dish);
  return tag(g, asset);
}

export function createBranches(asset) {
  const g = new THREE.Group();
  const specs = [
    { x: -0.55, z: 0.1, w: 0.75, d: 0.6, h: 1.35 },
    { x: 0.55, z: 0.25, w: 0.7, d: 0.55, h: 1.7 },
    { x: 0.05, z: -0.45, w: 0.65, d: 0.5, h: 1.1 },
  ];
  for (const s of specs) {
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(s.w, s.h, s.d),
      metalMat({ color: 0x173048 })
    );
    b.position.set(s.x, s.h / 2 + 0.12, s.z);
    g.add(b);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(s.w + 0.08, 0.08, s.d + 0.08),
      metalMat({ color: 0x0e1c2c, emissive: BLUE, emissiveIntensity: 0.2 })
    );
    roof.position.set(s.x, s.h + 0.14, s.z);
    g.add(roof);
    const floors = Math.max(2, Math.floor(s.h / 0.35));
    for (let f = 0; f < floors; f++) {
      for (let w = 0; w < 2; w++) {
        const win = new THREE.Mesh(
          new THREE.PlaneGeometry(0.16, 0.16),
          emissiveMat(CYAN, 0.75)
        );
        win.position.set(s.x - 0.15 + w * 0.3, 0.4 + f * 0.35, s.z + s.d / 2 + 0.01);
        g.add(win);
      }
    }
  }
  return tag(g, asset);
}

/** Procedural fallbacks, used only while the library loads or if a GLB fails. */
const PROCEDURAL = {
  datacenter: buildProceduralDataCenter,
  cloud: createCloud,
  firewall: createFirewall,
  security: createShield,
  vpn: createVpn,
  database: createDatabase,
  system: createCoreSystems,
  application: createApplications,
  service: createUserServices,
  network: createCorporateNetwork,
  branch: createBranches,
};

export async function createAssetModel(asset) {
  if (LIBRARY_IDS[asset.type]) return createLibraryModel(asset, PROCEDURAL[asset.type]);
  return createServerRack(asset);
}
