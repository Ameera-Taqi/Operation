import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

import { LanguageService } from '../../../core/i18n';
import { OperationalStatus } from '../../../core/models';
import { STATUS_ICON } from '../../presentation/icons';
import { IconComponent } from '../icon/icon';

/** Status as icon (or dot) + text label in the status colour — never colour alone. */
@Component({
  selector: 'omc-status',
  imports: [IconComponent],
  template: `
    <span class="omc-status omc-c-{{ status() }}" [attr.data-status]="status()">
      @if (variant() === 'dot') {
        <span class="omc-dot omc-bg-{{ status() }}" aria-hidden="true"></span>
      } @else {
        <omc-icon [name]="icon[status()]" [solid]="true" />
      }
      @if (!iconOnly()) {
        <span>{{ label() ?? i18n.translate('health.' + status()) }}</span>
      } @else {
        <span class="omc-sr-only">{{ label() ?? i18n.translate('health.' + status()) }}</span>
      }
    </span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusIndicatorComponent {
  readonly status = input.required<OperationalStatus>();
  readonly variant = input<'icon' | 'dot'>('icon');
  readonly label = input<string | null>(null);
  readonly iconOnly = input(false);

  protected readonly i18n = inject(LanguageService);
  protected readonly icon = STATUS_ICON;
}
