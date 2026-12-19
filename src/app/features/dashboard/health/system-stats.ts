import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { FormatService, LanguageService } from '../../../core/i18n';
import { MonitoringStore } from '../../../core/state';
import { IconComponent } from '../../../shared/components/icon/icon';
import { TooltipDirective } from '../../../shared/directives/tooltip';

/** Total, network and security systems (`systemCounts`). */
@Component({
  selector: 'omc-system-stats',
  imports: [IconComponent, TooltipDirective],
  template: `
    <h2 class="omc-sr-only">{{ i18n.translate('stats.title') }}</h2>
    <dl class="stats" data-testid="system-stats" [omcTooltip]="i18n.translate('stats.help')">
      @for (tile of tiles(); track tile.key) {
        <div class="tile" [attr.data-stat]="tile.key">
          <dt>{{ i18n.translate(tile.label) }}</dt>
          <dd>
            <span class="omc-num" [attr.data-testid]="'stat-' + tile.key">{{ format.number(tile.value) }}</span>
            <omc-icon class="icon" [name]="tile.icon" />
          </dd>
        </div>
      }
    </dl>
  `,
  styles: `
    :host {
      display: block;
      min-height: 0;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--omc-space-4);
      height: 100%;
    }
    .tile {
      display: flex;
      flex-direction: column-reverse;
      justify-content: center;
      min-width: 0;
      padding: var(--omc-space-2) var(--omc-space-5);
      border: 1px solid var(--omc-border-default);
      border-radius: var(--omc-radius-md);
      background: linear-gradient(180deg, rgb(39 197 255 / 0.06), transparent 70%), var(--omc-surface-1);
      box-shadow: var(--omc-elevation-1);
    }
    dd {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--omc-space-2);
      color: var(--omc-text-primary);
      font-size: var(--omc-fs-metric);
      font-weight: 600;
      line-height: 1.2;
    }
    .icon {
      color: var(--omc-accent);
      font-size: calc(16px * var(--omc-ui-scale));
    }
    dt {
      color: var(--omc-text-muted);
      font-size: var(--omc-fs-caption);
      line-height: calc(1.25 * var(--omc-lh-factor));
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      overflow: hidden;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SystemStatsComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly format = inject(FormatService);

  protected readonly tiles = computed(() => {
    const counts = this.monitoring.systemCounts();
    return [
      { key: 'total', label: 'stats.total', icon: 'hdd', value: counts.totalSystems },
      { key: 'network', label: 'stats.network', icon: 'network', value: counts.networkDevices },
      { key: 'security', label: 'stats.security', icon: 'shield-check', value: counts.securityDevices },
    ];
  });
}
