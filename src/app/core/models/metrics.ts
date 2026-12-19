export type MetricKey = 'availability' | 'responseMs' | 'cpu' | 'mem' | 'trafficMbps';

/**
 * Metric values: `null` = not measurable (entity unavailable or no reporting members),
 * `undefined` = not reported by the source (data-quality gap).
 */
export type MetricValues = Record<MetricKey, number | null | undefined>;

/** Per-device metric overrides set by scenarios. */
export type MetricOverrides = Record<string, Partial<Record<MetricKey, number>>>;

export type Freshness = 'live' | 'stale' | 'unavailable';

export interface EntityMetrics {
  values: MetricValues;
  /** Metrics relevant for the entity (others are not shown and not reported as missing). */
  keys: MetricKey[];
  freshness: Freshness;
  lastCheckSec: number | null;
  missing: MetricKey[];
  simulated: true;
  /** Areas only: member devices and how many of them report. */
  members?: { total: number; reporting: number };
}

/** Simulated data-quality conditions: stale telemetry (seconds) and unreported metrics. */
export interface DataQuality {
  stale: Record<string, number>;
  missing: Record<string, MetricKey[]>;
}
