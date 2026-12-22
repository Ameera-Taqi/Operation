import * as THREE from 'three';

import type { AlertStatus } from '../../../core/models';
import {
  DEVICE_SCALE,
  DEVICE_SIZE,
  GLOBE,
  NETWORK_LAYOUT,
  NETWORK_LINK,
  NETWORK_PARTICLE,
  NODE,
  PLATFORM,
} from '../config/network-style';
import { ACCENT_COLOR, EMPHASIS, LAYOUT, PLINTH, STATUS_COLOR } from '../config/scene-style';
import type { ContentBounds, Vec3 } from '../framing';
import {
  areaArcLift,
  globeArc,
  globeNormal,
  globePoint,
  networkLayout,
  networkParticlePlan,
  platformLayout,
  type NetworkLayout,
} from '../network-layout';
import type { QualityTier } from '../quality-governor';
import type { PickResult, SceneController } from '../scene-controller';
import type {
  LinkState,
  SceneArea,
  SceneChange,
  SceneDeviceLink,
  SceneFocus,
  SceneInput,
  SceneLink,
  SceneNetwork,
} from '../scene-input';
import type { ControllerContext } from './controller-context';
import { DisposalRegistry } from './disposal';
import { GlobeLayer } from './globe';
import type { LabelState, LabelTag } from './label-layer';
import { LinkLayer, PATH_COLOR, type LinkDrawSpec, type PathStyle } from './links';
import { NetworkNodeLayer, type NodeMark, type NodeSpec } from './network-nodes';
import { ParticleLayer } from './particles';
import { PlinthLayer, type PlinthSpec } from './plinths';
import { beaconTexture, plinthFaceTexture, radialTexture } from './scene-textures';

const statusPriority: Record<string, number> = { critical: 3, unavailable: 3, warning: 2 };
const SETTLED: readonly AlertStatus[] = ['contained', 'resolved'];
/** Soft emphasis of everything outside the selection (no incident focus). */
const SELECTION_REST = 0.5;
const SELECTION_LINK_BOOST = 1.9;
/** Platform models turn this share of their horseshoe angle back towards the camera. */

const TETHER_STYLE = {
  coreWidth: PLATFORM.tether.width,
  emphasisWidth: PLATFORM.tether.width / 1.6,
  haloWidth: 0,
  haloOpacity: 0,
  coreIntensity: PLATFORM.tether.intensity,
  dimFactor: 1,
  dash: { size: 0.12, gap: 0.09 },
} as const;

interface PlatformItem {
  readonly area: SceneArea;
  /** Local (unscaled) position inside the platform group. */
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly base: number;
  readonly top: number;
  readonly group: THREE.Group;
}

/**
 * Live Network Topology (M6.3, Design 03; NETWORK-VISUALIZATION): holographic globe with the
 * monitored hubs and devices at deterministic positions, great-circle arcs for every defined
 * relationship, GPU traffic pulses, incident marks and the eleven-model infrastructure platform
 * beneath. Every node is an existing area or device and every arc an existing relationship;
 * the globe itself is decorative and carries no geography.
 */
export class NetworkSceneController implements SceneController {
  readonly mode = 'topology' as const;
  private readonly root = new THREE.Group();
  private readonly registry = new DisposalRegistry();
  private readonly textureRegistry = new DisposalRegistry();
  private readonly dimRegistry = new DisposalRegistry();
  private readonly dimMaterials = new Map<THREE.Material, THREE.Material>();
  private readonly globe = new GlobeLayer();
  private readonly nodes: NetworkNodeLayer;
  private readonly areaLinks = new LinkLayer(NETWORK_LINK.area, 'network-area-links');
  private readonly deviceLinks = new LinkLayer(NETWORK_LINK.device, 'network-device-links');
  private readonly particles = new ParticleLayer(NETWORK_PARTICLE.size);
  private readonly tether = new LinkLayer(TETHER_STYLE, 'network-tether');
  private readonly platform = new THREE.Group();
  private readonly plinths: PlinthLayer;
  private readonly items = new Map<string, PlatformItem>();
  private readonly platformProxies: THREE.Mesh[] = [];
  private layout: NetworkLayout | null = null;
  private areaCurves = new Map<string, Vec3[]>();
  private deviceCurves = new Map<string, Vec3[]>();
  private input: SceneInput | null = null;
  private network: SceneNetwork | null = null;
  private deviceLabels = new Set<string>();
  private linkKey = '';
  private focusKey = '';
  private tetherKey = '';
  private visibleId: string | null = null;
  private time = 0;
  private tier: QualityTier;

