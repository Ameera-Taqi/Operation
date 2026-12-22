import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { alertsFor } from '../../core/domain/monitoring-state';
import { FormatService, LanguageService } from '../../core/i18n';
import { MonitoringStore, UIStore } from '../../core/state';
import { IconComponent } from '../../shared/components/icon/icon';
import { TooltipDirective } from '../../shared/directives/tooltip';
import { TYPE_ICON } from '../../shared/presentation/icons';

/** Quick access to every area (legacy asset rail): same selection path as the scene. */
@Component({
  selector: 'omc-asset-rail',
  imports: [IconComponent, TooltipDirective],
  template: `
    <nav class="rail" [attr.aria-label]="i18n.translate('viz.assetNav')" data-testid="asset-rail">
      <span class="rail-title" [omcTooltip]="i18n.translate('viz.assetNav')">
        <omc-icon name="layers" />
      </span>
      <ul class="rail-list">
        @for (row of rows(); track row.id) {
          <li>
            <button
              type="button"
              class="rail-btn status-{{ row.status }}"
              data-testid="asset"
              [attr.data-asset-id]="row.id"
              [class.is-selected]="row.selected"
              [class.is-dimmed]="row.dimmed"
              [attr.aria-pressed]="row.selected"
              [attr.aria-label]="row.label"
              [omcTooltip]="row.label"
              (click)="ui.openEntity(row.id)"
            >
              <omc-icon [name]="row.icon" [solid]="true" />
              <span class="omc-dot omc-bg-{{ row.status }} badge" aria-hidden="true"></span>
            </button>
          </li>
        }
      </ul>
      <span class="summary" [omcTooltip]="summary().text" [attr.aria-label]="summary().text" role="status">
        <omc-icon name="check-circle" [solid]="true" class="omc-c-healthy" [size]="12" />
        <span class="omc-num" dir="ltr">{{ summary().short }}</span>
      </span>
    </nav>
  `,
  styleUrl: './asset-rail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssetRailComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly ui = inject(UIStore);
  protected readonly i18n = inject(LanguageService);
  private readonly format = inject(FormatService);

  protected readonly rows = computed(() => {
    const focus = this.monitoring.focus();
    const selected = this.monitoring.selectedAreaId();
    const state = this.monitoring.state();
    return this.monitoring.areaHealthRows().map(({ asset, status }) => {
      const open = alertsFor(state, asset.id).filter((a) => a.status !== 'resolved').length;
      const incidents = open
        ? ` — ${this.i18n.translate('viz.openIncidents', { n: this.format.number(open) })}`
        : '';
      return {
        id: asset.id,
        status,
        icon: TYPE_ICON[asset.type],
        selected: asset.id === selected,
        dimmed: focus !== null && !focus.areaIds.has(asset.id) && !focus.ids.has(asset.id),
        label:
          `${this.i18n.translate(asset.labelKey)} — ` +
          `${this.i18n.translate('health.' + status)}${incidents}`,
      };
    });
  });

  protected readonly summary = computed(() => {
    const rows = this.monitoring.areaHealthRows();
    const healthy = this.format.number(rows.filter((r) => r.status === 'healthy').length);
    const total = this.format.number(rows.length);
    return {
      short: `${healthy}/${total}`,
      text: this.i18n.translate('viz.railSummary', { h: healthy, n: total }),
    };
  });
}
