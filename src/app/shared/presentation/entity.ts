import { getEntity } from '../../core/domain';
import { EntityRef, MonitoringState } from '../../core/models';

type Translate = (key: string, params?: Record<string, string>) => string;

/** Display name: translated area label or the device label; unknown ids as-is (legacy `entityName`). */
export function entityName(state: MonitoringState, id: string, t: Translate): string {
  const entity = getEntity(state, id);
  if (!entity) return id;
  return entity.kind === 'asset' ? t(entity.item.labelKey) : entity.item.label;
}

/** Area type or device kind (legacy `entityType`). */
export function entityType(entity: EntityRef, t: Translate): string {
  return entity.kind === 'asset' ? t(`type.${entity.item.type}`) : t(`device.${entity.item.kind}`);
}
