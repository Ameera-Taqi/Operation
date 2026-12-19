import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { OperationalStatus } from '../../../core/models';

/** Horizontal meter filled from the inline start in the status colour. */
@Component({
  selector: 'omc-progress-bar',
  template: `
    <div
      class="omc-bar"
      role="meter"
      aria-valuemin="0"
      aria-valuemax="100"
      [attr.aria-valuenow]="value()"
      [attr.aria-label]="label()"
    >
      <div class="omc-bar__fill omc-bg-{{ status() }}" [style.width.%]="width()"></div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgressBarComponent {
  readonly value = input.required<number>();
  readonly status = input.required<OperationalStatus>();
  readonly label = input.required<string>();

  protected readonly width = computed(() => Math.max(0, Math.min(100, this.value())));
}
