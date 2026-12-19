import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { KPI_THRESHOLDS, kpiStatus } from '../../../core/domain';
import { FormatService, LanguageService } from '../../../core/i18n';
import { MonitoringStore } from '../../../core/state';
import { CardComponent } from '../../../shared/components/card/card';
import { ProgressBarComponent } from '../../../shared/components/progress-bar/progress-bar';

/** Critical services availability; bar status uses the availability KPI thresholds (legacy). */
@Component({
  selector: 'omc-service-availability-card',
  imports: [CardComponent, ProgressBarComponent],
  template: `
    <omc-card [title]="i18n.translate('availability.title')" icon="signal-alt-2" [help]="i18n.translate('availability.help')">
      <ul class="services" data-testid="services">
        @for (row of rows(); track row.service.id) {
          <li [attr.data-service]="row.service.id" [attr.data-status]="row.status">
            <span class="meta">
              <span class="name">{{ i18n.translate(row.service.nameKey) }}</span>
              <span class="pct omc-num omc-c-{{ row.status }}">{{ format.percent(row.service.availability) }}</span>
            </span>
            <omc-progress-bar
              [value]="row.service.availability"
              [status]="row.status"
              [label]="i18n.translate(row.service.nameKey)"
            />
          </li>
        }
      </ul>
    </omc-card>
  `,
  styleUrl: './analytics-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServiceAvailabilityCardComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly format = inject(FormatService);

  protected readonly rows = computed(() =>
    this.monitoring.services().map((service) => ({
      service,
      status: kpiStatus('availability', service.availability, KPI_THRESHOLDS),
    })),
  );
}
