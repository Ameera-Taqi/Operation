export type KpiKind = 'availability' | 'responseMs' | 'utilization';

/**
 * Demonstration threshold, not a production SLA. `higher`: green ≥ good, amber ≥ warn.
 * `lower`: green ≤ / < good and amber ≤ / < warn depending on `inclusive`.
 */
export interface KpiThreshold {
  direction: 'higher' | 'lower';
  good: number;
  warn: number;
  inclusive?: boolean;
}

export type KpiThresholds = Record<KpiKind, KpiThreshold>;

export interface Kpis {
  /** Mean service availability, one decimal. */
  availability: number;
  /** Application response time reported by APM (ms). */
  responseMs: number;
  /** Mean CPU of reporting servers; `null` when none report. */
  utilization: number | null;
}
