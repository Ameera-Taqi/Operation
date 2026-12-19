import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { KPI_THRESHOLDS } from '../../../core/domain';
import { FormatService, LanguageService } from '../../../core/i18n';
import { KpiKind } from '../../../core/models';
import { MonitoringStore } from '../../../core/state';
import { CardComponent } from '../../../shared/components/card/card';
import { IconComponent } from '../../../shared/components/icon/icon';
import { TooltipDirective } from '../../../shared/directives/tooltip';
import { STATUS_ICON } from '../../../shared/presentation/icons';

const LABEL: Record<KpiKind, string> = {
  availability: 'kpi.availability',
  responseMs: 'kpi.response',
  utilization: 'kpi.utilization',
};

/** The three KPIs with their threshold status (legacy `renderKpis`); gauges are reserved for M5. */
@Component({
  selector: 'omc-kpi-card',
  imports: [CardComponent, IconComponent, TooltipDirective],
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
            <span class="kpi-value omc-num omc-c-{{ kpi.status }}" dir="ltr">{{ kpi.text }}</span>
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
      return { kind, label, text: text[kind], status: status[kind], tip, target, testId: testId[kind] };
    });
  });
}
