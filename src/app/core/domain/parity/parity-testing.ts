/**
 * Test-only helpers for the legacy parity spec. They mirror the capture performed by
 * `tools/parity/extract-legacy-golden.mjs`, replayed through the TypeScript domain.
 */
import { EntityRef, IncidentFocus, MonitoringState, ScenarioId } from '../../models';
import { kpiStatus } from '../kpi-thresholds';
import { RandomSource } from '../mock-data';
import {
  alertsFor,
  connectedIds,
  dependentsOf,
  getAreaOf,
  getEntity,
  resolveFocus,
} from '../monitoring-state';
import { buildScenarioState, focusAlert, resolveScenarioId, selectAsset } from '../simulation';

/** Same generator as the extraction harness. */
export function mulberry32(seed: number): RandomSource {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Same encoding as the extraction harness (undefined, Sets and non-finite numbers preserved). */
export function toSnapshot(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_key, v: unknown) => {
      if (v === undefined) return '$undefined';
      if (v instanceof Set) return { $set: [...v] };
      if (typeof v === 'number' && !Number.isFinite(v)) return `$number:${v}`;
      return v;
    }),
  );
}

/** Inverse of the scalar encodings used for recorded inputs. */
export function fromSnapshotScalar(v: unknown): unknown {
  if (v === '$undefined') return undefined;
  if (typeof v === 'string' && v.startsWith('$number:')) return Number(v.slice('$number:'.length));
  return v;
}

export interface ParityClock {
  seed: number;
  fixedNow: number;
}

const build = (id: string, clock: ParityClock): MonitoringState =>
  buildScenarioState(id, { now: clock.fixedNow, random: mulberry32(clock.seed) });

const entityRef = (e: EntityRef | null) =>
  e ? { kind: e.kind, id: e.item.id, status: e.item.status } : null;

const focusSummary = (f: IncidentFocus | null) =>
  f
    ? {
        alertId: f.alert.id,
        ids: f.ids,
        areaIds: f.areaIds,
        connIds: f.connIds,
        linkIds: f.linkIds,
        pathKind: f.pathKind,
      }
    : null;

export function buildForParity(id: string, clock: ParityClock): MonitoringState {
  return build(id, clock);
}

/** Captures the same views as the legacy harness for one scenario. */
export function captureScenario(scenarioId: ScenarioId, clock: ParityClock) {
  const state = build(scenarioId, clock);
  const ids = [
    ...new Set([...state.assets.map((a) => a.id), ...state.devices.map((d) => d.id)]),
    'unknown-entity',
  ];

  const first = state.alerts[0];
  if (!first) throw new Error(`Scenario ${scenarioId} has no alerts`);

  const selected = focusAlert(selectAsset(state, first.assetIds[0] ?? null), first.id);
  const unknownFocus = focusAlert(selected, 'unknown-alert');
  const cleared = focusAlert(selectAsset(unknownFocus, null), null);
  const reapplied = build(scenarioId, clock);

  return {
    scenarioId: resolveScenarioId(scenarioId),
    state: toSnapshot(state),
    selectors: toSnapshot(
      ids.map((id) => ({
        id,
        entity: entityRef(getEntity(state, id)),
        area: getAreaOf(state, id),
        connected: connectedIds(state, id),
        alerts: alertsFor(state, id).map((a) => a.id),
        dependents: dependentsOf(id),
      })),
    ),
    focus: toSnapshot({
      current: focusSummary(resolveFocus(state)),
      unknownAlert: focusSummary(resolveFocus(state, 'unknown-alert')),
      byAlert: state.alerts.map((a) => ({
        alertId: a.id,
        focus: focusSummary(resolveFocus(state, a.id)),
      })),
    }),
    kpiStatus: {
      kpis: Object.fromEntries(Object.entries(state.kpis).map(([k, v]) => [k, kpiStatus(k, v)])),
      services: state.services.map((s) => ({
        id: s.id,
        status: kpiStatus('availability', s.availability),
      })),
    },
    interaction: toSnapshot({
      afterSelectAndFocus: {
        selectedAssetId: selected.selectedAssetId,
        focusAlertId: selected.focusAlertId,
        focus: focusSummary(resolveFocus(selected)),
        selectedArea: getAreaOf(selected, selected.selectedAssetId as string),
      },
      afterUnknownFocus: {
        focusAlertId: unknownFocus.focusAlertId,
        focus: focusSummary(resolveFocus(unknownFocus)),
      },
      afterClear: { selectedAssetId: cleared.selectedAssetId, focusAlertId: cleared.focusAlertId },
      afterScenarioReapply: {
        selectedAssetId: reapplied.selectedAssetId,
        focusAlertId: reapplied.focusAlertId,
      },
    }),
  };
}

type JsonObject = Record<string, unknown>;

/**
 * Replaces runtime-generated action times (`act-*`) with a placeholder. Only applied when the
 * test runs in a different time zone from the extraction, because the legacy clock is local time.
 */
export function normalizeActionTimes<T>(snapshot: T): T {
  const copy = structuredClone(snapshot) as JsonObject;
  const state = copy['state'] as JsonObject | undefined;
  const actions = state?.['actions'] as JsonObject[] | undefined;
  for (const a of actions ?? []) {
    if (String(a['id']).startsWith('act-')) a['time'] = '<local HH:MM of fixedNow>';
  }
  return copy as T;
}
