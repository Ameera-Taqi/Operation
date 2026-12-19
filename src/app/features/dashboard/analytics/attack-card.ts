import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { FormatService, LanguageService } from '../../../core/i18n';
import { MonitoringStore } from '../../../core/state';
import { ChartDirective } from '../../../shared/charts/chart.directive';
import { CardComponent } from '../../../shared/components/card/card';
import { attackChart, attackSummary } from './chart-options';
import { injectChartText } from './chart-text';

/** Attack attempts in the last 24 hours, change against the previous window, relative hourly bars. */
@Component({
  selector: 'omc-attack-card',
  imports: [CardComponent, ChartDirective],
  template: `
    @let stats = monitoring.attackStats();
    <omc-card [title]="i18n.translate('attacks.title')" icon="shield-exclamation" [help]="i18n.translate('attacks.help')">
      <div class="body body--split">
        <div class="figure">
          <span class="hero omc-num" data-testid="attack-total">{{ format.number(stats.total24h) }}</span>
          <span class="delta" dir="ltr" data-testid="attack-delta" [class.is-up]="stats.deltaPct >= 0">{{ delta() }}</span>
          <span class="caption">{{ i18n.translate('attacks.subtitle') }}</span>
          <span class="caption">
            {{ i18n.translate('attacks.compare') }} (<span class="omc-num">{{ format.number(stats.previous24h) }}</span>)
          </span>
        </div>
        <div class="chart" data-testid="chart" data-chart="attacks" [omcChart]="option()" [omcChartLabel]="summary()"></div>
      </div>
    </omc-card>
  `,
  styleUrl: './analytics-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttackCardComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly format = inject(FormatService);

  private readonly text = injectChartText();
  protected readonly option = computed(() => attackChart(this.monitoring.attackBars(), this.text()));
  protected readonly summary = computed(() => attackSummary(this.monitoring.attackBars(), this.text()));

  /** Legacy `renderAttacks`: "▼ -37%" / "▲ +12%". */
  protected readonly delta = computed(() => {
    const pct = this.monitoring.attackStats().deltaPct;
    return `${pct < 0 ? '▼' : '▲'} ${pct < 0 ? '-' : '+'}${Math.abs(pct)}%`;
  });
}
