import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

import { LanguageService } from '../../../core/i18n';
import { MonitoringStore } from '../../../core/state';
import { CardComponent } from '../../../shared/components/card/card';
import { IconComponent } from '../../../shared/components/icon/icon';
import { STATUS_ICON, STATUS_ORDER } from '../../../shared/presentation/icons';

/** Status colours and visualization line styles; `compact` is the in-stage variant (lg). */
@Component({
  selector: 'omc-legend',
  imports: [IconComponent],
  template: `
    <ul class="legend" [class.legend--compact]="compact()" data-testid="legend">
      @for (status of statuses; track status) {
        <li>
          <omc-icon class="omc-c-{{ status }}" [name]="statusIcon[status]" [solid]="true" [size]="12" />
          {{ i18n.translate('viz.legend.' + status) }}
        </li>
      }
      <li><span class="line line--traffic" aria-hidden="true"></span>{{ i18n.translate('viz.legend.traffic') }}</li>
      <li><span class="line line--path" aria-hidden="true"></span>{{ i18n.translate('viz.legend.path') }}</li>
      <li><span class="line line--dependency" aria-hidden="true"></span>{{ i18n.translate('viz.legend.dependency') }}</li>
    </ul>
    @if (!compact()) {
      <p class="notes">
        <span class="omc-tag">{{ i18n.translate('data.readonly') }}</span>
        @if (monitoring.isSimulated()) {
          <span class="omc-tag omc-tag--simulated">{{ i18n.translate('data.simulated') }}</span>
        }
      </p>
    }
  `,
  styleUrl: './legend-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegendComponent {
  readonly compact = input(false);
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly statuses = STATUS_ORDER;
  protected readonly statusIcon = STATUS_ICON;
}

@Component({
  selector: 'omc-legend-card',
  imports: [CardComponent, LegendComponent],
  template: `
    <omc-card [title]="i18n.translate('legend.title')" icon="list">
      <omc-legend />
    </omc-card>
  `,
  styles: `
    :host {
      display: flex;
      min-height: 0;
      min-width: 0;
    }
    omc-card {
      flex: 1;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegendCardComponent {
  protected readonly i18n = inject(LanguageService);
}
