import { NETWORK_GROUPS } from '../../core/domain/mock-data';
import { alertsFor } from '../../core/domain/monitoring-state';
import type {
  AlertStatus,
  AssetType,
  ConnectionKind,
  DeviceKind,
  IncidentFocus,
  MonitoringState,
  OperationalStatus,
  PathKind,
  Severity,
} from '../../core/models';
import type { SceneLayers, VisualizationMode } from '../../core/state/ui-state';
import { LIBRARY_ID, type LibraryId } from './config/asset-library';

/** One infrastructure area as the scene draws it. */
export interface SceneArea {
  readonly id: string;
  readonly type: AssetType;
  /** `null` when the type has no library model (procedural fallback). */
  readonly libraryId: LibraryId | null;
  readonly labelKey: string;
  readonly status: OperationalStatus;
  /**
   * Open (not resolved) alerts on the area or its children, independent of `status`: a healthy
   * area may still carry an incident on one of its devices.
   */
  readonly incidents: SceneIncidents;
  /** Domain floor position (x, z); the scene applies its own spread. */
  readonly x: number;
  readonly z: number;
}

export interface SceneIncidents {
  readonly count: number;
  /** Highest severity among the open alerts; `null` without any. */
  readonly severity: Severity | null;
}

const SEVERITY_RANK: Record<Severity, number> = {
  healthy: 0,
  warning: 1,
  critical: 2,
  unavailable: 3,
};

/** Open alerts per area (domain `alertsFor`, resolved notices excluded). */
export function areaIncidents(state: MonitoringState, areaId: string): SceneIncidents {
  const open = alertsFor(state, areaId).filter((a) => a.status !== 'resolved');
  let severity: Severity | null = null;
  for (const a of open)
    if (!severity || SEVERITY_RANK[a.severity] > SEVERITY_RANK[severity]) severity = a.severity;
  return { count: open.length, severity };
}

/** Link colour class (legacy `infrastructure-view.js` `_linkState`). */
export type LinkState = 'healthy' | 'traffic' | 'warning' | 'critical' | 'unavailable';

export interface SceneLink {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly kind: ConnectionKind;
  readonly state: LinkState;
}

export interface SceneFocus {
  readonly alertId: string;
  readonly ids: ReadonlySet<string>;
  readonly areaIds: ReadonlySet<string>;
  readonly connIds: ReadonlySet<string>;
  /** Reported path relationships at area and device level. */
  readonly linkIds: ReadonlySet<string>;
  readonly pathKind: PathKind | null | undefined;
  readonly threat: SceneThreat;
}

/** Facts of the focused incident that the network view shows (NETWORK §8). */
export interface SceneThreat {
  readonly security: boolean;
  readonly severity: Severity;
  /** Only `confidence: 'confirmed'` is confirmed; everything else is suspected. */
  readonly confirmed: boolean;
  readonly lifecycle: AlertStatus;
  /** Affected entities that reported the detection (from the alert's own source). */
  readonly detectionIds: readonly string[];
}

/** Monitored system as a network node (NETWORK §4). */
export interface SceneDevice {
  readonly id: string;
  readonly label: string;
  readonly labelKey: string | undefined;
  readonly kind: DeviceKind;
  /** Infrastructure area (hub). */
  readonly parent: string;
  readonly uplinks: readonly string[];
  readonly status: OperationalStatus;
}

export interface SceneDeviceLink {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly state: LinkState;
}

export interface SceneGroup {
  readonly id: string;
  readonly labelKey: string;
  readonly hubs: readonly string[];
}

/** Live Network Topology data; `null` in the Infrastructure view. */
export interface SceneNetwork {
  readonly groups: readonly SceneGroup[];
  readonly devices: readonly SceneDevice[];
  readonly deviceLinks: readonly SceneDeviceLink[];
  /** Entities directly connected to the selection through defined relationships. */
  readonly connected: ReadonlySet<string>;
}

export interface SceneEmphasis {
  readonly selectedId: string | null;
  readonly hoveredId: string | null;
  /** Area drawn as selected / hovered: racks and devices resolve to their parent area. */
  readonly selectedAreaId: string | null;
  readonly hoveredAreaId: string | null;
  readonly focus: SceneFocus | null;
}

