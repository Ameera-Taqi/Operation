/**
 * Mode B — Live Network Topology: luminous 3D mesh of the monitored inventory.
 * Every node is an infrastructure area (hub) or a monitored system; every line is a
 * defined relationship from the monitoring state. Nothing decorative is drawn as a link.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { STATUS, NETWORK_GROUPS } from './mock-data.js';
import { resolveFocus, connectedIds } from './monitoring-state.js';
import { PathOverlay } from './path-overlay.js';
import { t, getDir } from './translations.js';
import { icon, iconNameFor } from './icons.js';

/** Hub layout on the ground plane (x, z); wide and balanced, traffic flowing edge → core → users. */
const HUB_LAYOUT = {
  internet: [-12.5, -0.5],
  firewall: [-8.5, -2.8],
  vpn: [-8.8, 3.2],
  'ids-ips': [-4.4, -4.8],
  'dc-core': [-2.0, 0.3],
  'user-services': [-3.2, 5.0],
  applications: [1.6, 4.4],
  'core-systems': [2.4, -4.6],
  databases: [5.6, -1.6],
  'corporate-network': [8.8, 3.0],
  branches: [13.6, -2.2],
};
const Z_STRETCH = 1.22;
/** Height of the incident focus chip below the mode switcher. */
const FOCUS_CHIP_PX = 40;
const CAMERA_ELEVATION = THREE.MathUtils.degToRad(54);
const RESERVED_TOP_PX = 60;
const RESERVED_BOTTOM_PX = 58;
const FRAME_SIDE_PX = 14;
const LABEL_HALF_W_PX = 58;
const LABEL_H_PX = 30;

const STATUS_HEX = {
  [STATUS.HEALTHY]: 0x35db65,
  [STATUS.WARNING]: 0xffad32,
  [STATUS.CRITICAL]: 0xff414d,
  [STATUS.UNAVAILABLE]: 0x6d8096,
};
const NODE_CYAN = 0x39d0ff;
const HUB_CORE = 0xc8f4ff;
const LINK_HEX = {
  traffic: 0x2bbcff,
  warning: 0xffad32,
  critical: 0xff414d,
  unavailable: 0x4d5d70,
};

const DEVICE_SIZE = {
  coreSwitch: 0.11, distSwitch: 0.1, torSwitch: 0.085, rack: 0.1, firewallNode: 0.095, idsSensor: 0.085,
  edgeRouter: 0.1, vpnGateway: 0.09, dbServer: 0.095, appServer: 0.09, systemServer: 0.09, serviceNode: 0.09,
  branchRouter: 0.085, accessSwitch: 0.07, branchSwitch: 0.06, branchFirewall: 0.06, accessPoint: 0.05,
};

function hash(id) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

function radialTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) g.addColorStop(o, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function linkState(link) {
  if (link.disconnected || link.status === STATUS.UNAVAILABLE) return 'unavailable';
  if (link.status === STATUS.CRITICAL) return 'critical';
  if (link.status === STATUS.WARNING) return 'warning';
  if (link.abnormal) return 'critical';
  return 'traffic';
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

export class NetworkTopologyView {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.onSelect = options.onSelect || (() => {});
    this.onHover = options.onHover || (() => {});
    this.active = false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030b17);
    this.scene.fog = new THREE.Fog(0x030b17, 30, 70);

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    Object.assign(this.labelRenderer.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '2' });
    this.container.appendChild(this.labelRenderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.62, 0.5, 0.08);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = true;
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = 1.2;
    this.controls.minAzimuthAngle = -0.7;
    this.controls.maxAzimuthAngle = 0.7;
    this.controls.zoomSpeed = 0.8;
    onUserCameraMove(this.renderer.domElement, () => (this._anim = null));

    // Shared resources — created once, reused across rebuilds
    this._glowTex = radialTexture([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);
    this._dotTex = radialTexture([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']]);
    this._hubCoreGeo = new THREE.SphereGeometry(0.2, 24, 16);
    this._hubHitGeo = new THREE.SphereGeometry(0.55, 12, 8);
    this._ringGeo = new THREE.RingGeometry(0.4, 0.45, 64);
    this._outerRingGeo = new THREE.RingGeometry(0.72, 0.735, 64);
    this._deviceGeo = new THREE.SphereGeometry(1, 12, 8);
    this._hitMat = new THREE.MeshBasicMaterial({ visible: false });

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this._pathOverlay = new PathOverlay(this.scene, { radius: 0.034, dashes: 10 });
    this._setupEnvironment();

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.clock = new THREE.Clock();
    this.selectedId = null;
    this._raf = null;
    this._built = false;
    this._positions = new Map();
    this._hubs = new Map();
    this._disposables = [];
    this._labels = [];
    this._anim = null;
    this._default = null;

    this._bindEvents();
    window.__topoView = this;
  }

  _setupEnvironment() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 60),
      new THREE.MeshBasicMaterial({
        map: radialTexture([[0, 'rgba(18,86,140,0.55)'], [0.45, 'rgba(8,40,74,0.28)'], [1, 'rgba(3,11,23,0)']]),
        transparent: true,
        depthWrite: false,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.9;
    this.scene.add(floor);
  }

  /* —— Layout —— */

  /**
   * Depth / width spacing so the network's projected footprint matches the usable viewport.
   * Depends only on the container aspect, so positions never move on scenario changes.
   */
  _layoutSpread() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return { x: 1, z: 1 };
    const target = (w * 0.95) / Math.max(1, h - RESERVED_TOP_PX - RESERVED_BOTTOM_PX);
    const xs = Object.values(HUB_LAYOUT).map(([x]) => x);
    const zs = Object.values(HUB_LAYOUT).map(([, z]) => z * Z_STRETCH);
    const pad = 3.2; // device clusters + labels around the outermost hubs
    const width = Math.max(...xs) - Math.min(...xs) + pad;
    const depth = Math.max(...zs) - Math.min(...zs);
    const proj = (sz) => width / ((depth * sz + pad) * Math.sin(CAMERA_ELEVATION) + 1.2);
    let sz = 1;
    while (sz < 1.9 && proj(sz) > target) sz += 0.02;
    let sx = 1;
    if (proj(1) < target) while (sx < 1.25 && (width * sx) / ((depth + pad) * Math.sin(CAMERA_ELEVATION) + 1.2) < target) sx += 0.02;
    return { x: +sx.toFixed(2), z: +sz.toFixed(2) };
  }

  _computeLayout(state) {
    const pos = this._positions;
    pos.clear();
    this._spread = this._layoutSpread();
    for (const [id, [x, z]] of Object.entries(HUB_LAYOUT)) pos.set(id, new THREE.Vector3(x * this._spread.x, 0, z * Z_STRETCH * this._spread.z));

    const devById = new Map(state.devices.map((d) => [d.id, d]));
    const placementParent = (d, idx) => {
      const devUplinks = d.uplinks.filter((u) => devById.has(u));
      if (devUplinks.length > 1 && devUplinks.length === d.uplinks.length) return d.uplinks[idx % d.uplinks.length];
      return d.uplinks[0];
    };
    const kids = new Map();
    state.devices.forEach((d, i) => {
      const p = placementParent(d, i);
      if (!kids.has(p)) kids.set(p, []);
      kids.get(p).push(d);
    });

    const place = (parentId, depth, outward) => {
      const list = kids.get(parentId);
      if (!list) return;
      const c = pos.get(parentId);
      const n = list.length;
      list.forEach((d, i) => {
        let angle;
        let r;
        if (depth === 0) {
          r = 1.05 + n * 0.08;
          angle = (i / n) * Math.PI * 2 + 0.4;
        } else {
          const span = Math.min(Math.PI * 1.3, 0.5 + n * 0.32);
          angle = Math.atan2(outward.z, outward.x) + (n === 1 ? 0 : (i / (n - 1) - 0.5) * span);
          r = depth === 1 ? 0.62 + n * 0.06 : 0.36;
        }
        const y = (depth === 0 ? 0.22 : 0.3) * Math.sin(i * 2.3 + depth) - depth * 0.06;
        const p = new THREE.Vector3(c.x + Math.cos(angle) * r, y, c.z + Math.sin(angle) * r * 1.05);
        pos.set(d.id, p);
        const dir = new THREE.Vector3(p.x - c.x, 0, p.z - c.z).normalize();
        place(d.id, depth + 1, dir);
      });
    };
    for (const hub of Object.keys(HUB_LAYOUT)) place(hub, 0, new THREE.Vector3(1, 0, 0));
  }

  /* —— Build —— */

  _clear() {
    this._selLabel?.element.remove();
    this._selLabel = null;
    for (const l of this._labels) l.element.remove();
    this._labels = [];
    this.root.clear();
    for (const d of this._disposables) d.dispose?.();
    this._disposables = [];
    this._hubs.clear();
  }

  _track(obj) {
    this._disposables.push(obj);
    return obj;
  }

  _build(state) {
    this._clear();
    if (!this._positions.size) this._computeLayout(state);

    this._buildGroups(state);
    this._buildHubs(state);
    this._buildDevices(state);
    this._buildLinks(state);
    this._built = true;
  }

  _buildGroups(state) {
    for (const g of NETWORK_GROUPS) {
      const members = [...g.hubs];
      for (const d of state.devices) if (g.hubs.includes(d.parent)) members.push(d.id);
      const pts = members.map((id) => this._positions.get(id)).filter(Boolean);
      const center = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length);
      const r = Math.max(...pts.map((p) => Math.hypot(p.x - center.x, p.z - center.z))) + 0.7;
      const ring = new THREE.Mesh(
        this._track(new THREE.RingGeometry(r, r + 0.025, 96)),
        this._track(new THREE.MeshBasicMaterial({ color: 0x2a9fd8, transparent: true, opacity: 0.14, depthWrite: false }))
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(center.x, -0.6, center.z);
      this.root.add(ring);

      const el = document.createElement('div');
      el.className = 'topo-group-label';
      el.dir = getDir();
      el.textContent = t(g.labelKey);
      const label = new CSS2DObject(el);
      label.position.set(center.x, -0.6, center.z - r);
      this.root.add(label);
      this._labels.push(label);
    }
  }

  _buildHubs(state) {
    for (const asset of state.assets) {
      if (!HUB_LAYOUT[asset.id]) continue;
      const p = this._positions.get(asset.id);
      const group = new THREE.Group();
      group.position.copy(p);

      const status = asset.status;
      const coreMat = this._track(new THREE.MeshBasicMaterial({ color: status === STATUS.HEALTHY ? HUB_CORE : STATUS_HEX[status], transparent: true }));
      const core = new THREE.Mesh(this._hubCoreGeo, coreMat);
      group.add(core);

      const ringMat = this._track(new THREE.MeshBasicMaterial({ color: STATUS_HEX[status], transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }));
      const ring = new THREE.Mesh(this._ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      group.add(ring);

      const outerMat = this._track(new THREE.MeshBasicMaterial({ color: NODE_CYAN, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
      const outer = new THREE.Mesh(this._outerRingGeo, outerMat);
      outer.rotation.x = -Math.PI / 2;
      group.add(outer);

      // Status halos stay small so a degraded hub reads clearly without flooding the bloom
      const healthy = status === STATUS.HEALTHY;
      const haloBase = healthy ? 0.55 : 0.34;
      const haloMat = this._track(new THREE.SpriteMaterial({ map: this._glowTex, color: healthy ? NODE_CYAN : STATUS_HEX[status], transparent: true, opacity: haloBase, blending: THREE.AdditiveBlending, depthWrite: false }));
      const halo = new THREE.Sprite(haloMat);
      halo.scale.setScalar(healthy ? 1.5 : 1.15);
      group.add(halo);

      const diskMat = this._track(new THREE.MeshBasicMaterial({ map: this._glowTex, color: NODE_CYAN, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
      const disk = new THREE.Mesh(this._track(new THREE.PlaneGeometry(2.6, 2.6)), diskMat);
      disk.rotation.x = -Math.PI / 2;
      disk.position.y = -0.02;
      group.add(disk);

      const hit = new THREE.Mesh(this._hubHitGeo, this._hitMat);
      hit.userData.entityId = asset.id;
      group.add(hit);

      const label = this._makeLabel(t(asset.labelKey), status, asset);
      label.position.set(0, 0.62, 0);
      group.add(label);
      this._labels.push(label);

      this.root.add(group);
      this._hubs.set(asset.id, { group, core, coreMat, ringMat, outerMat, haloMat, haloBase, diskMat, label, asset, hit, ring });
    }
  }

  _makeLabel(text, status, item) {
    const wrap = document.createElement('div');
    wrap.className = 'viz-asset-anchor';
    const el = document.createElement('div');
    el.className = `viz-asset-label topo-label status-${status}`;
    el.dir = getDir();
    el.innerHTML = `<span class="viz-asset-icon">${icon(iconNameFor(item), { solid: true })}</span><span class="viz-asset-name"></span><span class="viz-asset-status" aria-hidden="true"></span>`;
    el.querySelector('.viz-asset-name').textContent = text;
    el.setAttribute('aria-label', `${text} — ${t(`health.${status}`)}`);
    wrap.appendChild(el);
    return new CSS2DObject(wrap);
  }

  _buildDevices(state) {
    const devices = state.devices;
    this._devices = devices;
    const n = devices.length;
    const mat = this._track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const mesh = new THREE.InstancedMesh(this._deviceGeo, mat, n);
    const hitMesh = new THREE.InstancedMesh(this._deviceGeo, this._hitMat, n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const glowPos = new Float32Array(n * 3);
    const glowCol = new Float32Array(n * 3);
    this._deviceBaseColor = [];
    devices.forEach((d, i) => {
      const p = this._positions.get(d.id);
      const size = DEVICE_SIZE[d.kind] || 0.07;
      m.compose(p, q, s.setScalar(size));
      mesh.setMatrixAt(i, m);
      m.compose(p, q, s.setScalar(Math.max(0.2, size * 2.2)));
      hitMesh.setMatrixAt(i, m);
      const c = new THREE.Color(d.status === STATUS.HEALTHY ? NODE_CYAN : STATUS_HEX[d.status]);
      this._deviceBaseColor.push(c);
      mesh.setColorAt(i, c);
      glowPos.set([p.x, p.y, p.z], i * 3);
      glowCol.set([c.r, c.g, c.b], i * 3);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    hitMesh.instanceMatrix.needsUpdate = true;
    this._track(mesh);
    this._track(hitMesh);

    const glowGeo = this._track(new THREE.BufferGeometry());
    glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
    glowGeo.setAttribute('color', new THREE.BufferAttribute(glowCol, 3));
    const glow = new THREE.Points(
      glowGeo,
      this._track(new THREE.PointsMaterial({ map: this._dotTex, size: 0.55, vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }))
    );
    this.root.add(mesh, hitMesh, glow);
    this._deviceMesh = mesh;
    this._deviceHit = hitMesh;
    this._deviceGlow = glow;
  }

  _buildLinks(state) {
    const pos = this._positions;
    this._links = [];
    this._pulses = [];
    const linePos = [];
    const devLinks = [];
    const areaPulse = [];
    const devPulse = [];

    for (const link of state.links) {
      const a = pos.get(link.from);
      const b = pos.get(link.to);
      if (!a || !b) continue;
      const st = linkState(link);
      const color = new THREE.Color(LINK_HEX[st]);

      if (link.level === 'area') {
        const mid = a.clone().lerp(b, 0.5);
        mid.y += 0.35 + a.distanceTo(b) * 0.04;
        const curve = new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone());
        let obj;
        if (st === 'unavailable') {
          obj = new THREE.Line(
            this._track(new THREE.BufferGeometry().setFromPoints(curve.getPoints(40))),
            this._track(new THREE.LineDashedMaterial({ color, dashSize: 0.22, gapSize: 0.16, transparent: true, opacity: 0.8 }))
          );
          obj.computeLineDistances();
        } else {
          obj = new THREE.Mesh(
            this._track(new THREE.TubeGeometry(curve, 48, st === 'traffic' ? 0.02 : 0.03, 6, false)),
            this._track(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }))
          );
        }
        this.root.add(obj);
        const entry = { link, st, obj, baseOpacity: obj.material.opacity, curve };
        this._links.push(entry);
        if (st !== 'unavailable') {
          const count = st === 'critical' ? 3 : 2;
          for (let i = 0; i < count; i++) areaPulse.push({ entry, t: i / count + hash(link.id + i) * 0.2, speed: st === 'warning' ? 0.1 : st === 'critical' ? 0.26 : 0.17 });
        }
      } else {
        const entry = { link, st, a, b, color, index: devLinks.length };
        devLinks.push(entry);
        this._links.push(entry);
        linePos.push(a.x, a.y, a.z, b.x, b.y, b.z);
        // Pulses on a deterministic subset keep the mesh readable; all non-healthy links pulse.
        if (st !== 'unavailable' && (st !== 'traffic' || hash(link.id) < 0.6)) {
          devPulse.push({ entry, t: hash(link.id + 'p'), speed: 0.28 + hash(link.id + 's') * 0.2 });
        }
      }
    }

    const lineGeo = this._track(new THREE.BufferGeometry());
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
    lineGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(devLinks.length * 6), 3));
    const lines = new THREE.LineSegments(
      lineGeo,
      this._track(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }))
    );
    this.root.add(lines);
    this._devLines = lines;
    this._devLinks = devLinks;

    this._areaPulses = this._makePulsePoints(areaPulse, 0.42);
    this._devPulses = this._makePulsePoints(devPulse, 0.26);
  }

  _makePulsePoints(list, size) {
    const geo = this._track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(list.length * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(list.length * 3), 3));
    const pts = new THREE.Points(
      geo,
      this._track(new THREE.PointsMaterial({ map: this._dotTex, size, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
    );
    this.root.add(pts);
    return { pts, list };
  }

  /* —— Emphasis: selection, connected devices, incident focus —— */

  _applyEmphasis(state) {
    const focus = resolveFocus(state);
    const selected = this.selectedId;
    let emph = null;
    let strongLinks = new Set();
    if (focus) {
      emph = new Set([...focus.ids, ...focus.areaIds]);
      strongLinks = focus.linkIds;
    }
    if (selected && this._positions.has(selected)) {
      const near = [selected, ...connectedIds(state, selected)];
      if (!emph) emph = new Set(near);
      else near.forEach((id) => emph.add(id));
    }
    this._emph = emph;
    const on = (id) => !emph || emph.has(id);
    const linkOn = (l) => !emph || strongLinks.has(l.id) || (emph.has(l.from) && emph.has(l.to)) || (selected && (l.from === selected || l.to === selected));

    for (const [id, h] of this._hubs) {
      const lit = on(id);
      const k = lit ? 1 : 0.18;
      h.coreMat.opacity = lit ? 1 : 0.35;
      h.ringMat.opacity = 0.95 * (lit ? 1 : 0.3);
      h.outerMat.opacity = 0.4 * k;
      h.haloMat.opacity = h.haloBase * k;
      h.diskMat.opacity = 0.22 * k;
      const sel = id === selected;
      h.ring.scale.setScalar(sel ? 1.35 : 1);
      const el = h.label.element.firstElementChild;
      el.classList.toggle('is-dimmed', !lit);
      el.classList.toggle('is-selected', sel);
    }

    const glowCol = this._deviceGlow.geometry.attributes.color;
    const tmp = new THREE.Color();
    this._devices.forEach((d, i) => {
      const lit = on(d.id);
      tmp.copy(this._deviceBaseColor[i]).multiplyScalar(lit ? (d.id === selected ? 1.6 : 1) : 0.16);
      this._deviceMesh.setColorAt(i, tmp);
      glowCol.setXYZ(i, tmp.r, tmp.g, tmp.b);
    });
    this._deviceMesh.instanceColor.needsUpdate = true;
    glowCol.needsUpdate = true;

    const lc = this._devLines.geometry.attributes.color;
    for (const e of this._devLinks) {
      const lit = linkOn(e.link);
      const strong = strongLinks.has(e.link.id) || (selected && (e.link.from === selected || e.link.to === selected));
      e.lit = lit;
      tmp.copy(e.color).multiplyScalar(!lit ? 0.12 : strong ? 1.5 : e.st === 'traffic' ? 0.78 : 1);
      lc.setXYZ(e.index * 2, tmp.r, tmp.g, tmp.b);
      lc.setXYZ(e.index * 2 + 1, tmp.r, tmp.g, tmp.b);
    }
    lc.needsUpdate = true;

    for (const e of this._links) {
      if (e.link.level !== 'area') continue;
      e.lit = linkOn(e.link);
      const strong = strongLinks.has(e.link.id);
      e.obj.material.opacity = e.lit ? (strong ? 1 : e.baseOpacity) : 0.1;
      e.obj.scale.setScalar(1);
    }
    const pathItems = [];
    if (focus?.pathKind) {
      for (const e of this._links) {
        if (!focus.linkIds.has(e.link.id)) continue;
        pathItems.push({ curve: e.curve || new THREE.LineCurve3(e.a, e.b) });
      }
    }
    this._pathOverlay.set(pathItems, focus?.pathKind);

    // Selected device gets a temporary label
    if (this._selLabel) {
      this._selLabel.element.remove();
      this.root.remove(this._selLabel);
      this._selLabel = null;
    }
    const dev = this._devices.find((d) => d.id === selected);
    if (dev) {
      this._selLabel = this._makeLabel(dev.label, dev.status, dev);
      this._selLabel.element.firstElementChild.classList.add('is-selected');
      this._selLabel.position.copy(this._positions.get(dev.id)).add(new THREE.Vector3(0, 0.38, 0));
      this.root.add(this._selLabel);
    }
  }

  /* —— Public API —— */

  update(state, reason = 'scenario') {
    this._state = state;
    this.selectedId = state.selectedAssetId;
    const prevFocus = this._focusId;
    this._focusId = state.focusAlertId;
    if (!this._built || reason === 'scenario' || reason === 'language') this._build(state);
    this._applyEmphasis(state);
    if (!this._default) this._fitDefault();
    if (this._focusId && (this._focusId !== prevFocus || reason === 'activate')) this.focusIncident(state, reason === 'activate');
    else if (!this._focusId && prevFocus) this.resetView();
  }

  setSelected(id) {
    this.selectedId = id;
    if (this._state) this._applyEmphasis({ ...this._state, selectedAssetId: id });
  }

  /** Frames the incident's affected nodes without hiding the rest of the network. */
  focusIncident(state, immediate = false) {
    const focus = resolveFocus(state);
    if (!focus) return;
    const ids = [...focus.ids, ...focus.areaIds].filter((id) => this._positions.has(id));
    if (!ids.length) return;
    const view = this._frameFor(ids.map((id) => this._positions.get(id)), 0.62, this._occludedRight(), FOCUS_CHIP_PX);
    this._animateTo(view, immediate ? 0 : 900);
  }

  resetView(immediate = false) {
    if (!this._default) return;
    this._animateTo(this._default, immediate ? 0 : 700);
    // With an asset panel open, the reset framing still keeps the selection clear of it
    if (this._panel?.kind === 'asset' && this._panel.px) {
      this._prePanelPose = { pos: this._default.pos.clone(), target: this._default.target.clone() };
      this._ensureVisible(this.selectedId, this._panel.px);
    }
  }

  /* —— Details panel framing —— */

  _currentPose() {
    const a = this._anim;
    return a
      ? { pos: a.toPos.clone(), target: a.toTarget.clone() }
      : { pos: this.camera.position.clone(), target: this.controls.target.clone() };
  }

  /**
   * Called when the details panel opens, resizes or closes. An asset panel pans the
   * network so the selected node stays visible; closing restores the earlier framing.
   * Incident framing already accounts for the panel (see focusIncident).
   */
  setPanelInset(px, kind) {
    const prev = this._panel || { px: 0, kind: null };
    this._panel = { px, kind };
    if (!this._built) return;
    if (kind === 'asset' && px > 0) {
      if (!this._prePanelPose) this._prePanelPose = this._currentPose();
      this._ensureVisible(this.selectedId, px);
    } else if (!px && prev.kind === 'asset' && this._prePanelPose) {
      const p = this._prePanelPose;
      this._prePanelPose = null;
      this._animateTo(p, 550);
    } else if (kind === 'incident') {
      this._prePanelPose = null;
    }
  }

  _ensureVisible(id, px) {
    const p = id && this._positions.get(id);
    if (!p) return;
    const pose = this._currentPose();
    const cam = this.camera.clone();
    cam.position.copy(pose.pos);
    cam.lookAt(pose.target);
    cam.updateMatrixWorld();
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const v = p.clone().project(cam);
    const x = ((v.x + 1) / 2) * w;
    const limitR = w - px - 70;
    const limitL = 70;
    let dx = 0;
    if (x > limitR) dx = limitR - x;
    if (x + dx < limitL) dx = limitL - x;
    if (Math.abs(dx) < 2) return;
    const dist = pose.pos.distanceTo(pose.target);
    const perPx = (2 * dist * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) / h;
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const shift = right.multiplyScalar(-dx * perPx);
    this._animateTo({ pos: pose.pos.add(shift), target: pose.target.add(shift) }, 550);
  }

  _viewDir() {
    return new THREE.Vector3(0, Math.sin(CAMERA_ELEVATION), Math.cos(CAMERA_ELEVATION));
  }

  /** Camera pose that fits the given points inside the area between the overlays. */
  _occludedRight() {
    return Math.max(0, this.options.getOccludedRight?.() || 0);
  }

  _frameFor(points, minFraction = 0, insetRight = 0, insetTop = 0) {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    const dir = this._viewDir();
    const cam = this.camera.clone();
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    const usableTop = 1 - (2 * (RESERVED_TOP_PX + insetTop)) / h;
    const usableBottom = -1 + (2 * RESERVED_BOTTOM_PX) / h;
    const usableLeft = -1 + (2 * FRAME_SIDE_PX) / w;
    const usableRight = Math.max(usableLeft + 0.3, 1 - (2 * (FRAME_SIDE_PX + insetRight)) / w);
    // Node labels extend beyond the node centres
    const mx = (2 * LABEL_HALF_W_PX) / w;
    const myTop = (2 * LABEL_H_PX) / h;
    const myBottom = (2 * 12) / h;
    const target = new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
    const right = new THREE.Vector3();
    const camUp = new THREE.Vector3();
    const v = new THREE.Vector3();
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    let dist = 20;
    for (let iter = 0; iter < 10; iter++) {
      cam.position.copy(target).addScaledVector(dir, dist);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of points) {
        v.copy(p).project(cam);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      x0 -= mx; x1 += mx; y0 -= myBottom; y1 += myTop;
      // Move the target so the content centre lands on the centre of the usable region
      right.setFromMatrixColumn(cam.matrixWorld, 0);
      camUp.setFromMatrixColumn(cam.matrixWorld, 1);
      const halfH = dist * tanHalf;
      target.addScaledVector(right, (((x0 + x1) / 2 - (usableLeft + usableRight) / 2) * halfH * cam.aspect));
      target.addScaledVector(camUp, (((y0 + y1) / 2 - (usableTop + usableBottom) / 2) * halfH));
      dist *= Math.max((x1 - x0) / (usableRight - usableLeft), (y1 - y0) / (usableTop - usableBottom));
    }
    if (minFraction && this._default) dist = Math.max(dist, this._default.dist * minFraction);
    const pos = target.clone().addScaledVector(dir, dist);
    return { pos, target, dist };
  }

  _fitDefault() {
    if (!this._positions.size || !this.container.clientWidth) return;
    this._default = this._frameFor([...this._positions.values()]);
    this.controls.minDistance = this._default.dist * 0.3;
    this.controls.maxDistance = this._default.dist * 1.5;
    if (!this._focusId) this._animateTo(this._default, 0);
  }

  _animateTo(view, ms) {
    if (!ms) {
      this.camera.position.copy(view.pos);
      this.controls.target.copy(view.target);
      this.controls.update();
      this._anim = null;
      return;
    }
    this._anim = {
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      toPos: view.pos.clone(),
      toTarget: view.target.clone(),
      start: performance.now(),
      ms,
    };
  }

  /* —— Interaction —— */

  _bindEvents() {
    this._onPointerMove = (e) => {
      if (!this.active) return;
      const hit = this._pick(e);
      this.container.style.cursor = hit ? 'pointer' : 'grab';
      this.onHover(hit ? this._entity(hit) : null, e.clientX, e.clientY);
    };
    this._onClick = (e) => {
      if (!this.active) return;
      const hit = this._pick(e);
      if (hit) {
        this.setSelected(hit);
        this.onSelect(hit);
      }
    };
    this.renderer.domElement.addEventListener('pointermove', this._onPointerMove);
    this.renderer.domElement.addEventListener('click', this._onClick);
  }

  _entity(id) {
    return this._hubs.get(id)?.asset || this._devices?.find((d) => d.id === id) || null;
  }

  _pick(e) {
    if (!this._built) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hubs = [...this._hubs.values()].map((h) => h.hit);
    const hits = this.raycaster.intersectObjects([...hubs, this._deviceHit], false);
    if (!hits.length) return null;
    // Device targets are small; when one is under the cursor it wins over a hub's larger hit area
    const devHit = hits.find((h) => h.object === this._deviceHit);
    if (devHit) return this._devices[devHit.instanceId].id;
    return hits[0].object.userData.entityId;
  }

  /** Client-space position of a node (validation / diagnostics). */
  screenPointOf(id) {
    const p = this._positions.get(id);
    if (!p) return null;
    const v = p.clone().project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
  }

  /* —— Lifecycle —— */

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.labelRenderer.setSize(w, h);
    this.composer.setSize(w, h);
    if (this._positions.size && this._state) {
      const next = this._layoutSpread();
      if (Math.abs(next.x - this._spread.x) > 0.03 || Math.abs(next.z - this._spread.z) > 0.03) {
        this._positions.clear();
        this._build(this._state);
        this._applyEmphasis(this._state);
      }
    }
    if (this._positions.size) {
      const wasDefault = !this._focusId;
      this._default = this._frameFor([...this._positions.values()]);
      this.controls.minDistance = this._default.dist * 0.3;
      this.controls.maxDistance = this._default.dist * 1.5;
      if (wasDefault) this._animateTo(this._default, 0);
    }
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

  _tickPulses(dt) {
    const v = this._tmpV || (this._tmpV = new THREE.Vector3());
    const c = this._tmpC || (this._tmpC = new THREE.Color());
    for (const group of [this._areaPulses, this._devPulses]) {
      if (!group) continue;
      const posAttr = group.pts.geometry.attributes.position;
      const colAttr = group.pts.geometry.attributes.color;
      for (let i = 0; i < group.list.length; i++) {
        const p = group.list[i];
        p.t = (p.t + p.speed * dt) % 1;
        const e = p.entry;
        if (e.curve) e.curve.getPoint(p.t, v);
        else v.lerpVectors(e.a, e.b, p.t);
        posAttr.setXYZ(i, v.x, v.y, v.z);
        c.setHex(e.st === 'traffic' ? 0x9fe9ff : LINK_HEX[e.st]).multiplyScalar(e.lit === false ? 0.08 : 1);
        colAttr.setXYZ(i, c.r, c.g, c.b);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
  }

  _startLoop() {
    if (this._raf) return;
    this.clock.getDelta();
    const tick = () => {
      this._raf = requestAnimationFrame(tick);
      if (!this.active) return;
      const dt = Math.min(this.clock.getDelta(), 0.1);
      if (this._anim) {
        const a = this._anim;
        const k = Math.min(1, (performance.now() - a.start) / a.ms);
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        this.camera.position.lerpVectors(a.fromPos, a.toPos, e);
        this.controls.target.lerpVectors(a.fromTarget, a.toTarget, e);
        if (k >= 1) this._anim = null;
      }
      this.controls.update();
      this._tickPulses(dt);
      this.composer.render();
      this.labelRenderer.render(this.scene, this.camera);
    };
    this._raf = requestAnimationFrame(tick);
  }

  _stopLoop() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
  }

  dispose() {
    this.deactivate();
    this._clear();
    this.renderer.domElement.removeEventListener('pointermove', this._onPointerMove);
    this.renderer.domElement.removeEventListener('click', this._onClick);
    this.controls.dispose();
    this._pathOverlay.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.labelRenderer.domElement.remove();
  }
}

