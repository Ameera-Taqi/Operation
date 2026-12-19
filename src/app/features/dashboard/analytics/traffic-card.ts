import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { FormatService, LanguageService } from '../../../core/i18n';
import { MonitoringStore } from '../../../core/state';
import { CardComponent } from '../../../shared/components/card/card';

/** Perimeter traffic: latest inbound / outbound values; the time-series chart is reserved for M5. */
@Component({
  selector: 'omc-traffic-card',
  imports: [CardComponent],
  template: `
    <omc-card [title]="i18n.translate('traffic.title')" icon="chart-line-up" [help]="i18n.translate('traffic.help')">
      <div class="body">
        <dl class="latest" data-testid="traffic-latest">
          @for (series of latest(); track series.key) {
            <div class="series" [attr.data-series]="series.key">
              <dt>
                <span class="swatch swatch--{{ series.key }}" aria-hidden="true"></span>
                {{ i18n.translate('traffic.' + series.key) }}
              </dt>
              <dd>
                <span class="value omc-num">{{ series.value === null ? '—' : format.number(series.value) }}</span>
                <span class="unit">{{ i18n.translate('unit.mbps') }}</span>
              </dd>
            </div>
          }
          <span class="caption">{{ i18n.translate('traffic.latest') }}</span>
        </dl>
        <div class="omc-pending chart" data-testid="chart-pending">{{ i18n.translate('chart.pending') }}</div>
      </div>
    </omc-card>
  `,
  styleUrl: './analytics-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrafficCardComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly format = inject(FormatService);

  protected readonly latest = computed(() => {
    const { inbound, outbound } = this.monitoring.traffic();
    return [
      { key: 'inbound', value: inbound.at(-1) ?? null },
      { key: 'outbound', value: outbound.at(-1) ?? null },
    ];
  });
}
