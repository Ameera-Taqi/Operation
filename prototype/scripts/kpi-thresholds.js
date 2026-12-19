/**
 * KPI status thresholds — configurable demonstration values, not production SLAs.
 * Every KPI colour (gauge arc, value, status indicator, tooltip, service bars) is derived here.
 */
import { STATUS } from './mock-data.js';

export const KPI_THRESHOLDS = {
  /** Percent; higher is better. Green ≥ good, amber ≥ warn, red below. */
  availability: { direction: 'higher', good: 99, warn: 95 },
  /** Milliseconds; lower is better. Green ≤ good, amber ≤ warn, red above. */
  responseMs: { direction: 'lower', good: 150, warn: 300, inclusive: true },
  /** Percent; lower is better. Green < good, amber < warn, red at or above. */
  utilization: { direction: 'lower', good: 70, warn: 85, inclusive: false },
};

export const KPI_STATUS_COLOR = {
  [STATUS.HEALTHY]: '#35db65',
  [STATUS.WARNING]: '#ffad32',
  [STATUS.CRITICAL]: '#ff414d',
  [STATUS.UNAVAILABLE]: '#6d8096',
};

/** @returns {'healthy'|'warning'|'critical'|'unavailable'} */
export function kpiStatus(kind, value, thresholds = KPI_THRESHOLDS) {
  const th = thresholds[kind];
  if (!th || value == null || Number.isNaN(value)) return STATUS.UNAVAILABLE;
  if (th.direction === 'higher') {
    if (value >= th.good) return STATUS.HEALTHY;
    if (value >= th.warn) return STATUS.WARNING;
    return STATUS.CRITICAL;
  }
  const within = (limit) => (th.inclusive ? value <= limit : value < limit);
  if (within(th.good)) return STATUS.HEALTHY;
  if (within(th.warn)) return STATUS.WARNING;
  return STATUS.CRITICAL;
}
