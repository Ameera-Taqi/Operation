import { OperationalStatus } from './status';

export type AssetType =
  | 'datacenter'
  | 'server'
  | 'cloud'
  | 'firewall'
  | 'security'
  | 'vpn'
  | 'system'
  | 'database'
  | 'application'
  | 'service'
  | 'network'
  | 'branch';

export interface Position3D {
  x: number;
  y: number;
  z: number;
}

/**
 * Infrastructure area (or rack, `type: 'server'`, which is also a monitored device).
 * `adminTool` is a placeholder link to the specialised administration tool.
 */
export interface InfrastructureAsset {
  id: string;
  type: AssetType;
  labelKey: string;
  parent?: string;
  position: Position3D;
  status: OperationalStatus;
  adminTool: string | null;
}

export type ConnectionKind = 'edge' | 'security' | 'vpn' | 'internal' | 'data' | 'service' | 'wan';

/** Defined relationship between areas; direction is the traffic / dependency flow. */
export interface Connection {
  id: string;
  from: string;
  to: string;
  kind: ConnectionKind;
  status: OperationalStatus;
  /** Set by scenarios only. */
  abnormal?: boolean;
  /** Set by scenarios only. */
  disconnected?: boolean;
}

/** Asset → assets that depend on it. */
export type DependencyMap = Readonly<Record<string, readonly string[]>>;

export type NetworkGroupId = 'edge' | 'security' | 'datacenter' | 'apps' | 'campus' | 'wan';

/** Topology identification zone. */
export interface NetworkGroup {
  id: NetworkGroupId;
  labelKey: string;
  hubs: string[];
}
