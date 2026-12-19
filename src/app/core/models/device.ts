import { OperationalStatus } from './status';

export type DeviceKind =
  | 'edgeRouter'
  | 'coreSwitch'
  | 'torSwitch'
  | 'distSwitch'
  | 'accessSwitch'
  | 'accessPoint'
  | 'branchRouter'
  | 'branchSwitch'
  | 'firewallNode'
  | 'idsSensor'
  | 'vpnGateway'
  | 'branchFirewall'
  | 'rack'
  | 'dbServer'
  | 'appServer'
  | 'systemServer'
  | 'serviceNode';

/** Drives the System Stats counts. */
export type DeviceCategory = 'network' | 'security' | 'server';

/**
 * Monitored system. `parent` is its infrastructure area; `uplinks` are its defined
 * relationships (device or area ids) — the only device links drawn in the topology.
 */
export interface Device {
  id: string;
  label: string;
  /** Racks only. */
  labelKey?: string;
  kind: DeviceKind;
  parent: string;
  uplinks: string[];
  category: DeviceCategory;
  status: OperationalStatus;
}
