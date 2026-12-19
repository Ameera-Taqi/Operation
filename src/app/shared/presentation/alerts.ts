import { AlertCategory } from '../../core/models';

/** Icon tile for an incident, by category. */
export const CATEGORY_ICON: Readonly<Record<AlertCategory, string>> = {
  security: 'shield-exclamation',
  network: 'network',
  server: 'hdd',
  service: 'users',
  database: 'database',
  application: 'apps',
  recovery: 'check-circle',
};
