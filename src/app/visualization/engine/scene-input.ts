import type {
  AssetType,
  ConnectionKind,
  IncidentFocus,
  MonitoringState,
  OperationalStatus,
  PathKind,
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
  /** Domain floor position (x, z); the scene applies its own spread. */
  readonly x: number;
  readonly z: number;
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
  readonly ids: ReadonlySet<string>;
  readonly areaIds: ReadonlySet<string>;
  readonly connIds: ReadonlySet<string>;
  readonly pathKind: PathKind | null | undefined;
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
            ids: focus.ids,
            areaIds: focus.areaIds,
            connIds: focus.connIds,
            pathKind: focus.pathKind,
          }
        : null,
    },
    layers: ui.layers,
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
  const structure =
    !sameIds(prev.areas, next.areas) ||
    !sameIds(prev.links, next.links) ||
    prev.areas.some((a, i) => a.x !== next.areas[i]!.x || a.z !== next.areas[i]!.z);
  const status =
    structure ||
    prev.areas.some((a, i) => a.status !== next.areas[i]!.status) ||
    prev.links.some((l, i) => l.state !== next.links[i]!.state);
  const e1 = prev.emphasis;
  const e2 = next.emphasis;
  const emphasis =
    e1.selectedId !== e2.selectedId || e1.hoveredId !== e2.hoveredId || e1.focus !== e2.focus;
  const layers = (Object.keys(next.layers) as (keyof SceneLayers)[]).some(
    (k) => prev.layers[k] !== next.layers[k],
  );
  return { structure, status, emphasis, layers, mode: prev.mode !== next.mode };
}
