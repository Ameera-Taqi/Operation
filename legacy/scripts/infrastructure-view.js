/**
 * Mode A — Premium isometric infrastructure command-center scene.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STATUS } from './mock-data.js';
import { resolveFocus } from './monitoring-state.js';
import { PathOverlay } from './path-overlay.js';
import { t, getDir } from './translations.js';
import { icon, iconNameFor } from './icons.js';
import {
  createAssetModel,
  createPlatform,
  statusLed,
  STATUS_COLOR,
  CYAN,
  getDataCenterGlbState,
  onLibrarySettled,
} from './asset-factory.js';

/** Front-facing isometric view matching the approved reference (Internet at top center). */
const CAMERA_AZIMUTH = THREE.MathUtils.degToRad(14);
const CAMERA_ELEVATION = THREE.MathUtils.degToRad(40);
const CAMERA_DISTANCE = 40;
/** Screen space kept clear for the mode switcher (top) and legend / scenario bar (bottom). */
const RESERVED_TOP_PX = 58;
const RESERVED_BOTTOM_PX = 56;
const RESERVED_SIDE_PX = 16;
const LABEL_CLEARANCE = 0.75;
/** Display scale for the library models (apparent size only; GLB files are unchanged). */
const ASSET_DISPLAY_SCALE = 1.16;
const MAX_FOCUS_ZOOM = 1.25;
/** Upper bound for viewport-adaptive layout spacing. */
const MAX_SPREAD = { x: 1.3, z: 1.4 };
/** Height of the incident focus chip below the mode switcher. */
const FOCUS_CHIP_PX = 40;

const LINK_COLOR = {
  healthy: 0x35db65,
  traffic: 0x27c5ff,
  warning: 0xffad32,
  critical: 0xff414d,
  unavailable: 0x6d8096,
};

const STATUS_GLOW = {
  [STATUS.HEALTHY]: 0x27c5ff,
  [STATUS.WARNING]: 0xffad32,
  [STATUS.CRITICAL]: 0xff414d,
  [STATUS.UNAVAILABLE]: 0x6d8096,
};

