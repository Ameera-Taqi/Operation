import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { FormatService, LanguageService } from '../../../core/i18n';
import { MonitoringStore } from '../../../core/state';
import { ChartDirective } from '../../../shared/charts/chart.directive';
import { CardComponent } from '../../../shared/components/card/card';
import { IconComponent } from '../../../shared/components/icon/icon';
import { STATUS_ICON, STATUS_ORDER } from '../../../shared/presentation/icons';
import { distributionChart } from '../analytics/chart-options';
import { injectChartText } from '../analytics/chart-text';

/** Overall health, distribution donut, open incidents, availability. */
@Component({
  selector: 'omc-health-summary-card',
  imports: [CardComponent, IconComponent, ChartDirective],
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
  private readonly text = injectChartText();

  /** Donut segments in the fixed status order, from the domain's distribution. */
  protected readonly ring = computed(() =>
    distributionChart(this.monitoring.distribution(), this.monitoring.distributionPct(), this.text()),
  );

  protected readonly ringLabel = computed(() =>
    STATUS_ORDER.map(
      (s) =>
        `${this.i18n.translate('health.' + s)} ${this.format.number(this.monitoring.distribution()[s])}`,
    ).join(this.i18n.translate('list.separator')),
  );
}