/** Everything a scene controller needs; the engine never reads stores (THREEJS §2). */
export interface SceneInput {
  readonly mode: VisualizationMode;
  readonly areas: readonly SceneArea[];
  readonly links: readonly SceneLink[];
  readonly emphasis: SceneEmphasis;
  readonly layers: SceneLayers;
  readonly network: SceneNetwork | null;
}

export interface SceneUiInput {
  readonly vizMode: VisualizationMode;
  readonly hoveredId: string | null;
  readonly layers: SceneLayers;
}

/** Legacy link state: unavailable > critical > warning > abnormal > traffic kinds > healthy. */
export function linkState(conn: {
  status: OperationalStatus;
  kind: ConnectionKind;
  abnormal?: boolean;
  disconnected?: boolean;
}): LinkState {
  if (conn.disconnected || conn.status === 'unavailable') return 'unavailable';
  if (conn.status === 'critical') return 'critical';
  if (conn.status === 'warning') return 'warning';
  if (conn.abnormal) return 'critical';
  if (conn.kind === 'edge' || conn.kind === 'security' || conn.kind === 'data') return 'traffic';
  return 'healthy';
}

/** Legacy topology link state: healthy device links carry the traffic colour. */
export function deviceLinkState(link: {
  status: OperationalStatus;
  disconnected?: boolean;
}): LinkState {
  if (link.disconnected || link.status === 'unavailable') return 'unavailable';
  if (link.status === 'critical') return 'critical';
  if (link.status === 'warning') return 'warning';
  return 'traffic';
}

/**
 * Detection sources whose sensors are monitored devices of one area. Other sources (database,
 * server, application and synthetic monitoring, NMS) are not drawn entities, so they mark nothing.
 */
const DETECTION_SOURCE_AREA: Readonly<Record<string, string>> = {
  'source.firewall': 'firewall',
  'source.ids': 'ids-ips',
};

/**
 * Affected entities that belong to the alert's detection source: its devices when the alert
 * names any, otherwise the source area itself if affected. Never inferred beyond the alert.
 */
export function detectionPoints(
  alert: { sourceKey: string; assetIds: readonly string[] },
  parentOf: (id: string) => string | undefined,
): string[] {
  const area = DETECTION_SOURCE_AREA[alert.sourceKey];
  if (!area) return [];
  const devices = alert.assetIds.filter((id) => parentOf(id) === area);
  if (devices.length) return devices;
  return alert.assetIds.includes(area) ? [area] : [];
}

function mapNetwork(state: MonitoringState): SceneNetwork {
  const selected = state.selectedAssetId;
  const connected = new Set<string>();
  const deviceLinks: SceneDeviceLink[] = [];
  for (const l of state.links) {
    if (selected) {
      if (l.from === selected) connected.add(l.to);
      else if (l.to === selected) connected.add(l.from);
    }
    if (l.level === 'device')
      deviceLinks.push({ id: l.id, from: l.from, to: l.to, state: deviceLinkState(l) });
  }
  return {
    groups: NETWORK_GROUPS,
    devices: state.devices.map((d) => ({
      id: d.id,
      label: d.label,
      labelKey: d.labelKey,
      kind: d.kind,
      parent: d.parent,
      uplinks: d.uplinks,
      status: d.status,
    })),
    deviceLinks,
    connected,
  };
}

/**
 * Presentation mapping only (COMPONENT-ARCHITECTURE `SceneInputMapper`): areas are assets without
 * a parent; connections to a child asset (rack) attach to its parent area, as in the legacy view;
 * only defined connections between drawn areas are kept. Statuses and focus come from the domain.
 */