  constructor(private readonly ctx: ControllerContext) {
    this.root.name = 'network';
    this.platform.name = 'network-platform';
    this.platform.scale.setScalar(PLATFORM.modelScale);
    const t = this.textureRegistry;
    const glow = radialTexture(t, [
      [0, 0.55],
      [0.45, 0.22],
      [1, 0],
    ]);
    const beacon = beaconTexture(t);
    this.nodes = new NetworkNodeLayer(beacon);
    this.plinths = new PlinthLayer({
      face: plinthFaceTexture(t),
      glow,
      shadow: radialTexture(t, [
        [0, 1],
        [0.55, 0.6],
        [1, 0],
      ]),
      beacon,
    });
    this.tier = ctx.tier();
    this.globe.setTier(this.tier, ctx.pixelRatio());
  }

  get particleCount(): number {
    return this.particles.count;
  }

  async mount(input: SceneInput): Promise<void> {
    await this.ctx.assets.load();
    this.build(input);
    this.ctx.scene.add(this.root);
    this.applyLayers(input);
  }

  update(input: SceneInput, change: SceneChange): void {
    this.input = input;
    this.network = input.network;
    if (change.structure) {
      this.clear();
      this.build(input);
    } else {
      if (change.status) this.onStatus(input);
      if (change.emphasis || change.status) this.onEmphasis(input);
    }
    if (change.layers) this.applyLayers(input);
  }

  relabel(): void {
    if (!this.input) return;
    this.refreshLabels(this.input);
    this.deviceLabels.clear();
    this.onEmphasis(this.input);
  }

  relayout(): boolean {
    return false;
  }

  /** Quality tier change: decorative globe density only; nodes, links and pulses never drop. */
  setTier(tier: QualityTier): void {
    if (tier === this.tier) return;
    this.tier = tier;
    this.globe.setTier(tier, this.ctx.pixelRatio());
    if (this.input) {
      this.linkKey = '\u0000';
      this.onEmphasis(this.input);
    }
  }

  frame(dt: number, _elapsed: number): boolean {
    const reduced = this.ctx.reducedMotion();
    if (!reduced) this.time += dt;
    const a = this.globe.frame(this.time, reduced);
    const b = this.nodes.frame(this.time, reduced);
    const c = this.areaLinks.frame(dt, reduced);
    const d = this.particles.frame(this.time, reduced);
    const e = this.tether.frame(dt, reduced);
    const f = this.platform.visible && this.plinths.frame(this.time, reduced);
    return a || b || c || d || e || f;
  }

  pick(_ndcX: number, _ndcY: number): PickResult | null {
    return null;
  }

  unmount(): void {
    this.clear();
    this.globe.dispose();
    this.nodes.dispose();
    this.areaLinks.dispose();
    this.deviceLinks.dispose();
    this.particles.dispose();
    this.tether.dispose();
    this.plinths.dispose();
    this.dimRegistry.disposeAll();
    this.dimMaterials.clear();
    this.textureRegistry.disposeAll();
    this.root.removeFromParent();
    this.ctx.setAccent(null);
  }

  // —— Build ——

