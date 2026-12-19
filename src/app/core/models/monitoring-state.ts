import { Alert, PathKind, RawAlert } from './alert';
import { Device } from './device';
import { Connection, InfrastructureAsset } from './infrastructure';
import { Kpis } from './kpi';
import { EntityMetrics, MetricOverrides } from './metrics';
import { AttackStats, AttackWindows, RecentAction, Service, TrafficSeries } from './operations';
import { OperationalStatus } from './status';

/** Selection and incident focus (`null` = nothing selected / no focus). */
export interface SelectionState {
  selectedAssetId: string | null;
  focusAlertId: string | null;
}

/** Raw facts supplied by a provider; everything else is derived. */
export interface RawMonitoringState extends SelectionState {
  assets: InfrastructureAsset[];
  connections: Connection[];
  devices: Device[];
  alerts: RawAlert[];
  actions: RecentAction[];
  services: Service[];
  responseMs: number;
  attackWindows: AttackWindows;
  traffic: TrafficSeries;
  /** Hourly share (0.08–1) of the current 24-hour window. */
  attackBars: number[];
  metricOverrides: MetricOverrides;
  /** Epoch ms; set when a scenario state is built. */
  scenarioStartedAt?: number;
}

export interface SystemCounts {
  totalSystems: number;
  networkDevices: number;
  securityDevices: number;
  servers: number;
}

export type StatusDistribution = Record<OperationalStatus, number>;

/** Area relationship as a topology link. */
export interface AreaLink extends Connection {
  level: 'area';
}

/** Device uplink as a topology link. */
export interface DeviceLink {
  id: string;
  from: string;
  to: string;
  kind: 'peer' | 'uplink';
  status: OperationalStatus;
  disconnected: boolean;
  level: 'device';
}

export type Link = AreaLink | DeviceLink;

/** Monitoring state after derivation — the single source of truth for the UI. */
export interface MonitoringState extends Omit<RawMonitoringState, 'alerts'> {
  /** Most important first. */
  alerts: Alert[];
  systemCounts: SystemCounts;
  distribution: StatusDistribution;
  /** Rounded shares that always total exactly 100 (0 each when there are no devices). */
  distributionPct: StatusDistribution;
  healthPct: number;
  /** Keyed by device id and area id; `null` for areas without member devices. */
  metrics: Record<string, EntityMetrics | null>;
  overallHealth: OperationalStatus;
  kpis: Kpis;
  attackStats: AttackStats;
  links: Link[];
  /** Epoch ms of the derivation. */
  generatedAt: number;
}

export type EntityRef =
  { kind: 'asset'; item: InfrastructureAsset } | { kind: 'device'; item: Device };

/** Entities and relationships emphasised for an incident. */
export interface IncidentFocus {
  alert: Alert;
  ids: Set<string>;
  areaIds: Set<string>;
  /** Area-level relationships of the reported path. */
  connIds: Set<string>;
  /** All reported path relationships (area and device level). */
  linkIds: Set<string>;
  /** `null` when the source reported no path. */
  pathKind: PathKind | null | undefined;
}
