/**
 * Mode B — Live Network Topology: dense interactive 3D network graph (Three.js).
 * No large server models or infrastructure platforms — nodes and edges only.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  STATUS,
  buildTopologyNodes,
  buildTopologyLinks,
} from './mock-data.js';

const STATUS_COLOR = {
  [STATUS.HEALTHY]: 0x35db65,
  [STATUS.WARNING]: 0xffad32,
  [STATUS.CRITICAL]: 0xff414d,
  [STATUS.UNAVAILABLE]: 0x6d8096,
};

const CLUSTER_OFFSETS = {
  edge: new THREE.Vector3(0, 2, -8),
  dmz: new THREE.Vector3(0, 1, -4),
  core: new THREE.Vector3(0, 0, 0),
  app: new THREE.Vector3(-6, 0.5, 4),
  data: new THREE.Vector3(-5, -0.5, -2),
  branch: new THREE.Vector3(7, 0, 3),
};

export class NetworkTopologyView {
  constructor(container, options = {}) {
    this.container = container;
    this.onSelect = options.onSelect || (() => {});
    this.onHover = options.onHover || (() => {});
    this.active = false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x02101c);
    this.scene.fog = new THREE.FogExp2(0x02101c, 0.022);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    this.camera.position.set(0, 10, 18);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 50;
    this.controls.target.set(0, 0, 0);

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.nodeMeshes = new Map();
    this.linkData = [];
    this.pulses = [];
    this.nodePositions = new Map();

    this.nodesGroup = new THREE.Group();
    this.linksGroup = new THREE.Group();
    this.pulseGroup = new THREE.Group();
    this.root.add(this.linksGroup);
    this.root.add(this.nodesGroup);
    this.root.add(this.pulseGroup);

    this.raycaster = new THREE.Raycaster();
    this.raycaster.params.Points = { threshold: 0.35 };
    this.pointer = new THREE.Vector2();
    this.selectedId = null;
    this.clock = new THREE.Clock();
    this._raf = null;

    const ambient = new THREE.AmbientLight(0x204060, 1.4);
    this.scene.add(ambient);
    const p = new THREE.PointLight(0x27c5ff, 1.5, 60);
    p.position.set(0, 8, 0);
    this.scene.add(p);

    this._bindEvents();
  }

  _bindEvents() {
    this._onPointerMove = (e) => {
      if (!this.active) return;
      this._updatePointer(e);
      const hit = this._pickNode();
      if (hit) {
        this.container.style.cursor = 'pointer';
        this.onHover(hit.userData.node, e.clientX, e.clientY);
      } else {
        this.container.style.cursor = 'grab';
        this.onHover(null);
      }
    };
    this._onClick = (e) => {
      if (!this.active) return;
      this._updatePointer(e);
      const hit = this._pickNode();
      if (hit) {
        const id = hit.userData.nodeId;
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

  _pickNode() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const meshes = [...this.nodeMeshes.values()];
    const hits = this.raycaster.intersectObjects(meshes, false);
    return hits[0]?.object || null;
  }

  setSelected(id) {
    this.selectedId = id;
    this._applySelectionStyles();
  }

  _clusterPosition(cluster, index, total) {
    const base = CLUSTER_OFFSETS[cluster] || new THREE.Vector3();
    const golden = Math.PI * (3 - Math.sqrt(5));
    const r = 1.2 + (index % 7) * 0.35;
    const y = ((index % 5) - 2) * 0.55;
    const theta = index * golden;
    return new THREE.Vector3(
      base.x + Math.cos(theta) * r,
      base.y + y,
      base.z + Math.sin(theta) * r
    );
  }

  update(state) {
    // Clear
    while (this.nodesGroup.children.length) this.nodesGroup.remove(this.nodesGroup.children[0]);
    while (this.linksGroup.children.length) this.linksGroup.remove(this.linksGroup.children[0]);
    while (this.pulseGroup.children.length) this.pulseGroup.remove(this.pulseGroup.children[0]);
    this.nodeMeshes.clear();
    this.nodePositions.clear();
    this.linkData = [];
    this.pulses = [];

    const statusById = new Map(state.assets.map((a) => [a.id, a.status]));
    const nodes = buildTopologyNodes(state.assets).map((n) => ({
      ...n,
      status: statusById.get(n.id) || n.status,
    }));

    // Propagate primary asset status to nearby synthetic cluster mates lightly
    const links = buildTopologyLinks(state.connections, nodes);

    // Apply connection status / disconnect from scenario onto matching primary links
    const connMap = new Map(state.connections.map((c) => [c.id, c]));
    for (const link of links) {
      const src = connMap.get(link.id);
      if (src) {
        link.status = src.status;
        link.abnormal = !!src.abnormal;
        link.disconnected = !!src.disconnected;
      }
    }

    // Also mark links touching unavailable/critical primary assets
    for (const link of links) {
      const fs = statusById.get(link.from);
      const ts = statusById.get(link.to);
      if (fs === STATUS.UNAVAILABLE || ts === STATUS.UNAVAILABLE) {
        link.disconnected = true;
        link.status = STATUS.UNAVAILABLE;
      } else if (
        (fs === STATUS.CRITICAL || ts === STATUS.CRITICAL) &&
        link.kind !== 'mesh'
      ) {
        link.abnormal = true;
        link.status = STATUS.CRITICAL;
      }
    }

    const byCluster = {};
    for (const n of nodes) {
      if (!byCluster[n.cluster]) byCluster[n.cluster] = [];
      byCluster[n.cluster].push(n);
    }

    for (const [cluster, list] of Object.entries(byCluster)) {
      list.forEach((node, i) => {
        const pos = this._clusterPosition(cluster, i, list.length);
        // Primary assets get slightly larger / brighter
        const isPrimary = node.isPrimary;
        const radius = isPrimary ? 0.18 : 0.07;
        const color = STATUS_COLOR[node.status] || 0x27c5ff;
        const geo = new THREE.SphereGeometry(radius, isPrimary ? 16 : 8, isPrimary ? 12 : 8);
        const mat = new THREE.MeshBasicMaterial({
          color: isPrimary ? color : 0x27c5ff,
          transparent: true,
          opacity: isPrimary ? 1 : 0.75,
        });
        if (!isPrimary && node.status === STATUS.HEALTHY) {
          mat.color.setHex(0x27c5ff);
        } else if (!isPrimary) {
          mat.color.setHex(color);
        }
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        mesh.userData.nodeId = node.id;
        mesh.userData.node = node;
        this.nodesGroup.add(mesh);
        this.nodeMeshes.set(node.id, mesh);
        this.nodePositions.set(node.id, pos.clone());

        if (isPrimary) {
          const glow = new THREE.Mesh(
            new THREE.SphereGeometry(radius * 2.2, 12, 10),
            new THREE.MeshBasicMaterial({
              color,
              transparent: true,
              opacity: 0.15,
              depthWrite: false,
            })
          );
          glow.position.copy(pos);
          glow.userData.nodeId = node.id;
          glow.userData.node = node;
          this.nodesGroup.add(glow);
        }
      });
    }

    // Build links
    const positions = [];
    const colors = [];
    const color = new THREE.Color();

    for (const link of links) {
      const a = this.nodePositions.get(link.from);
      const b = this.nodePositions.get(link.to);
      if (!a || !b) continue;

      let c;
      if (link.disconnected) c = 0x3a4555;
      else if (link.abnormal || link.status === STATUS.CRITICAL) c = 0xe74c3c;
      else if (link.status === STATUS.WARNING) c = 0xf0a020;
      else c = link.kind === 'mesh' ? 0x123b59 : 0x087fd8;

      color.setHex(c);
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
      colors.push(color.r, color.g, color.b, color.r, color.g, color.b);

      this.linkData.push({ link, a, b });

      // Pulses on non-mesh or abnormal / primary bridges
      const shouldPulse =
        !link.disconnected &&
        (link.kind !== 'mesh' || link.abnormal || Math.random() < 0.08);
      if (shouldPulse) {
        const pulseColor = link.abnormal ? 0xff414d : 0x27c5ff;
        const pulse = new THREE.Mesh(
          new THREE.SphereGeometry(0.05, 6, 6),
          new THREE.MeshBasicMaterial({ color: pulseColor })
        );
        this.pulseGroup.add(pulse);
        this.pulses.push({
          mesh: pulse,
          a: a.clone(),
          b: b.clone(),
          t: Math.random(),
          speed: 0.3 + Math.random() * 0.5,
          abnormal: !!link.abnormal,
        });
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const lineMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
    });
    const lines = new THREE.LineSegments(geo, lineMat);
    this.linksGroup.add(lines);

    this.selectedId = state.selectedAssetId;
    this._applySelectionStyles(state);
  }

  _applySelectionStyles(state) {
    const selected = this.selectedId;
    const incident = state?.activeIncident;
    const highlight = new Set([
      selected,
      incident?.confirmedAssetId,
      ...(incident?.dependentIds || []),
    ].filter(Boolean));

    for (const [id, mesh] of this.nodeMeshes) {
      const baseScale = mesh.userData.node?.isPrimary ? 1 : 1;
      mesh.scale.setScalar(highlight.has(id) ? 1.8 : baseScale);
    }

    // Dim non-related links slightly via pulse visibility only — full recolor would need rebuild
  }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  activate() {
    this.active = true;
    this.renderer.domElement.style.display = 'block';
    this.controls.enabled = true;
    this.resize();
    this._startLoop();
  }

  deactivate() {
    this.active = false;
    this.controls.enabled = false;
    this.renderer.domElement.style.display = 'none';
    this._stopLoop();
  }

  _startLoop() {
    if (this._raf) return;
    const tick = () => {
      this._raf = requestAnimationFrame(tick);
      if (!this.active) return;
      const dt = this.clock.getDelta();
      this.controls.update();
      // Slow rotation of entire graph for “live” feel
      this.root.rotation.y += dt * 0.03;
      for (const p of this.pulses) {
        p.t = (p.t + p.speed * dt) % 1;
        p.mesh.position.lerpVectors(p.a, p.b, p.t);
      }
      this.renderer.render(this.scene, this.camera);
    };
    tick();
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
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