  private build(input: SceneInput): void {
    this.input = input;
    const net = (this.network = input.network);
    if (!net) return;
    this.layout = networkLayout(net.groups, net.devices);
    this.nodes.build(this.hubSpecs(input), this.deviceSpecs(net));
    this.buildCurves(input.links, net.deviceLinks);
    this.buildPlatform(input);

    this.root.add(
      this.globe.root,
      this.areaLinks.root,
      this.deviceLinks.root,
      this.particles.root,
      this.nodes.root,
      this.tether.root,
      this.platform,
    );
    this.buildLabels(input);
    this.linkKey = this.focusKey = this.tetherKey = '\u0000';
    this.visibleId = null;
    this.deviceLabels.clear();
    this.onEmphasis(input);
    this.root.updateMatrixWorld(true);
    this.ctx.setContentBounds(this.contentBounds());
    this.ctx.setProxies(this.proxies(input));
    this.ctx.invalidateShadows();
  }

  private hubSpecs(input: SceneInput): NodeSpec[] {
    return input.areas.flatMap((a) => {
      const angle = this.layout!.hubs.get(a.id);
      if (!angle) return [];
      const position = globePoint(angle);
      return [
        {
          id: a.id,
          position,
          normal: globeNormal(position),
          radius: NODE.hubCore,
          status: a.status,
        },
      ];
    });
  }

  private deviceSpecs(net: SceneNetwork): NodeSpec[] {
    return net.devices.flatMap((d) => {
      const angle = this.layout!.devices.get(d.id);
      if (!angle) return [];
      const position = globePoint(angle);
      return [
        {
          id: d.id,
          position,
          normal: globeNormal(position),
          radius: DEVICE_SIZE[d.kind] * DEVICE_SCALE,
          status: d.status,
        },
      ];
    });
  }

  private buildCurves(links: readonly SceneLink[], deviceLinks: readonly SceneDeviceLink[]): void {
    this.areaCurves.clear();
    this.deviceCurves.clear();
    for (const l of links) {
      const a = this.nodes.positionOf(l.from);
      const b = this.nodes.positionOf(l.to);
      if (a && b) this.areaCurves.set(l.id, globeArc(a, b, areaArcLift(a, b)));
    }
    for (const l of deviceLinks) {
      const a = this.nodes.positionOf(l.from);
      const b = this.nodes.positionOf(l.to);
      if (a && b)
        this.deviceCurves.set(l.id, globeArc(a, b, GLOBE.radius * NETWORK_LINK.deviceLift));
    }
  }

