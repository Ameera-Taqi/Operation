export type ServiceId = 'erp' | 'docs' | 'email' | 'portal';

/** Critical service with its availability percentage. */
export interface Service {
  id: ServiceId;
  nameKey: string;
  availability: number;
}

/** Recent action entry; `time` is `HH:MM` (local time). */
export interface RecentAction {
  id: string;
  textKey: string;
  time: string;
}

/** Detected attack attempts: current and previous rolling 24-hour windows. */
export interface AttackWindows {
  current24h: number;
  previous24h: number;
}

export interface AttackStats {
  total24h: number;
  previous24h: number;
  /** Rounded percentage change against the previous window. */
  deltaPct: number;
}

/** Perimeter traffic (Mbps), one point per minute. */
export interface TrafficSeries {
  inbound: number[];
  outbound: number[];
}