export function mapSceneInput(
  state: MonitoringState,
  ui: SceneUiInput,
  focus: IncidentFocus | null,
): SceneInput {
  const areas: SceneArea[] = state.assets
    .filter((a) => !a.parent)
    .map((a) => ({
      id: a.id,
      type: a.type,
      libraryId: LIBRARY_ID[a.type] ?? null,
      labelKey: a.labelKey,
      status: a.status,
      incidents: areaIncidents(state, a.id),
      x: a.position.x,
      z: a.position.z,
    }));
  const drawn = new Set(areas.map((a) => a.id));
  const parentOf = new Map(state.assets.filter((a) => a.parent).map((a) => [a.id, a.parent!]));
  const areaOf = (id: string) => parentOf.get(id) ?? id;
  const devices = new Map(state.devices.map((d) => [d.id, d.parent]));
  const drawnAreaOf = (id: string | null): string | null => {
    if (!id) return null;
    const area = areaOf(devices.get(id) ?? id);
    return drawn.has(area) ? area : null;
  };

  const links: SceneLink[] = [];
  for (const conn of state.connections) {
    const from = areaOf(conn.from);
    const to = areaOf(conn.to);
    if (from === to || !drawn.has(from) || !drawn.has(to)) continue;
    links.push({ id: conn.id, from, to, kind: conn.kind, state: linkState(conn) });
  }

  return {
    mode: ui.vizMode,
    areas,
    links,
    emphasis: {
      selectedId: state.selectedAssetId,
      hoveredId: ui.hoveredId,
      selectedAreaId: drawnAreaOf(state.selectedAssetId),
      hoveredAreaId: drawnAreaOf(ui.hoveredId),
      focus: focus
        ? {
            alertId: focus.alert.id,
            ids: focus.ids,
            areaIds: focus.areaIds,
            connIds: focus.connIds,
            linkIds: focus.linkIds,
            pathKind: focus.pathKind,
            threat: {
              security: focus.alert.category === 'security',
              severity: focus.alert.severity,
              confirmed: focus.alert.confidence === 'confirmed',
              lifecycle: focus.alert.status,
              detectionIds: detectionPoints(focus.alert, (id) => devices.get(id)),
            },
          }
        : null,
    },
    layers: ui.layers,
    network: ui.vizMode === 'topology' ? mapNetwork(state) : null,
  };
}

/** What changed between two inputs, so controllers update incrementally (THREEJS §2). */
export interface SceneChange {
  readonly structure: boolean;
  readonly status: boolean;
  readonly emphasis: boolean;
  readonly layers: boolean;
  readonly mode: boolean;
}

export function diffSceneInput(prev: SceneInput | null, next: SceneInput): SceneChange {
  if (!prev) return { structure: true, status: true, emphasis: true, layers: true, mode: true };
  const sameIds = (a: readonly { id: string }[], b: readonly { id: string }[]) =>
    a.length === b.length && a.every((x, i) => x.id === b[i]!.id);
  const n1 = prev.network;
  const n2 = next.network;
  const structure =
    !sameIds(prev.areas, next.areas) ||
    !sameIds(prev.links, next.links) ||
    prev.areas.some((a, i) => a.x !== next.areas[i]!.x || a.z !== next.areas[i]!.z) ||
    !n1 !== !n2 ||
    (!!n1 &&
      !!n2 &&
      (!sameIds(n1.devices, n2.devices) || !sameIds(n1.deviceLinks, n2.deviceLinks)));
  const status =
    structure ||
    prev.areas.some(
      (a, i) =>
        a.status !== next.areas[i]!.status ||
        a.incidents.count !== next.areas[i]!.incidents.count ||
        a.incidents.severity !== next.areas[i]!.incidents.severity,
    ) ||
    prev.links.some((l, i) => l.state !== next.links[i]!.state) ||
    (!!n1 &&
      !!n2 &&
      (n1.devices.some((d, i) => d.status !== n2.devices[i]!.status) ||
        n1.deviceLinks.some((l, i) => l.state !== n2.deviceLinks[i]!.state)));
  const e1 = prev.emphasis;
  const e2 = next.emphasis;
  const emphasis =
    e1.selectedId !== e2.selectedId ||
    e1.hoveredId !== e2.hoveredId ||
    (e1.focus?.alertId ?? null) !== (e2.focus?.alertId ?? null);
  const layers = (Object.keys(next.layers) as (keyof SceneLayers)[]).some(
    (k) => prev.layers[k] !== next.layers[k],
  );
  return { structure, status, emphasis, layers, mode: prev.mode !== next.mode };
}