  private buildPlatform(input: SceneInput): void {
    const s = PLATFORM.modelScale;
    const radii = input.areas.map((area) => ({ id: area.id, radius: this.radiusOf(area) }));
    const arc = platformLayout(radii.map((r) => ({ id: r.id, radius: r.radius * s })));
    const proxyMaterial = this.registry.trackMaterial(
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    const proxyGeometry = this.registry.track(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
    for (const area of input.areas) {
      const at = arc.get(area.id);
      if (!at) continue;
      const radius = radii.find((r) => r.id === area.id)!.radius;
      const { object, anchors } = this.ctx.assets.instantiate(area.libraryId);
      const base = PLINTH.height + (area.type === 'datacenter' ? PLINTH.upperTier.height : 0);
      const top = base + anchors.top;
      const x = at.x / s;
      const z = at.z / s;
      const group = new THREE.Group();
      group.name = `platform:${area.id}`;
      group.position.set(x, base, z);
      group.rotation.y = -at.angle * PLATFORM.facing;
      group.add(object);
      const proxy = new THREE.Mesh(proxyGeometry, proxyMaterial);
      proxy.scale.set(radius * 2, top - base + 0.2, radius * 2);
      proxy.position.y = -base;
      proxy.userData['pick'] = { kind: 'area', id: area.id } satisfies PickResult;
      group.add(proxy);
      this.platformProxies.push(proxy);
      group.traverse((o) => (o.matrixAutoUpdate = false));
      group.traverse((o) => o.updateMatrix());
      this.platform.add(group);
      this.items.set(area.id, { area, x, z, radius, base, top, group });
    }
    this.plinths.build(this.plinthSpecs());
    this.platform.add(this.plinths.root);
    const dc = this.items.get(PLATFORM.centre);
    this.ctx.setAccent(dc ? { x: dc.x * s, z: dc.z * s } : null);
    this.ctx.setGridSpots(
      [...this.items.values()].map((p) => ({ x: p.x * s, z: p.z * s, radius: p.radius * s })),
    );
  }

  private radiusOf(area: SceneArea): number {
    const anchors = this.ctx.assets.anchorsOf(area.libraryId);
    const r = Math.max(
      PLINTH.minRadius,
      PLINTH.radiusFactor * Math.hypot(anchors.halfX, anchors.halfZ),
    );
    return area.type === 'datacenter' ? r * PLINTH.datacenterScale : r;
  }

  private plinthSpecs(): PlinthSpec[] {
    return [...this.items.values()].map((p) => ({
      id: p.area.id,
      x: p.x,
      z: p.z,
      radius: p.radius,
      status: p.area.status,
      datacenter: p.area.type === 'datacenter',
      modelTop: p.top,
    }));
  }

  private buildLabels(input: SceneInput): void {
    const s = PLATFORM.modelScale;
    const labels = [];
    for (const area of input.areas) {
      const p = this.nodes.positionOf(area.id);
      if (p)
        labels.push({
          id: area.id,
          text: this.ctx.translate(area.labelKey),
          status: area.status,
          anchor: new THREE.Vector3(p[0], p[1] - 0.3, p[2] + 0.05),
          priority: 2 + (statusPriority[area.status] ?? 0),
          variant: 'hub',
        });
      const item = this.items.get(area.id);
      if (item)
        labels.push({
          id: `platform:${area.id}`,
          text: this.ctx.translate(area.labelKey),
          status: area.status,
          anchor: new THREE.Vector3(item.x * s, 0, (item.z + item.radius) * s + 0.08),
          priority: 1 + (statusPriority[area.status] ?? 0),
          variant: 'caption',
        });
    }
    this.ctx.labels.setLabels(labels);
    this.ctx.labels.setObstacles(() =>
      [...this.items.values()]
        .filter((p) => p.group.visible && this.platform.visible)
        .map((p) => ({
          id: p.area.id,
          box: new THREE.Box3().setFromObject(p.group.children[0]!),
        })),
    );
    this.refreshLabels(input);
  }

  /**
   * Group captions only where they add information: a group named like one of its own hubs
   * (Data Center, Corporate Network, Branches) is already identified by the hub label.
   */
  private syncGroupCaptions(input: SceneInput, net: SceneNetwork): void {
    for (const g of net.groups) {
      const id = `group:${g.id}`;
      const text = this.ctx.translate(g.labelKey);
      const duplicate = input.areas.some(
        (a) =>
          g.hubs.includes(a.id) &&
          this.ctx.translate(a.labelKey).trim().toLocaleLowerCase() ===
            text.trim().toLocaleLowerCase(),
      );
      const angle = this.layout!.captions.get(g.id);
      if (duplicate || !angle) {
        this.ctx.labels.removeLabel(id);
        continue;
      }
      if (this.ctx.labels.has(id)) {
        this.ctx.labels.updateLabel(id, text, this.groupStatus(input, g.hubs));
        continue;
      }
      this.ctx.labels.addLabel({
        id,
        text,
        status: this.groupStatus(input, g.hubs),
        anchor: new THREE.Vector3(...globePoint(angle, 1.03)),
        priority: 0,
        variant: 'group',
      });
    }
  }

  private refreshLabels(input: SceneInput): void {
    for (const area of input.areas) {
      const text = this.ctx.translate(area.labelKey);
      this.ctx.labels.updateLabel(area.id, text, area.status);
      this.ctx.labels.updateLabel(`platform:${area.id}`, text, area.status);
      const { count, severity } = area.incidents;
      this.ctx.labels.setIncident(area.id, count, severity);
      this.ctx.labels.setIncident(`platform:${area.id}`, count, severity);
    }
    if (this.network && this.layout) this.syncGroupCaptions(input, this.network);
  }

  private groupStatus(input: SceneInput, hubs: readonly string[]): string {
    const order = ['healthy', 'warning', 'unavailable', 'critical'];
    return input.areas
      .filter((a) => hubs.includes(a.id))
      .reduce(
        (worst, a) => (order.indexOf(a.status) > order.indexOf(worst) ? a.status : worst),
        'healthy',
      );
  }

  // —— Updates ——

  private onStatus(input: SceneInput): void {
    const net = this.network;
    if (!net) return;
    this.nodes.setStatus(this.hubSpecs(input), this.deviceSpecs(net));
    for (const area of input.areas) {
      const item = this.items.get(area.id);
      if (item) this.items.set(area.id, { ...item, area });
    }
    this.plinths.setStatus(this.plinthSpecs());
    this.refreshLabels(input);
    this.linkKey = '\u0000';
  }

  private onEmphasis(input: SceneInput): void {
    const net = this.network;
    if (!net) return;
    const { focus, selectedId, hoveredId, selectedAreaId, hoveredAreaId } = input.emphasis;
    const level = this.levels(input, net, focus, selectedId);

    this.nodes.setEmphasis({
      selectedId,
      hoveredId,
      level,
      marks: focus ? this.marks(focus) : [],
    });

    const dimmedAreas = focus
      ? new Set(input.areas.filter((a) => !focus.areaIds.has(a.id)).map((a) => a.id))
      : null;
    this.plinths.setEmphasis({
      selectedId: selectedAreaId,
      hoveredId: hoveredAreaId,
      dimmed: dimmedAreas,
    });
    for (const item of this.items.values())
      this.applyModelDim(item.group, !!dimmedAreas?.has(item.area.id));

    for (const area of input.areas) {
      const state: LabelState = {
        selected: area.id === selectedAreaId,
        hovered: area.id === hoveredAreaId,
        dimmed: (level.get(area.id) ?? 1) < 0.9,
      };
      this.ctx.labels.setState(area.id, state);
      this.ctx.labels.setState(`platform:${area.id}`, {
        ...state,
        dimmed: !!dimmedAreas?.has(area.id),
      });
      // Platform captions are transient: hovered, selected or affected areas only.
      this.ctx.labels.setHidden(
        `platform:${area.id}`,
        !input.layers.platform || !(state.selected || state.hovered || focus?.areaIds.has(area.id)),
      );
      this.ctx.labels.setTags(area.id, focus ? this.tagsOf(area.id, focus) : []);
    }
    for (const g of net.groups)
      this.ctx.labels.setState(`group:${g.id}`, {
        selected: false,
        hovered: false,
        dimmed: g.hubs.every((h) => (level.get(h) ?? 1) < 0.9),
      });
    this.syncDeviceLabels(input, net, focus, level);

    const linkKey = `${focus?.alertId ?? ''}|${selectedId ?? ''}|${this.tier}`;
    if (linkKey !== this.linkKey) {
      this.linkKey = linkKey;
      this.buildLinks(input, net, focus, selectedId);
    }

    const tetherKey = `${selectedAreaId ?? ''}|${hoveredAreaId ?? ''}|${input.layers.platform}`;
    if (tetherKey !== this.tetherKey) {
      this.tetherKey = tetherKey;
      this.buildTether(input.layers.platform ? [hoveredAreaId, selectedAreaId] : []);
    }

    const focusKey = focus?.alertId ?? '';
    if (focusKey !== this.focusKey) {
      this.focusKey = focusKey;
      this.ctx.focusCamera(focus ? this.focusBounds(focus) : null);
    }
    if (selectedId !== this.visibleId) {
      this.visibleId = selectedId;
      const p = selectedId ? this.nodes.positionOf(selectedId) : null;
      this.ctx.ensureVisible(p && !focus ? p : null);
    }
  }

  /** Brightness per node: incident focus dims unrelated nodes, a selection softly. */
  private levels(
    input: SceneInput,
    net: SceneNetwork,
    focus: SceneFocus | null,
    selectedId: string | null,
  ): Map<string, number> {
    const level = new Map<string, number>();
    if (focus) {
      for (const a of input.areas) if (!focus.areaIds.has(a.id)) level.set(a.id, NODE.dim.hub);
      for (const d of net.devices) if (!focus.ids.has(d.id)) level.set(d.id, NODE.dim.device);
      return level;
    }
    if (!selectedId) return level;
    const keep = new Set([selectedId, ...net.connected]);
    const device = net.devices.find((d) => d.id === selectedId);
    if (device) keep.add(device.parent);
    else for (const d of net.devices) if (d.parent === selectedId) keep.add(d.id);
    for (const a of input.areas) if (!keep.has(a.id)) level.set(a.id, SELECTION_REST);
    for (const d of net.devices) if (!keep.has(d.id)) level.set(d.id, SELECTION_REST);
    return level;
  }

  /**
   * Incident marks (NETWORK §8): security incidents get threat rings — solid red when confirmed
   * critical, dashed amber when suspected — asset failures a plain ring in their severity colour;
   * detection points come only from the alert's own source. Settled activity does not pulse.
   */
  private marks(focus: SceneFocus): NodeMark[] {
    const t = focus.threat;
    const pulse = !SETTLED.includes(t.lifecycle);
    const color = this.threatColor(focus);
    const marks: NodeMark[] = [...focus.ids]
      .filter((id) => this.nodes.positionOf(id))
      .map((id) => ({
        id,
        kind: t.security ? 'threat' : 'incident',
        color,
        dashed: t.security && !t.confirmed,
        pulse,
      }));
    for (const id of t.detectionIds)
      marks.push({ id, kind: 'detection', color: ACCENT_COLOR, dashed: false, pulse });
    return marks;
  }

  private threatColor(focus: SceneFocus): string {
    const t = focus.threat;
    if (t.security && !t.confirmed) return STATUS_COLOR.warning;
    return t.severity === 'critical' ? STATUS_COLOR.critical : STATUS_COLOR.warning;
  }

  private pathStyle(focus: SceneFocus): PathStyle | null {
    if (!focus.pathKind) return null;
    const t = focus.threat;
    const suspected = t.security && !t.confirmed;
    const color =
      focus.pathKind === 'failed'
        ? PATH_COLOR.failed
        : t.security && t.confirmed && t.severity === 'critical'
          ? STATUS_COLOR.critical
          : PATH_COLOR[focus.pathKind];
    return {
      color,
      animated: !SETTLED.includes(t.lifecycle),
      dash: suspected ? { size: 0.12, gap: 0.12 } : { size: 0.4, gap: 0.06 },
    };
  }

  private tagsOf(id: string, focus: SceneFocus): LabelTag[] {
    const t = focus.threat;
    const tags: LabelTag[] = [];
    if (focus.ids.has(id) || focus.areaIds.has(id)) {
      if (t.security)
        tags.push(
          t.confirmed
            ? {
                text: this.ctx.translate('confidence.confirmed'),
                tone: t.severity === 'critical' ? 'critical' : 'warning',
              }
            : { text: this.ctx.translate('alerts.suspected'), tone: 'warning' },
        );
      if (SETTLED.includes(t.lifecycle) && focus.ids.has(id))
        tags.push({ text: this.ctx.translate(`alertStatus.${t.lifecycle}`), tone: 'neutral' });
    }
    if (t.detectionIds.includes(id))
      tags.push({ text: this.ctx.translate('viz.detectionPoint'), tone: 'accent' });
    return tags;
  }

  /** Device names appear only while selected, hovered, affected or detecting (NETWORK §9). */
  private syncDeviceLabels(
    input: SceneInput,
    net: SceneNetwork,
    focus: SceneFocus | null,
    level: ReadonlyMap<string, number>,
  ): void {
    const { selectedId, hoveredId } = input.emphasis;
    const wanted = new Set<string>();
    const isDevice = (id: string | null): id is string =>
      !!id && !this.nodes.isHub(id) && !!this.nodes.positionOf(id);
    if (isDevice(selectedId)) wanted.add(selectedId);
    if (isDevice(hoveredId)) wanted.add(hoveredId);
    if (focus) {
      for (const id of focus.ids) if (isDevice(id)) wanted.add(id);
      for (const id of focus.threat.detectionIds) if (isDevice(id)) wanted.add(id);
    }
    for (const id of this.deviceLabels) if (!wanted.has(id)) this.ctx.labels.removeLabel(id);
    for (const id of wanted) {
      const device = net.devices.find((d) => d.id === id)!;
      if (!this.deviceLabels.has(id)) {
        const p = this.nodes.positionOf(id)!;
        this.ctx.labels.addLabel({
          id,
          text: device.labelKey ? this.ctx.translate(device.labelKey) : device.label,
          status: device.status,
          anchor: new THREE.Vector3(p[0], p[1] - 0.16, p[2] + 0.05),
          priority: 6 + (statusPriority[device.status] ?? 0),
          variant: 'device',
        });
      } else {
        this.ctx.labels.updateLabel(
          id,
          device.labelKey ? this.ctx.translate(device.labelKey) : device.label,
          device.status,
        );
      }
      this.ctx.labels.setState(id, {
        selected: id === selectedId,
        hovered: id === hoveredId,
        dimmed: (level.get(id) ?? 1) < 0.9,
      });
      this.ctx.labels.setTags(id, focus ? this.tagsOf(id, focus) : []);
    }
    this.deviceLabels = wanted;
  }

  private buildLinks(
    input: SceneInput,
    net: SceneNetwork,
    focus: SceneFocus | null,
    selectedId: string | null,
  ): void {
    const touches = (l: { from: string; to: string }) =>
      !!selectedId && (l.from === selectedId || l.to === selectedId);
    const boost = (l: { from: string; to: string }) =>
      focus || !selectedId ? 1 : touches(l) ? SELECTION_LINK_BOOST : SELECTION_REST;
    const traffic = (state: LinkState): LinkState => (state === 'healthy' ? 'traffic' : state);

    const area = input.links.filter((l) => this.areaCurves.has(l.id));
    const devices = net.deviceLinks.filter((l) => this.deviceCurves.has(l.id));
    const areaDimmed = (l: SceneLink) => !!focus && !focus.connIds.has(l.id);
    const deviceDimmed = (l: SceneDeviceLink) => !!focus && !focus.linkIds.has(l.id);

    const areaSpecs: LinkDrawSpec[] = area.map((l) => ({
      id: l.id,
      state: traffic(l.state),
      points: this.areaCurves.get(l.id)!,
      dimmed: areaDimmed(l),
      boost: boost(l) * depthCue(this.areaCurves.get(l.id)!),
    }));
    const deviceSpecs: LinkDrawSpec[] = devices.map((l) => ({
      id: l.id,
      state: l.state,
      points: this.deviceCurves.get(l.id)!,
      dimmed: deviceDimmed(l),
      boost: boost(l) * depthCue(this.deviceCurves.get(l.id)!),
    }));
    const path = focus
      ? [
          ...area.filter((l) => focus.connIds.has(l.id)).map((l) => this.areaCurves.get(l.id)!),
          ...devices
            .filter((l) => focus.linkIds.has(l.id))
            .map((l) => this.deviceCurves.get(l.id)!),
        ]
      : [];
    this.areaLinks.build(areaSpecs, path, focus ? this.pathStyle(focus) : null);
    this.deviceLinks.build(deviceSpecs, [], null);

    const dims = new Map<string, number>();
    for (const l of area) dims.set(l.id, areaDimmed(l) ? NODE.dim.particle : Math.min(1, boost(l)));
    for (const l of devices)
      dims.set(l.id, deviceDimmed(l) ? NODE.dim.particle : Math.min(1, boost(l)));
    this.particles.build(
      [
        ...area.map((l) => this.areaCurves.get(l.id)!),
        ...devices.map((l) => this.deviceCurves.get(l.id)!),
      ],
      networkParticlePlan(
        area.map((l) => ({ ...l, state: traffic(l.state) })),
        devices,
        { dim: (id) => dims.get(id) ?? 1 },
      ),
      this.time,
    );
  }

  /** Tether from a platform model to its hub on the globe (hover / selection). */
  private buildTether(ids: readonly (string | null)[]): void {
    const s = PLATFORM.modelScale;
    const curves: Vec3[][] = [];
    for (const id of new Set(ids.filter((x): x is string => !!x))) {
      const item = this.items.get(id);
      const hub = this.nodes.positionOf(id);
      if (!item || !hub) continue;
      const a = new THREE.Vector3(item.x * s, item.top * s + 0.15, item.z * s);
      const b = new THREE.Vector3(...hub);
      const c = a
        .clone()
        .lerp(b, 0.5)
        .setY(Math.max(a.y, b.y) * 0.7 + 0.6);
      const curve = new THREE.QuadraticBezierCurve3(a, c, b);
      curves.push(curve.getPoints(32).map((p) => [p.x, p.y, p.z] as Vec3));
    }
    this.tether.build([], curves, curves.length ? { color: ACCENT_COLOR, animated: true } : null);
  }

  private focusBounds(focus: SceneFocus): ContentBounds | null {
    const ids = [...focus.ids, ...focus.areaIds, ...focus.threat.detectionIds];
    const points = ids.map((id) => this.nodes.positionOf(id)).filter((p): p is Vec3 => !!p);
    if (!points.length) return null;
    const pad = 0.7;
    return {
      minX: Math.min(...points.map((p) => p[0])) - pad,
      maxX: Math.max(...points.map((p) => p[0])) + pad,
      minZ: Math.min(...points.map((p) => p[2])) - pad,
      maxZ: Math.max(...points.map((p) => p[2])) + pad,
      minY: Math.min(...points.map((p) => p[1])) - pad - LAYOUT.labelClearance,
      height: Math.max(...points.map((p) => p[1])) + pad,
    };
  }

  private contentBounds(): ContentBounds {
    const s = PLATFORM.modelScale;
    const R = GLOBE.radius * GLOBE.atmosphere.scale;
    let minX = -R;
    let maxX = R;
    let maxZ = R;
    for (const p of this.items.values()) {
      minX = Math.min(minX, (p.x - p.radius) * s);
      maxX = Math.max(maxX, (p.x + p.radius) * s);
      maxZ = Math.max(maxZ, (p.z + p.radius) * s + LAYOUT.labelDepth * s);
    }
    // The globe's silhouette is a circle of radius R: a flat box at z ≈ 0 frames it tightly.
    return { minX, maxX, minZ: -R * 0.2, maxZ, height: GLOBE.centerY + R };
  }

  private proxies(input: SceneInput): THREE.Object3D[] {
    return input.layers.platform
      ? [...this.nodes.proxies, ...this.platformProxies]
      : [...this.nodes.proxies];
  }

  private applyLayers(input: SceneInput): void {
    this.ctx.setGrid(input.layers.grid);
    this.ctx.labels.setVisible(input.layers.labels);
    this.particles.root.visible = input.layers.traffic;
    this.platform.visible = input.layers.platform;
    this.ctx.setProxies(this.proxies(input));
    this.tetherKey = '\u0000';
    this.onEmphasis(input);
    this.ctx.invalidateShadows();
  }

  private applyModelDim(group: THREE.Group, dimmed: boolean): void {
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

  private clear(): void {
    this.ctx.setProxies([]);
    this.ctx.labels.clear();
    this.deviceLabels.clear();
    for (const child of [...this.root.children]) this.root.remove(child);
    for (const child of [...this.platform.children]) this.platform.remove(child);
    this.platformProxies.length = 0;
    this.items.clear();
    this.registry.disposeAll();
  }
}

/**
 * Depth cue of an arc (NETWORK §5): links whose midpoint faces away from the default network
 * camera are drawn fainter, so foreground and background connections separate.
 */
function depthCue(points: readonly Vec3[]): number {
  const mid = points[Math.floor(points.length / 2)];
  if (!mid) return 1;
  const e = (NETWORK_LAYOUT.viewElevationDeg * Math.PI) / 180;
  const n = globeNormal(mid);
  const facing = n[1] * Math.sin(e) + n[2] * Math.cos(e);
  const { back, front } = NETWORK_LINK.depth;
  const t = Math.min(1, Math.max(0, (facing - 0.15) / 0.75));
  return back + (front - back) * t;
}
