import { AssetType, DeviceKind, EntityRef, OperationalStatus, Severity } from '../../core/models';

/** Flaticon UIcons names (legacy `icons.js`); rendered by `IconComponent`. */
export const TYPE_ICON: Readonly<Record<AssetType | 'node', string>> = {
  datacenter: 'hdd',
  server: 'hdd',
  cloud: 'globe',
  firewall: 'block-brick',
  security: 'radar',
  vpn: 'shield-keyhole',
  system: 'microchip',
  database: 'database',
  application: 'apps',
  service: 'users',
  network: 'network',
  branch: 'building',
  node: 'cube',
};

export const DEVICE_ICON: Readonly<Record<DeviceKind, string>> = {
  accessPoint: 'wifi',
  accessSwitch: 'ethernet',
  branchSwitch: 'ethernet',
  distSwitch: 'ethernet',
  coreSwitch: 'ethernet',
  torSwitch: 'ethernet',
  edgeRouter: 'router',
  branchRouter: 'router',
  appServer: 'apps',
  dbServer: 'database',
  systemServer: 'microchip',
  serviceNode: 'users',
  rack: 'hdd',
  branchFirewall: 'block-brick',
  firewallNode: 'block-brick',
  idsSensor: 'radar',
  vpnGateway: 'shield-keyhole',
};

export const STATUS_ICON: Readonly<Record<OperationalStatus, string>> = {
  healthy: 'check-circle',
  warning: 'triangle-warning',
  critical: 'octagon-exclamation',
  unavailable: 'circle-dashed',
};

export const STATUS_ORDER: readonly OperationalStatus[] = [
  'healthy',
  'warning',
  'critical',
  'unavailable',
];

export function entityIcon(entity: EntityRef): string {
  return entity.kind === 'asset' ? TYPE_ICON[entity.item.type] : DEVICE_ICON[entity.item.kind];
}

/** Badge variant for an incident severity; `healthy` severity is an info / recovery notice. */
export function severityVariant(severity: Severity): OperationalStatus | 'info' {
  return severity === 'healthy' ? 'info' : severity;
}
