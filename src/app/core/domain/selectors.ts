import { Alert, InfrastructureAsset, MonitoringState, OperationalStatus } from '../models';
import { resolveFocus } from './monitoring-state';

/**
 * Read-only views over the derived `MonitoringState` (M3.5 contract additions). They only filter,
 * count or compose fields the domain already derives; statuses, ordering and focus come from
 * `deriveMonitoringState` and `resolveFocus` unchanged.
 */

export interface OpenAlertCounts {
  critical: number;
  warning: number;
  /** Alerts with `healthy` severity (shown as "Info"). */
  info: number;
  unavailable: number;
  total: number;
}

/** Alerts by severity, excluding `resolved` ones. */
export function openAlertCounts(state: MonitoringState): OpenAlertCounts {
  const counts: OpenAlertCounts = { critical: 0, warning: 0, info: 0, unavailable: 0, total: 0 };
  for (const alert of state.alerts) {
    if (alert.status === 'resolved') continue;
    counts[alert.severity === 'healthy' ? 'info' : alert.severity] += 1;
    counts.total += 1;
  }
  return counts;
}

export interface AreaHealthRow {
  asset: InfrastructureAsset;
  status: OperationalStatus;
  /** `null` = not measurable, `undefined` = not reported (as in `MetricValues`). */
  availability: number | null | undefined;
}

/** Infrastructure areas (assets without a parent) with their derived availability. */
export function areaHealthRows(state: MonitoringState): AreaHealthRow[] {
  return state.assets
    .filter((asset) => !asset.parent)
    .map((asset) => {
      const metrics = state.metrics[asset.id];
      return { asset, status: asset.status, availability: metrics ? metrics.values.availability : null };
    });
}

export interface ContextIncident {
  alert: Alert;
  /** `true` when the incident is the focused one; otherwise it is the highest-priority alert. */
  focused: boolean;
}

/**
 * Incident for the context card: the focused incident, otherwise the first non-resolved alert
 * (`alerts` are already ordered most important first).
 */
export function contextIncident(state: MonitoringState): ContextIncident | null {
  const focus = resolveFocus(state);
  if (focus) return { alert: focus.alert, focused: true };
  const alert = state.alerts.find((a) => a.status !== 'resolved');
  return alert ? { alert, focused: false } : null;
}
