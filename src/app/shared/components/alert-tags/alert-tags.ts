import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

import { LanguageService } from '../../../core/i18n';
import { Alert } from '../../../core/models';
import { IconComponent } from '../icon/icon';

/**
 * Lifecycle and detection-confidence tags: neutral styling so they are never confused with
 * severity; a suspected detection is dashed and never looks confirmed.
 */
@Component({
  selector: 'omc-alert-tags',
  imports: [IconComponent],
  template: `
    <span class="omc-tag" data-tag="status">{{ i18n.translate('alertStatus.' + alert().status) }}</span>
    <span
      class="omc-tag"
      data-tag="confidence"
      [class.omc-tag--suspected]="!alert().confirmed"
      [attr.data-confirmed]="alert().confirmed"
    >
      @if (alert().confirmed) {
        <omc-icon name="check" [size]="10" />
      }
      {{ i18n.translate('confidence.' + alert().confidence) }}
    </span>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-wrap: wrap;
      gap: var(--omc-space-2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertTagsComponent {
  readonly alert = input.required<Alert>();
  protected readonly i18n = inject(LanguageService);
}