/** Deterministic pseudo-random so the backdrop is identical on every load. */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Screen-filling navy backdrop: soft central light, faint distant structures, sparse dot grid. */
function makeBackdropTexture() {
  const w = 1600;
  const h = 1000;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const bg = ctx.createRadialGradient(w / 2, h * 0.46, 40, w / 2, h * 0.5, w * 0.62);
  bg.addColorStop(0, '#0d2b46');
  bg.addColorStop(0.45, '#081c30');
  bg.addColorStop(1, '#030a14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Distant data-hall silhouettes toward the upper corners, fading toward the center
  const rand = seeded(7);
  for (const side of [-1, 1]) {
    let x = side < 0 ? 0 : w;
    while (side < 0 ? x < w * 0.36 : x > w * 0.64) {
      const bw = 26 + rand() * 46;
      const bh = 60 + rand() * 150;
      const fade = 1 - Math.abs(x - w / 2) / (w / 2);
      ctx.globalAlpha = 0.07 + (1 - fade) * 0.06;
      ctx.fillStyle = '#16405f';
      const bx = side < 0 ? x : x - bw;
      ctx.fillRect(bx, h * 0.3 - bh, bw, bh);
      ctx.globalAlpha *= 0.9;
      ctx.fillStyle = '#2a7fb5';
      for (let y = h * 0.3 - bh + 10; y < h * 0.3 - 6; y += 12) {
        if (rand() > 0.55) ctx.fillRect(bx + 5, y, bw - 10, 1.5);
      }
      x -= side * (bw + 8 + rand() * 18);
    }
  }
  ctx.globalAlpha = 1;

  // Sparse dot grid, strongest around the scene and vanishing at the edges
  const mask = (x, y) => Math.max(0, 1 - Math.hypot((x - w / 2) / (w * 0.55), (y - h * 0.55) / (h * 0.6)));
  ctx.fillStyle = '#3d8fc4';
  for (let y = 14; y < h; y += 26) {
    for (let x = 14; x < w; x += 26) {
      const a = mask(x, y) * 0.16;
      if (a < 0.01) continue;
      ctx.globalAlpha = a;
      ctx.fillRect(x, y, 1.4, 1.4);
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Fine floor grid with a radial fade, so it never shows a hard boundary. */
function makeFloorGridTexture(cells = 36) {
  const size = 1440;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = 'rgba(64, 150, 210, 0.22)';
  ctx.lineWidth = 1.2;
  const step = size / cells;
  for (let i = 0; i <= cells; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.55, 'rgba(0,0,0,0.55)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeRadialTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

/** Calls `cb` when the user actually drags or wheels the camera; a plain click does not count. */
function onUserCameraMove(el, cb) {
  let down = null;
  el.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  el.addEventListener('pointermove', (e) => {
    if (down && e.buttons && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) {
      down = null;
      cb();
    }
  });
  el.addEventListener('pointerup', () => { down = null; });
  el.addEventListener('wheel', cb, { passive: true });
}

export class InfrastructureView {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.onSelect = options.onSelect || (() => {});
    this.onHover = options.onHover || (() => {});
    this.active = false;
    this._building = false;
    /** Layout spread along x / z, adapted to the viewport aspect so empty bands are filled by spacing, not zoom. */
    this._spread = { x: 1, z: 1 };
    this._panel = { px: 0, kind: null };
    this._prePanelPose = null;

    // Swap procedural fallbacks for the Blender library GLBs once they all settle.
    onLibrarySettled(() => {
      if (this._state) {
        this._needsFit = true;
        this.update(this._state);
      }
    });

    this.scene = new THREE.Scene();
    this.scene.background = makeBackdropTexture();
    this.scene.fog = new THREE.FogExp2(0x040d18, 0.008);

    this.camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 200);
    this._frustum = 5;
    this._viewDir = new THREE.Vector3(
      Math.sin(CAMERA_AZIMUTH) * Math.cos(CAMERA_ELEVATION),
      Math.sin(CAMERA_ELEVATION),
      Math.cos(CAMERA_AZIMUTH) * Math.cos(CAMERA_ELEVATION)
    );
    this._target = new THREE.Vector3(0, 0.6, 0);
    this.camera.position.copy(this._target).addScaledVector(this._viewDir, CAMERA_DISTANCE);
    this.camera.lookAt(this._target);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    // PBR environment reflections for Blender metallic/emissive materials
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.domElement.style.position = 'absolute';
    this.labelRenderer.domElement.style.inset = '0';
    this.labelRenderer.domElement.style.pointerEvents = 'none';
    this.labelRenderer.domElement.style.zIndex = '2';
    this.container.appendChild(this.labelRenderer.domElement);

    // Selective bloom: only emissive parts, links and pulses feed the bloom buffer;
    // ordinary metal is rendered black there so highlights on it never glow.
    this.bloomComposer = new EffectComposer(this.renderer);
    this.bloomComposer.renderToScreen = false;
    this.bloomComposer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.35, 0.55);
    this.bloomComposer.addPass(this.bloomPass);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const mixPass = new ShaderPass(
      new THREE.ShaderMaterial({
        uniforms: {
          baseTexture: { value: null },
          // Blur-only composite; the composer's own buffer also holds the unblurred
          // emissive render, which would add those surfaces twice.
          bloomTexture: { value: this.bloomPass.renderTargetsHorizontal[0].texture },
        },
        vertexShader: `varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform sampler2D baseTexture; uniform sampler2D bloomTexture; varying vec2 vUv;
          void main() { gl_FragColor = texture2D(baseTexture, vUv) + vec4(1.0) * texture2D(bloomTexture, vUv); }`,
      }),
      'baseTexture'
    );
    mixPass.needsSwap = true;
    this.composer.addPass(mixPass);
    this.composer.addPass(new OutputPass());
    this._darkMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this._stashedMaterials = new Map();
    this._hiddenForBloom = [];

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minZoom = 0.8;
    this.controls.maxZoom = 2.6;
    this.controls.maxPolarAngle = Math.PI * 0.45;
    this.controls.target.copy(this._target);
    this.controls.update();
    onUserCameraMove(this.renderer.domElement, () => {
      this._userMoved = true;
      this._camAnim = null;
    });

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.assetMeshes = new Map();
    this.connectionGroup = new THREE.Group();
    this.pulseGroup = new THREE.Group();
    this.root.add(this.connectionGroup);
    this.root.add(this.pulseGroup);
    this._pathOverlay = new PathOverlay(this.root, { radius: 0.026 });
    this._pulseGeo = new THREE.SphereGeometry(0.045, 10, 10);
    this._pulseMats = new Map();

    this.pulses = [];
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.selectedId = null;
    this.clock = new THREE.Clock();
    this._raf = null;
    this._state = null;
    this._needsFit = true;
    this._extent = null;
    this._declutterAt = 0;
    this._glowTexture = makeRadialTexture();
    this._dimCache = new Map();
    this._linkEntries = [];
    this._fitAdjust = 1;
    this._refitFrames = 0;

    this._setupLights();
    this._setupEnvironment();
    this._bindEvents();
    window.__infraView = this;
  }

  _setupLights() {
    // Balanced for Blender PBR: soft ambient fill + key with soft shadows + cyan accents
    this.scene.add(new THREE.HemisphereLight(0x8eb6d8, 0x050c16, 0.5));
    this.scene.add(new THREE.AmbientLight(0x1c3a55, 0.3));

    const key = new THREE.DirectionalLight(0xf2f7ff, 1.55);
    key.position.set(7, 16, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.00015;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 4;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 45;
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 14;
    key.shadow.camera.bottom = -14;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x27c5ff, 0.35);
    fill.position.set(-10, 9, -5);
    this.scene.add(fill);

    const rim = new THREE.PointLight(0x27c5ff, 0.9, 26, 2);
    rim.position.set(0, 6, -2);
    this.scene.add(rim);
    this.lights = { key, fill, rim };

    const back = new THREE.DirectionalLight(0x6fc8ff, 0.55);
    back.position.set(-4, 7, -12);
    this.scene.add(back);

    const accent = new THREE.SpotLight(0x087fd8, 0.9, 30, Math.PI / 5, 0.6, 1);
    this.lights.accent = accent;
    accent.position.set(0, 14, 5);
    accent.target.position.set(0, 0, 0);
    this.scene.add(accent);
    this.scene.add(accent.target);
  }

  _setupEnvironment() {
    // Soft contact shadows only — the floor itself stays invisible
    const shadowFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.ShadowMaterial({ color: 0x000208, opacity: 0.5 })
    );
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.receiveShadow = true;
    shadowFloor.userData.bloom = false;
    this.root.add(shadowFloor);

    // Fine floor grid that fades out radially (no visible boundary)
    const grid = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshBasicMaterial({
        map: makeFloorGridTexture(36),
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
      })
    );
    grid.rotation.x = -Math.PI / 2;
    grid.position.y = 0.002;
    grid.userData.bloom = false;
    this.root.add(grid);
  }

  /** Localized light pool beneath a platform; tinted by status so state reads in the scene. */
  _makeUnderGlow(hx, hz, status) {
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(hx * 2 * 1.7, hz * 2 * 1.9),
      new THREE.MeshBasicMaterial({
        map: this._glowTexture,
        color: STATUS_GLOW[status] ?? STATUS_GLOW[STATUS.HEALTHY],
        transparent: true,
        opacity: status === STATUS.HEALTHY ? 0.3 : 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.004;
    glow.userData.bloom = false;
    glow.userData.isUnderGlow = true;
    return glow;
  }

  _bindEvents() {
    this._onPointerMove = (e) => {
      if (!this.active) return;
      this._updatePointer(e);
      const hit = this._intersectAssets();
      if (hit) {
        this.container.style.cursor = 'pointer';
        this.onHover(hit.object.userData.asset, e.clientX, e.clientY);
      } else {
        this.container.style.cursor = 'grab';
        this.onHover(null);
      }
    };
    this._onClick = (e) => {
      if (!this.active) return;
      this._updatePointer(e);
      const hit = this._intersectAssets();
      if (hit) {
        const id = hit.object.userData.assetId;
        this.setSelected(id);
        this.onSelect(id);
      }
    };
    this.renderer.domElement.addEventListener('pointermove', this._onPointerMove);
    this.renderer.domElement.addEventListener('click', this._onClick);
  }

  _updatePointer(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  _intersectAssets() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = [];
    for (const entry of this.assetMeshes.values()) {
      entry.group.traverse((c) => {
        if (c.isMesh && c.userData.assetId && !c.userData.isUnderGlow) targets.push(c);
      });
    }
    return this.raycaster.intersectObjects(targets, false)[0] || null;
  }

  /** Client-space position of an asset's centre (validation / diagnostics). */
  screenPointOf(id) {
    const entry = this.assetMeshes.get(id);
    if (!entry) return null;
    const box = new THREE.Box3().setFromObject(entry.model);
    const v = box.getCenter(new THREE.Vector3()).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
  }

  setSelected(id) {
    this.selectedId = id;
    this._refreshHighlights(this._state);
  }

  _makeLabel(asset) {
    const name = asset.labelKey ? t(asset.labelKey) : asset.id;
    const status = asset.status || STATUS.HEALTHY;

    const wrap = document.createElement('div');
    wrap.className = 'viz-asset-anchor';
    const el = document.createElement('div');
    el.className = `viz-asset-label status-${status}`;
    el.dir = getDir();
    el.innerHTML = `
      <span class="viz-asset-icon">${icon(iconNameFor(asset), { solid: true })}</span>
      <span class="viz-asset-name">${name}</span>
      <span class="viz-asset-status" aria-hidden="true"></span>`;
    el.setAttribute('aria-label', `${name} — ${t(`health.${status}`)}`);
    wrap.appendChild(el);
    return new CSS2DObject(wrap);
  }

  /**
   * Link state from simulation data:
   * green healthy, cyan normal data traffic, amber degraded, red critical / threat, gray disconnected.
   */
  _linkState(conn) {
    if (conn.disconnected || conn.status === STATUS.UNAVAILABLE) return 'unavailable';
    if (conn.status === STATUS.CRITICAL) return 'critical';
    if (conn.status === STATUS.WARNING) return 'warning';
    if (conn.abnormal) return 'critical';
    if (conn.kind === 'edge' || conn.kind === 'security' || conn.kind === 'data') return 'traffic';
    return 'healthy';
  }

  /** Dev diagnostics: exposes which Data Center source is on screen. */
  _publishDataCenterStatus(group, model, size) {
    const view = this;
    window.__dcStatus = {
      source: model.userData.fromGlb ? 'glb' : 'procedural',
      glb: getDataCenterGlbState(),
      bboxSize: size.toArray().map((v) => +v.toFixed(3)),
      screenRect() {
        const box = new THREE.Box3().setFromObject(group);
        const rect = view.renderer.domElement.getBoundingClientRect();
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = 0; i < 8; i++) {
          const v = new THREE.Vector3(
            i & 1 ? box.max.x : box.min.x,
            i & 2 ? box.max.y : box.min.y,
            i & 4 ? box.max.z : box.min.z
          ).project(view.camera);
          const sx = rect.left + ((v.x + 1) / 2) * rect.width;
          const sy = rect.top + ((1 - v.y) / 2) * rect.height;
          x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
        }
        return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
      },
      visibleCheck() {
        const box = new THREE.Box3().setFromObject(group);
        view.camera.updateMatrixWorld();
        const frustum = new THREE.Frustum().setFromProjectionMatrix(
          new THREE.Matrix4().multiplyMatrices(view.camera.projectionMatrix, view.camera.matrixWorldInverse)
        );
        let meshes = 0;
        group.traverse((c) => {
          if (c.isMesh && c.visible) meshes += 1;
        });
        return {
          source: model.userData.fromGlb ? 'glb' : 'procedural',
          inScene: !!group.parent,
          visibleMeshes: meshes,
          inFrustum: frustum.intersectsBox(box),
          cameraPosition: view.camera.position.toArray().map((v) => +v.toFixed(2)),
          cameraZoom: +view.camera.zoom.toFixed(2),
        };
      },
    };
  }

  async update(state, reason = 'scenario') {
    this._state = state;
    if ((reason === 'selection' || reason === 'focus' || reason === 'activate') && this.assetMeshes.size && !this._building) {
      this.selectedId = state.selectedAssetId;
      this._refreshHighlights(state);
      this._applyFocus(state, reason === 'activate');
      return;
    }
    if (this._building) {
      this._pendingState = state;
      return;
    }
    this._building = true;
    this._pendingState = null;

    for (const { group, label } of this.assetMeshes.values()) {
      // CSS2DObject only removes its DOM node when removed directly, not via a parent.
      label?.element?.remove();
      this.root.remove(group);
    }
    this.assetMeshes.clear();
    while (this.connectionGroup.children.length) {
      const c = this.connectionGroup.children[0];
      this.connectionGroup.remove(c);
      c.geometry?.dispose?.();
      c.material?.dispose?.();
    }
    while (this.pulseGroup.children.length) {
      this.pulseGroup.remove(this.pulseGroup.children[0]);
    }
    this.pulses = [];
    this._linkEntries = [];

    const posMap = new Map();
    const assets = state.assets.filter((a) => a.type !== 'server');

    for (const asset of assets) {
      const group = new THREE.Group();
      group.position.set(asset.position.x * this._spread.x, 0, asset.position.z * this._spread.z);

      const model = await createAssetModel(asset);
      model.scale.multiplyScalar(ASSET_DISPLAY_SCALE);
      const srcPlat = model.userData.platform;
      if (srcPlat) {
        const k = ASSET_DISPLAY_SCALE;
        model.userData.platform = { ...srcPlat, hx: srcPlat.hx * k, hz: srcPlat.hz * k, y: srcPlat.y * k, top: srcPlat.top * k };
      }
      model.traverse((c) => {
        const m = c.isMesh && c.material;
        if (m && !Array.isArray(m) && m.metalness >= 0.5) m.envMapIntensity = Math.max(m.envMapIntensity ?? 0, 0.42);
      });
      group.add(model);

      // Library GLBs (and the procedural Data Center) include their own platform.
      let led = null;
      if (!model.userData.fromGlb && asset.type !== 'datacenter') {
        const platform = createPlatform(1.75, 1.75, CYAN);
        platform.traverse((c) => {
          if (c.isMesh) {
            c.userData.assetId = asset.id;
            c.userData.asset = asset;
          }
        });
        group.add(platform);
        led = statusLed(asset.status, 2.35);
        led.userData.assetId = asset.id;
        led.userData.asset = asset;
        group.add(led);
      }

      const bbox = new THREE.Box3().setFromObject(group);
      const size = bbox.getSize(new THREE.Vector3());
      const plat = model.userData.platform;
      const hx = plat?.hx ?? 0.875;
      const hz = plat?.hz ?? 0.875;
      group.add(this._makeUnderGlow(hx, hz, asset.status));

      const label = this._makeLabel(asset);
      label.position.y = (model.userData.fromGlb && plat ? plat.top : size.y) + 0.3;
      group.add(label);

      this.root.add(group);
      const underGlow = group.children.find((c) => c.userData.isUnderGlow);
      this.assetMeshes.set(asset.id, { group, model, led, label, asset, bbox, labelY: label.position.y, underGlow, glowBase: underGlow.material.opacity });
      posMap.set(asset.id, group.position.clone().setY(1.15));

      if (asset.type === 'datacenter') this._publishDataCenterStatus(group, model, size);
    }

    for (const conn of state.connections) {
      const from = conn.from.startsWith('rack') ? 'dc-core' : conn.from;
      const to = conn.to.startsWith('rack') ? 'dc-core' : conn.to;
      const ca = posMap.get(from);
      const cb = posMap.get(to);
      if (!ca || !cb || from === to) continue;
      const a = this._platformAnchor(this.assetMeshes.get(from), cb) ?? ca;
      const b = this._platformAnchor(this.assetMeshes.get(to), ca) ?? cb;
      this._addConnection(conn, a, b, from, to);
    }

    this.selectedId = state.selectedAssetId;
    this._refreshHighlights(state);
    if (this._needsFit && assets.length) {
      this._storeLocalBoxes();
      const next = this._bestSpread();
      if (next && (Math.abs(next.x - this._spread.x) > 0.015 || Math.abs(next.z - this._spread.z) > 0.015)) {
        this._spread = next;
        this._building = false;
        return this.update(state, 'scenario');
      }
      this._computeExtent();
      this._needsFit = false;
      this._fitAdjust = 1;
      this.resize();
      this._refitFrames = 4;
    }
    this._focusedId = null;
    this._applyFocus(state, true);
    this._building = false;
    if (this._pendingState) {
      const next = this._pendingState;
      this._pendingState = null;
      this.update(next);
    }
  }

  _addConnection(conn, a, b, from, to) {
    const entry = { conn, from, to, objs: [], pulses: [] };
    this._linkEntries.push(entry);
    const state = this._linkState(conn);
    const color = LINK_COLOR[state];
    const mid = a.clone().lerp(b, 0.5);
    mid.y += 0.3 + a.distanceTo(b) * 0.05;
    const curve = new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone());
    entry.curve = curve;

    if (state === 'unavailable') {
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(32));
      const line = new THREE.Line(
        geo,
        new THREE.LineDashedMaterial({ color, dashSize: 0.16, gapSize: 0.12, transparent: true, opacity: 0.55 })
      );
      line.computeLineDistances();
      this.connectionGroup.add(line);
      entry.objs.push(line);
      return;
    }

    const emphasis = state === 'critical' || state === 'warning';
    // Thin bright core + faint halo for a restrained glow
    const core = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 48, emphasis ? 0.016 : 0.011, 6, false),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })
    );
    const halo = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 48, emphasis ? 0.045 : 0.032, 8, false),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.1, depthWrite: false })
    );
    this.connectionGroup.add(core, halo);
    entry.objs.push(core, halo);

    // Directional pulses travel from source to target; pace and count follow link state
    const pulseColor = state === 'healthy' ? LINK_COLOR.traffic : color;
    const speed = state === 'warning' ? 0.16 : state === 'critical' ? 0.42 : 0.26;
    const count = state === 'critical' ? 3 : conn.kind === 'edge' || conn.kind === 'data' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      if (!this._pulseMats.has(pulseColor)) this._pulseMats.set(pulseColor, new THREE.MeshBasicMaterial({ color: pulseColor }));
      const mesh = new THREE.Mesh(this._pulseGeo, this._pulseMats.get(pulseColor));
      this.pulseGroup.add(mesh);
      const pulse = { mesh, curve, speed: speed * (0.9 + Math.random() * 0.2), t: (i / count + Math.random() * 0.15) % 1 };
      this.pulses.push(pulse);
      entry.pulses.push(pulse);
    }
  }

  _refreshHighlights() {
    // Devices (racks, switches…) select their infrastructure area in this view
    const selected = this._areaOf(this.selectedId);
    for (const [id, entry] of this.assetMeshes) {
      const sel = id === selected;
      entry.group.scale.setScalar(sel ? 1.05 : 1);
      if (entry.led?.material) entry.led.material.emissiveIntensity = sel ? 2.1 : 1.5;
      const el = entry.label?.element?.firstElementChild;
      if (el) el.classList.toggle('is-selected', sel);
    }
  }

  _areaOf(id) {
    if (!id || this.assetMeshes.has(id)) return id;
    return this._state?.devices?.find((d) => d.id === id)?.parent ?? null;
  }

  _dimMaterial(mat) {
    let d = this._dimCache.get(mat);
    if (!d) {
      d = mat.clone();
      d.color?.multiplyScalar(0.3);
      if (d.emissive) d.emissiveIntensity = (mat.emissiveIntensity ?? 1) * 0.18;
      d.envMapIntensity = (mat.envMapIntensity ?? 1) * 0.35;
      this._dimCache.set(mat, d);
    }
    return d;
  }

  /** Incident focus: affected areas stay lit, unrelated ones dim (never hidden). */
  _applyFocus(state, immediate = false) {
    const focus = resolveFocus(state);
    const areas = focus ? new Set([...focus.areaIds].map((id) => this._areaOf(id))) : null;
    for (const [id, entry] of this.assetMeshes) {
      const dim = !!areas && !areas.has(id);
      if (entry.dimmed !== dim) {
        entry.group.traverse((c) => {
          if (!c.isMesh || c.userData.isUnderGlow || !c.material || Array.isArray(c.material)) return;
          if (dim) {
            c.userData.litMaterial = c.material;
            c.material = this._dimMaterial(c.material);
          } else if (c.userData.litMaterial) {
            c.material = c.userData.litMaterial;
          }
          c.userData.bloom = undefined;
        });
        entry.dimmed = dim;
      }
      entry.underGlow.material.opacity = dim ? entry.glowBase * 0.25 : areas ? Math.min(0.55, entry.glowBase * 1.5) : entry.glowBase;
      const el = entry.label?.element?.firstElementChild;
      el?.classList.toggle('is-dimmed', dim);
      el?.classList.toggle('is-focus', !!areas && !dim);
    }
    for (const e of this._linkEntries) {
      const inPath = !!focus?.connIds.has(e.conn.id);
      const lit = !areas || inPath || (areas.has(e.from) && areas.has(e.to));
      e.objs.forEach((o, i) => {
        o.userData.baseOpacity ??= o.material.opacity;
        o.material.opacity = lit ? Math.min(1, o.userData.baseOpacity * (inPath ? (i === 0 ? 1.1 : 2.2) : 1)) : o.userData.baseOpacity * 0.15;
      });
      for (const p of e.pulses) p.mesh.visible = lit;
    }
    this._pathOverlay.set(focus ? this._linkEntries.filter((e) => focus.connIds.has(e.conn.id) && e.curve) : [], focus?.pathKind);
    const id = focus?.alert.id ?? null;
    if (id && id !== this._focusedId) this._focusCamera(areas, immediate);
    else if (!id && this._focusedId) this.resetView();
    this._focusedId = id;
  }

  _unionRect(ids) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const id of ids) {
      const r = this.screenRectOf(id);
      if (r) {
        x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.r); y1 = Math.max(y1, r.b);
      }
      const lr = this.assetMeshes.get(id)?.label?.element?.firstElementChild?.getBoundingClientRect();
      if (lr && lr.width) {
        x0 = Math.min(x0, lr.left); y0 = Math.min(y0, lr.top); x1 = Math.max(x1, lr.right); y1 = Math.max(y1, lr.bottom);
      }
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }

  /** Left band kept clear for overlays docked on the physical left (e.g. the asset rail). */
  _insetLeft() {
    return Math.max(RESERVED_SIDE_PX, this.options.getInsetLeft?.() || 0);
  }

  _usableRect(occludedRight = 0, occludedTop = 0) {
    const H = this.renderer.domElement.getBoundingClientRect();
    const x = H.left + this._insetLeft();
    const y = H.top + RESERVED_TOP_PX + occludedTop;
    const w = H.width - this._insetLeft() - RESERVED_SIDE_PX - occludedRight;
    const h = H.height - RESERVED_TOP_PX - occludedTop - RESERVED_BOTTOM_PX;
    return { x, y, w, h, cx: x + w / 2, cy: y + h / 2, H };
  }

  /** World offset that moves screen content by (dx, dy) pixels at the current zoom. */
  _panOffset(dx, dy) {
    const H = this.renderer.domElement.getBoundingClientRect();
    const perPx = (2 * this._frustum * this._fitAdjust) / (H.height * this.camera.zoom);
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    return right.multiplyScalar(-dx * perPx).add(up.multiplyScalar(dy * perPx));
  }

  _focusCamera(areas, immediate) {
    if (!areas?.size) return;
    this.camera.updateMatrixWorld();
    const U = this._unionRect([...areas]);
    const R = this._usableRect(Math.max(0, this.options.getOccludedRight?.() || 0), FOCUS_CHIP_PX);
    if (!isFinite(U.w) || U.w <= 0) return;
    const zoom = THREE.MathUtils.clamp(this.camera.zoom * Math.min((R.w * 0.72) / U.w, (R.h * 0.72) / U.h), 1, MAX_FOCUS_ZOOM);
    const shift = this._panOffset(R.cx - U.cx, R.cy - U.cy);
    this._animateCamera(this.controls.target.clone().add(shift), this.camera.position.clone().add(shift), zoom, immediate ? 0 : 850);
  }

  resetView(immediate = false) {
    if (!this._home) return;
    this._userMoved = false;
    this._animateCamera(this._home.target, this._home.position, 1, immediate ? 0 : 650);
    if (this._panel.kind === 'asset' && this._panel.px) {
      this._prePanelPose = { target: this._home.target.clone(), position: this._home.position.clone(), zoom: 1 };
      this._ensureVisible(this._areaOf(this.selectedId), this._panel.px);
    }
  }

  _animateCamera(target, position, zoom, ms) {
    if (!ms) {
      this.controls.target.copy(target);
      this.camera.position.copy(position);
      this.camera.zoom = zoom;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      this._camAnim = null;
      return;
    }
    this._camAnim = {
      fromT: this.controls.target.clone(), toT: target.clone(),
      fromP: this.camera.position.clone(), toP: position.clone(),
      fromZ: this.camera.zoom, toZ: zoom, start: performance.now(), ms,
    };
  }

  /** Pixel-accurate refinement: fills the space between overlays with models and labels. */
  _refineFit() {
    if (this._userMoved || this._focusedId || this.camera.zoom !== 1 || !this.assetMeshes.size) return;
    this.camera.updateMatrixWorld();
    const U = this._unionRect([...this.assetMeshes.keys()]);
    const R = this._usableRect();
    if (!isFinite(U.w) || U.w <= 0) return;
    const shift = this._panOffset(R.cx - U.cx, R.cy - U.cy);
    this._target.add(shift);
    this.camera.position.add(shift);
    this.controls.target.copy(this._target);
    const scale = Math.min(R.w / U.w, R.h / U.h);
    this._fitAdjust = THREE.MathUtils.clamp(this._fitAdjust / scale, 0.6, 1.4);
    this._applyFrustum();
    this.controls.update();
    this._home = { target: this._target.clone(), position: this.camera.position.clone() };
  }

  /** View-space extent of all assets (plus label clearance) for the default camera orientation. */
  _computeExtent() {
    this.camera.position.copy(this._target).addScaledVector(this._viewDir, CAMERA_DISTANCE);
    this.camera.lookAt(this._target);
    this.camera.updateMatrixWorld();
    const inv = this.camera.matrixWorldInverse;
    const min = new THREE.Vector2(Infinity, Infinity);
    const max = new THREE.Vector2(-Infinity, -Infinity);
    const v = new THREE.Vector3();
    for (const { group, labelY } of this.assetMeshes.values()) {
      const box = new THREE.Box3();
      group.traverse((c) => {
        if (c.isMesh && !c.userData.isUnderGlow) box.expandByObject(c);
      });
      box.max.y = Math.max(box.max.y, labelY + LABEL_CLEARANCE * 0.4);
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv);
        min.min(new THREE.Vector2(v.x, v.y));
        max.max(new THREE.Vector2(v.x, v.y));
      }
    }
    max.y += LABEL_CLEARANCE * 0.35;
    // Re-center the camera on the content
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    const shift = right.multiplyScalar((min.x + max.x) / 2).add(up.multiplyScalar((min.y + max.y) / 2));
    this._target.add(shift);
    this.camera.position.add(shift);
    this.controls.target.copy(this._target);
    this.camera.zoom = 1;
    this.controls.update();
    this._extent = { w: max.x - min.x, h: max.y - min.y };
    this._home = { target: this._target.clone(), position: this.camera.position.clone() };
  }

  /** Asset bounds relative to their (unspread) layout position, incl. label clearance. */
  _storeLocalBoxes() {
    this._localBoxes = [];
    for (const { group, labelY, asset } of this.assetMeshes.values()) {
      const box = new THREE.Box3();
      group.traverse((c) => {
        if (c.isMesh && !c.userData.isUnderGlow) box.expandByObject(c);
      });
      box.max.y = Math.max(box.max.y, labelY + LABEL_CLEARANCE * 0.4);
      box.translate(group.position.clone().negate());
      this._localBoxes.push({ box, x: asset.position.x, z: asset.position.z });
    }
  }

  /**
   * Spread factors that match the layout's projected aspect to the usable viewport aspect.
   * Only ever expands spacing (never shrinks), so models keep their size and never overlap more.
   */
  _bestSpread() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h || !this._localBoxes?.length) return null;
    const target = (w - this._insetLeft() - RESERVED_SIDE_PX) / Math.max(1, h - RESERVED_TOP_PX - RESERVED_BOTTOM_PX);
    const m = new THREE.Matrix4().lookAt(this._viewDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    const right = new THREE.Vector3().setFromMatrixColumn(m, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(m, 1);
    const v = new THREE.Vector3();
    const extent = (sx, sz) => {
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const { box, x, z } of this._localBoxes) {
        for (let i = 0; i < 8; i++) {
          v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
          v.x += x * sx;
          v.z += z * sz;
          const a = v.dot(right);
          const b = v.dot(up);
          u0 = Math.min(u0, a); u1 = Math.max(u1, a); v0 = Math.min(v0, b); v1 = Math.max(v1, b);
        }
      }
      return (u1 - u0) / (v1 - v0 + LABEL_CLEARANCE * 0.35);
    };
    let sx = 1;
    let sz = 1;
    if (extent(1, 1) > target) {
      while (sz < MAX_SPREAD.z && extent(1, sz) > target) sz += 0.01;
    } else {
      while (sx < MAX_SPREAD.x && extent(sx, 1) < target) sx += 0.01;
    }
    return { x: +sx.toFixed(2), z: +sz.toFixed(2) };
  }

  /* —— Details panel framing —— */

  _currentPose() {
    const a = this._camAnim;
    return a
      ? { target: a.toT.clone(), position: a.toP.clone(), zoom: a.toZ }
      : { target: this.controls.target.clone(), position: this.camera.position.clone(), zoom: this.camera.zoom };
  }

  /**
   * Called when the details panel opens, resizes or closes. An asset panel pans the
   * scene so the selection stays visible; closing restores the framing from before it opened.
   * Incident framing already accounts for the panel (see _focusCamera).
   */
  setPanelInset(px, kind) {
    const prev = this._panel;
    this._panel = { px, kind };
    if (!this.assetMeshes.size) return;
    if (kind === 'asset' && px > 0) {
      if (!this._prePanelPose) this._prePanelPose = this._currentPose();
      this._ensureVisible(this._areaOf(this.selectedId), px);
    } else if (!px && prev.kind === 'asset' && this._prePanelPose) {
      const p = this._prePanelPose;
      this._prePanelPose = null;
      this._animateCamera(p.target, p.position, p.zoom, 550);
    } else if (kind === 'incident') {
      this._prePanelPose = null;
    }
  }

  _ensureVisible(id, px) {
    if (!id || !this.assetMeshes.has(id)) return;
    const saved = { target: this.controls.target.clone(), position: this.camera.position.clone(), zoom: this.camera.zoom };
    const pose = this._currentPose();
    const apply = (p) => {
      this.controls.target.copy(p.target);
      this.camera.position.copy(p.position);
      this.camera.zoom = p.zoom;
      this.camera.lookAt(p.target);
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld();
    };
    apply(pose);
    const R = this._usableRect(px);
    const r = this.screenRectOf(id);
    let dx = 0;
    if (r.r > R.x + R.w - 8) dx = R.x + R.w - 8 - r.r;
    if (r.x + dx < R.x) dx = R.x - r.x;
    const shift = Math.abs(dx) > 2 ? this._panOffset(dx, 0) : null;
    apply(saved);
    if (shift) this._animateCamera(pose.target.clone().add(shift), pose.position.clone().add(shift), pose.zoom, 550);
  }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    const aspect = w / h;
    this._scheduleRespread();
    if (this._extent) {
      // Fit every asset between the reserved overlay bands without cropping
      const usableH = Math.max(0.4, (h - RESERVED_TOP_PX - RESERVED_BOTTOM_PX) / h);
      const usableW = Math.max(0.4, (w - this._insetLeft() - RESERVED_SIDE_PX) / w);
      this._frustum = Math.max(this._extent.h / 2 / usableH, this._extent.w / 2 / usableW / aspect);
    }
    this._applyFrustum();
    if (this._extent) this._refitFrames = 3;
    this.renderer.setSize(w, h, false);
    this.labelRenderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomComposer.setSize(w, h);
  }

  /** Re-lay out (debounced) when the viewport aspect calls for different spacing. */
  _scheduleRespread() {
    if (!this._localBoxes || this._building) return;
    clearTimeout(this._respreadTimer);
    this._respreadTimer = setTimeout(() => {
      const next = this._bestSpread();
      if (!next || !this._state) return;
      if (Math.abs(next.x - this._spread.x) > 0.015 || Math.abs(next.z - this._spread.z) > 0.015) {
        this._needsFit = true;
        this.update(this._state, 'scenario');
      }
    }, 180);
  }

  _applyFrustum() {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    const aspect = w / h;
    const f = this._frustum * this._fitAdjust;
    const bias = ((RESERVED_TOP_PX - RESERVED_BOTTOM_PX) / h) * f;
    this.camera.left = -f * aspect;
    this.camera.right = f * aspect;
    this.camera.top = f + bias;
    this.camera.bottom = -f + bias;
    this.camera.updateProjectionMatrix();
  }

  activate() {
    this.active = true;
    this.renderer.domElement.style.display = 'block';
    this.labelRenderer.domElement.style.display = 'block';
    this.controls.enabled = true;
    this.resize();
    this._startLoop();
  }

  deactivate() {
    this.active = false;
    this.controls.enabled = false;
    this.renderer.domElement.style.display = 'none';
    this.labelRenderer.domElement.style.display = 'none';
    this._stopLoop();
  }

  _startLoop() {
    if (this._raf) return;
    const tick = (now) => {
      this._raf = requestAnimationFrame(tick);
      if (!this.active) return;
      const dt = Math.min(this.clock.getDelta(), 0.1);
      if (this._camAnim) {
        const a = this._camAnim;
        const k = Math.min(1, (now - a.start) / a.ms);
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        this.controls.target.lerpVectors(a.fromT, a.toT, e);
        this.camera.position.lerpVectors(a.fromP, a.toP, e);
        this.camera.zoom = a.fromZ + (a.toZ - a.fromZ) * e;
        this.camera.updateProjectionMatrix();
        if (k >= 1) this._camAnim = null;
      }
      this.controls.update();
      for (const p of this.pulses) {
        p.t = (p.t + p.speed * dt) % 1;
        p.mesh.position.copy(p.curve.getPoint(p.t));
      }
      this._renderBloom();
      this.composer.render();
      this.labelRenderer.render(this.scene, this.camera);
      if (this._refitFrames > 0) {
        this._refitFrames -= 1;
        this._declutterLabels();
        this._refineFit();
      } else if (now - this._declutterAt > 250) {
        this._declutterAt = now;
        this._declutterLabels();
      }
    };
    this._raf = requestAnimationFrame(tick);
  }

  /** Nudges overlapping labels upward in screen space so names never collide. */
  _declutterLabels() {
    const items = [];
    for (const entry of this.assetMeshes.values()) {
      const el = entry.label?.element?.firstElementChild;
      if (!el) continue;
      el.style.transform = '';
      items.push({ el, r: el.getBoundingClientRect() });
    }
    items.sort((a, b) => a.r.top - b.r.top);
    const placed = [];
    for (const it of items) {
      let dy = 0;
      for (const p of placed) {
        const top = it.r.top + dy;
        const overlapX = it.r.left < p.right + 4 && it.r.right > p.left - 4;
        const overlapY = top < p.bottom + 3 && top + it.r.height > p.top - 3;
        if (overlapX && overlapY) dy -= top + it.r.height - (p.top - 3);
      }
      if (dy) it.el.style.transform = `translateY(${Math.round(dy)}px)`;
      placed.push({ left: it.r.left, right: it.r.right, top: it.r.top + dy, bottom: it.r.bottom + dy });
    }
  }

  _isBloomSource(obj) {
    if (obj.userData.bloom !== undefined) return obj.userData.bloom;
    let bloom = false;
    const m = obj.material;
    if (obj.isMesh && m && !Array.isArray(m)) {
      let p = obj.parent;
      while (p && p !== this.connectionGroup && p !== this.pulseGroup) p = p.parent;
      if (p) bloom = true;
      else if (m.emissive && m.emissiveIntensity > 0 && m.emissive.getHex() !== 0) bloom = true;
    }
    obj.userData.bloom = bloom;
    return bloom;
  }

  _renderBloom() {
    const background = this.scene.background;
    this.scene.background = null;
    this.scene.traverse((obj) => {
      if (this._isBloomSource(obj)) return;
      if (obj.isMesh) {
        this._stashedMaterials.set(obj, obj.material);
        obj.material = this._darkMaterial;
      } else if ((obj.isPoints || obj.isLine || obj.isLineSegments) && obj.visible) {
        obj.visible = false;
        this._hiddenForBloom.push(obj);
      }
    });
    this.bloomComposer.render();
    for (const [obj, mat] of this._stashedMaterials) obj.material = mat;
    for (const obj of this._hiddenForBloom) obj.visible = true;
    this._stashedMaterials.clear();
    this._hiddenForBloom.length = 0;
    this.scene.background = background;
  }

  /** Client-space rectangle of an asset's model (diagnostics / validation). */
  screenRectOf(id) {
    const entry = this.assetMeshes.get(id);
    if (!entry) return null;
    const box = new THREE.Box3();
    entry.group.traverse((c) => {
      if (c.isMesh && !c.userData.isUnderGlow) box.expandByObject(c);
    });
    const rect = this.renderer.domElement.getBoundingClientRect();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      const v = new THREE.Vector3(
        i & 1 ? box.max.x : box.min.x,
        i & 2 ? box.max.y : box.min.y,
        i & 4 ? box.max.z : box.min.z
      ).project(this.camera);
      const sx = rect.left + ((v.x + 1) / 2) * rect.width;
      const sy = rect.top + ((1 - v.y) / 2) * rect.height;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, r: x1, b: y1 };
  }

  /** Point on an asset's platform rim facing `toward`, so links never cross the model. */
  _platformAnchor(entry, toward) {
    const p = entry?.model?.userData.platform;
    if (!p) return null;
    const center = entry.group.position;
    const dir = new THREE.Vector3(toward.x - center.x, 0, toward.z - center.z);
    if (dir.lengthSq() < 1e-6) return new THREE.Vector3(center.x, 1.15, center.z);
    dir.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -p.yaw).normalize();
    const t = Math.min(
      Math.abs(dir.x) > 1e-6 ? p.hx / Math.abs(dir.x) : Infinity,
      Math.abs(dir.z) > 1e-6 ? p.hz / Math.abs(dir.z) : Infinity
    );
    const local = dir.multiplyScalar(t).applyAxisAngle(THREE.Object3D.DEFAULT_UP, p.yaw);
    return new THREE.Vector3(center.x + local.x, p.y + 0.02, center.z + local.z);
  }

  _stopLoop() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
  }

  dispose() {
    this.deactivate();
    this.renderer.domElement.removeEventListener('pointermove', this._onPointerMove);
    this.renderer.domElement.removeEventListener('click', this._onClick);
    this.controls.dispose();
    this._pathOverlay.dispose();
    this._pulseGeo.dispose();
    this._pulseMats.forEach((m) => m.dispose());
    this.composer.dispose();
    this.bloomComposer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.parentNode?.removeChild(this.renderer.domElement);
    this.labelRenderer.domElement.parentNode?.removeChild(this.labelRenderer.domElement);
  }
}
