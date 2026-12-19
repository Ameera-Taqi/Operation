import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { KPI_THRESHOLDS } from '../../../core/domain';
import { FormatService, LanguageService } from '../../../core/i18n';
import { KpiKind } from '../../../core/models';
import { MonitoringStore } from '../../../core/state';
import { CardComponent } from '../../../shared/components/card/card';
import { IconComponent } from '../../../shared/components/icon/icon';
import { ChartDirective } from '../../../shared/charts/chart.directive';
import { TooltipDirective } from '../../../shared/directives/tooltip';
import { STATUS_ICON } from '../../../shared/presentation/icons';
import { kpiGauge } from './chart-options';

const LABEL: Record<KpiKind, string> = {
  availability: 'kpi.availability',
  responseMs: 'kpi.response',
  utilization: 'kpi.utilization',
};

/** The three KPIs with their threshold status (legacy `renderKpis`) and gauges with threshold zones. */
@Component({
  selector: 'omc-kpi-card',
  imports: [CardComponent, IconComponent, TooltipDirective, ChartDirective],
  template: `
    <omc-card [title]="i18n.translate('kpi.title')" icon="tachometer-fast" [help]="i18n.translate('kpi.help')">
      <ul class="kpis">
        @for (kpi of items(); track kpi.kind) {
          <li
            class="kpi kpi--{{ kpi.status }}"
            tabindex="0"
            [attr.data-testid]="kpi.testId"
            [attr.data-kpi]="kpi.kind"
            [attr.data-status]="kpi.status"
            [omcTooltip]="kpi.tip"
            [attr.aria-label]="kpi.tip"
          >
            <div class="gauge">
              <div
                class="gauge-chart"
                aria-hidden="true"
                data-testid="chart"
                [attr.data-chart]="'kpi-' + kpi.kind"
                [omcChart]="kpi.gauge"
                [omcChartLabel]="kpi.tip"
              ></div>
              <span class="kpi-value omc-num omc-c-{{ kpi.status }}" dir="ltr">{{ kpi.text }}</span>
            </div>
            <span class="kpi-label">{{ kpi.label }}</span>
            <span class="kpi-state omc-c-{{ kpi.status }}">
              <omc-icon [name]="statusIcon[kpi.status]" [solid]="true" [size]="11" />
              {{ i18n.translate('kpi.state.' + kpi.status) }}
            </span>
            <span class="kpi-target" aria-hidden="true">
              {{ i18n.translate('kpi.target') }} <span class="omc-num" dir="ltr">{{ kpi.target }}</span>
            </span>
          </li>
        }
      </ul>
    </omc-card>
  `,
  styleUrl: './analytics-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KpiCardComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly format = inject(FormatService);
  protected readonly statusIcon = STATUS_ICON;

  protected readonly items = computed(() => {
    const { availability, responseMs, utilization } = this.monitoring.kpis();
    const status = this.monitoring.kpiStatus();
    const t = (key: string, params?: Record<string, string>) => this.i18n.translate(key, params);
    const text: Record<KpiKind, string> = {
      availability: this.format.percent(availability),
      responseMs: `${this.format.number(responseMs)} ${t('unit.ms')}`,
      utilization: utilization == null ? '—' : `${utilization}%`,
    };
    const testId: Record<KpiKind, string> = {
      availability: 'kpi-availability',
      responseMs: 'kpi-response',
      utilization: 'kpi-utilization',
    };
    return (['availability', 'responseMs', 'utilization'] as const).map((kind) => {
      const label = t(LABEL[kind]);
      const th = KPI_THRESHOLDS[kind];
      const tip = `${label}: ${text[kind]} — ${t('kpi.state.' + status[kind])}. ${t('kpi.tip.' + kind, { g: String(th.good), w: String(th.warn) })}`;
      const op = th.direction === 'higher' ? '≥' : th.inclusive ? '≤' : '<';
      const target = `${op} ${th.good}${kind === 'responseMs' ? ` ${t('unit.ms')}` : '%'}`;
      const value = this.monitoring.kpis()[kind];
      const gauge = kpiGauge(kind, value, status[kind]);
      return { kind, label, text: text[kind], status: status[kind], tip, target, gauge, testId: testId[kind] };
    });
  });
}
