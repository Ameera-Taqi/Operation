/**
 * Interface icons — Flaticon UIcons (regular-rounded for chrome, solid-rounded for emphasis).
 * Served locally from vendor/uicons; icons are decorative (aria-hidden), text always carries the meaning.
 */

/** Infrastructure area types (mock-data ASSETS[].type). */
export const TYPE_ICON = {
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

/** Topology device kinds (device.kind). */
export const DEVICE_ICON = {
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

export const STATUS_ICON = {
  healthy: 'check-circle',
  warning: 'triangle-warning',
  critical: 'octagon-exclamation',
  unavailable: 'circle-dashed',
};

export function icon(name, { solid = false, cls = '' } = {}) {
  return `<i class="fi fi-${solid ? 'sr' : 'rr'}-${name}${cls ? ` ${cls}` : ''}" aria-hidden="true"></i>`;
}

/** Icon name for an asset (has `type`) or a topology device (has `kind`). */
export function iconNameFor(item) {
  if (!item) return 'cube';
  return (item.kind && DEVICE_ICON[item.kind]) || TYPE_ICON[item.type] || 'cube';
}
