import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { LanguageService } from '../../../core/i18n';
import { Severity } from '../../../core/models';
import { STATUS_ICON, severityVariant } from '../../presentation/icons';
import { IconComponent } from '../icon/icon';

/** Incident severity pill (critical / warning / info / unavailable). */
@Component({
  selector: 'omc-severity',
  imports: [IconComponent],
  template: `
    <span class="omc-badge omc-badge--{{ variant() }}" [attr.data-severity]="severity()">
      <omc-icon [name]="icon[severity()]" [solid]="true" [size]="12" />
      {{ label() }}
    </span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeverityBadgeComponent {
  readonly severity = input.required<Severity>();

  private readonly i18n = inject(LanguageService);
  protected readonly icon = STATUS_ICON;
  protected readonly variant = computed(() => severityVariant(this.severity()));
  protected readonly label = computed(() => {
    const severity = this.severity();
    return this.i18n.translate(
      severity === 'unavailable' ? 'health.unavailable' : `severity.${severity}`,
    );
  });
}
