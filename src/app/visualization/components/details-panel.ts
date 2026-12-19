import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import {
  alertsFor,
  connectedIds,
  dependentsOf,
  getAreaOf,
  getEntity,
  resolveFocus,
} from '../../core/domain';
import { FormatService, LanguageService } from '../../core/i18n';
import { MetricKey, OperationalStatus } from '../../core/models';
import { MonitoringStore, UIStore } from '../../core/state';
import { IconComponent } from '../../shared/components/icon/icon';
import { SeverityBadgeComponent } from '../../shared/components/severity-badge/severity-badge';
import { StatusIndicatorComponent } from '../../shared/components/status-indicator/status-indicator';
import { entityName, entityType } from '../../shared/presentation/entity';
import { STATUS_ICON, entityIcon } from '../../shared/presentation/icons';

const PATH_NOTE = {
  observed: 'incident.pathObserved',
  failed: 'incident.pathFailed',
  degraded: 'incident.pathDegraded',
} as const;

interface Chip {
  id: string;
  name: string;
  status: OperationalStatus;
}

/** Asset and incident details (legacy `openAssetDetails` / `openIncidentDetails`), read-only. */
@Component({
  selector: 'omc-details-panel',
  imports: [
    NgTemplateOutlet,
    IconComponent,
    SeverityBadgeComponent,
    StatusIndicatorComponent,
  ],
  templateUrl: './details-panel.html',
  styleUrl: './details-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetailsPanelComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly ui = inject(UIStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly format = inject(FormatService);

  private readonly t = (key: string, params?: Record<string, string>) => this.i18n.translate(key, params);

  protected readonly asset = computed(() => {
    if (this.ui.panel() !== 'asset') return null;
    const entity = this.monitoring.selectedEntity();
    if (!entity) return null;
    const state = this.monitoring.state();
    const { item } = entity;
    const area = entity.kind === 'device' ? item.parent : null;
    const metrics = state.metrics[item.id] ?? null;
    const tool =
      entity.kind === 'asset' ? entity.item.adminTool : (state.assets.find((a) => a.id === area)?.adminTool ?? null);
    const category =
      entity.kind === 'asset' ? this.t(`type.${entity.item.type}`) : this.t(`category.${entity.item.category}`);
    const type = entityType(entity, this.t);
    return {
      id: item.id,
      name: entityName(state, item.id, this.t),
      type,
      icon: entityIcon(entity),
      status: item.status,
      code: entity.kind === 'asset' ? entity.item.id.toUpperCase() : entity.item.label,
      category: category !== type ? category : null,
      area: area ? entityName(state, area, this.t) : null,
      metrics,
      members: metrics?.members
        ? this.t('details.membersOf', {
            a: this.format.number(metrics.members.reporting),
            b: this.format.number(metrics.members.total),
          })
        : null,
      connected: this.chips(connectedIds(state, item.id).filter((id) => getEntity(state, id)), 8),
      dependents: entity.kind === 'asset' ? this.chips([...dependentsOf(item.id)], 8) : null,
      related: alertsFor(state, item.id),
      tool,
    };
  });

  protected readonly incident = computed(() => {
    if (this.ui.panel() !== 'incident') return null;
    const state = this.monitoring.state();
    const focus = resolveFocus(state);
    if (!focus) return null;
    const { alert } = focus;
    const toolArea = getAreaOf(state, alert.tool);
    const path = alert.pathConnIds
      .map((id) => state.links.find((l) => l.id === id))
      .filter((l) => l !== undefined)
      .map((l) => ({ id: l.id, from: entityName(state, l.from, this.t), to: entityName(state, l.to, this.t) }));
    return {
      alert,
      detected: this.format.time(alert.detectedAt),
      assets: this.chips(alert.assetIds, 10),
      path,
      pathNote: path.length ? (focus.pathKind ? PATH_NOTE[focus.pathKind] : null) : 'incident.noPath',
      tool: state.assets.find((a) => a.id === toolArea)?.adminTool ?? null,
    };
  });

  protected readonly header = computed(() => {
    const asset = this.asset();
    if (asset) return { title: asset.name, subtitle: asset.type, icon: asset.icon, status: asset.status };
    const incident = this.incident();
    if (incident) {
      const { severity, titleKey } = incident.alert;
      return { title: this.t(titleKey), subtitle: null, icon: STATUS_ICON[severity], status: severity };
    }
    return null;
  });

  /** Legacy `metricValue` text; `null` / `undefined` are rendered as flags by the template. */
  protected metricText(key: MetricKey, value: number): string {
    if (key === 'availability' || key === 'cpu' || key === 'mem') return this.format.percent(value);
    if (key === 'responseMs') return `${this.format.number(value)} ${this.t('unit.ms')}`;
    return `${this.format.number(value)} ${this.t('unit.mbps')}`;
  }

  /** Legacy `evidenceValue`: `@min:` / `@sec:` units, `@key` translated, otherwise verbatim. */
  protected evidenceText(value: string): string {
    if (!value.startsWith('@')) return value;
    if (value.startsWith('@min:')) return this.format.minutes(value.slice(5));
    if (value.startsWith('@sec:')) return this.format.seconds(value.slice(5));
    return this.t(value.slice(1));
  }

  private chips(ids: readonly string[], limit: number): { items: Chip[]; more: string | null } {
    const state = this.monitoring.state();
    const items = ids.slice(0, limit).map((id) => ({
      id,
      name: entityName(state, id, this.t),
      status: getEntity(state, id)?.item.status ?? 'healthy',
    }));
    const rest = ids.length - items.length;
    return { items, more: rest > 0 ? this.t('details.more', { n: this.format.number(rest) }) : null };
  }
}
