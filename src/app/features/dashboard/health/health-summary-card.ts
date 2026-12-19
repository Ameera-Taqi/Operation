import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { FormatService, LanguageService } from '../../../core/i18n';
import { MonitoringStore } from '../../../core/state';
import { CardComponent } from '../../../shared/components/card/card';
import { IconComponent } from '../../../shared/components/icon/icon';
import { STATUS_ICON, STATUS_ORDER } from '../../../shared/presentation/icons';

const GAP_DEG = 1.5;

/** Overall health, distribution donut (CSS until the M5 chart), open incidents, availability. */
@Component({
  selector: 'omc-health-summary-card',
  imports: [CardComponent, IconComponent],
  templateUrl: './health-summary-card.html',
  styleUrl: './health-summary-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HealthSummaryCardComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly format = inject(FormatService);
  protected readonly statusIcon = STATUS_ICON;
  protected readonly statuses = STATUS_ORDER;

  /** Conic-gradient ring segments in the fixed status order, from the domain's distribution. */
  protected readonly ring = computed(() => {
    const dist = this.monitoring.distribution();
    const total = STATUS_ORDER.reduce((sum, s) => sum + dist[s], 0);
    if (!total) return 'conic-gradient(rgb(255 255 255 / 0.08) 0 360deg)';
    const shown = STATUS_ORDER.filter((s) => dist[s] > 0);
    const gap = shown.length > 1 ? GAP_DEG : 0;
    let angle = 0;
    const stops: string[] = [];
    for (const status of shown) {
      const sweep = (dist[status] / total) * 360;
      const end = angle + sweep;
      stops.push(`var(--omc-status-${status}) ${angle.toFixed(2)}deg ${(end - gap).toFixed(2)}deg`);
      if (gap) stops.push(`transparent ${(end - gap).toFixed(2)}deg ${end.toFixed(2)}deg`);
      angle = end;
    }
    return `conic-gradient(${stops.join(', ')})`;
  });

  protected readonly ringLabel = computed(() =>
    STATUS_ORDER.map(
      (s) =>
        `${this.i18n.translate('health.' + s)} ${this.format.number(this.monitoring.distribution()[s])}`,
    ).join(this.i18n.translate('list.separator')),
  );
}
