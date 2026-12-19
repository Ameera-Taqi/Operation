/** Operational status shared by assets, devices, links, KPIs and alert severity (legacy `STATUS`). */
export const STATUS = {
  HEALTHY: 'healthy',
  WARNING: 'warning',
  CRITICAL: 'critical',
  UNAVAILABLE: 'unavailable',
} as const;

export type OperationalStatus = (typeof STATUS)[keyof typeof STATUS];

/** Alert severity uses the operational status values (`healthy` marks a recovery notice). */
export type Severity = OperationalStatus;
