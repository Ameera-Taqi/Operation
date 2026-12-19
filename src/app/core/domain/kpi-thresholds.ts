/**
 * KPI status thresholds — configurable demonstration values, not production SLAs (port of
 * `legacy/scripts/kpi-thresholds.js`). Every KPI status is derived here.
 */
import { KpiKind, KpiThresholds, OperationalStatus, STATUS } from '../models';

export const KPI_THRESHOLDS: KpiThresholds = {
  /** Percent; higher is better. Green ≥ good, amber ≥ warn, red below. */
  availability: { direction: 'higher', good: 99, warn: 95 },
  /** Milliseconds; lower is better. Green ≤ good, amber ≤ warn, red above. */
  responseMs: { direction: 'lower', good: 150, warn: 300, inclusive: true },
  /** Percent; lower is better. Green < good, amber < warn, red at or above. */
  utilization: { direction: 'lower', good: 70, warn: 85, inclusive: false },
};

/** Status colours used by the legacy KPI gauges, values and service bars. */
export const KPI_STATUS_COLOR: Record<OperationalStatus, string> = {
  [STATUS.HEALTHY]: '#35db65',
  [STATUS.WARNING]: '#ffad32',
  [STATUS.CRITICAL]: '#ff414d',
  [STATUS.UNAVAILABLE]: '#6d8096',
};

/** Unknown kinds and missing or NaN values are `unavailable`. */
export function kpiStatus(
  kind: KpiKind | string,
  value: number | null | undefined,
  thresholds: Partial<Record<string, KpiThresholds[KpiKind]>> = KPI_THRESHOLDS,
): OperationalStatus {
  const th = thresholds[kind];
  if (!th || value == null || Number.isNaN(value)) return STATUS.UNAVAILABLE;
  if (th.direction === 'higher') {
    if (value >= th.good) return STATUS.HEALTHY;
    if (value >= th.warn) return STATUS.WARNING;
    return STATUS.CRITICAL;
  }
  const within = (limit: number): boolean => (th.inclusive ? value <= limit : value < limit);
  if (within(th.good)) return STATUS.HEALTHY;
  if (within(th.warn)) return STATUS.WARNING;
  return STATUS.CRITICAL;
}
