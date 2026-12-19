import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { TooltipDirective } from '../../directives/tooltip';
import { IconComponent } from '../icon/icon';

/** Info button whose tooltip explains the card (legacy card help texts). */
@Component({
  selector: 'omc-help-button',
  imports: [IconComponent, TooltipDirective],
  template: `
    <button
      type="button"
      class="omc-icon-btn omc-icon-btn--ghost help"
      [omcTooltip]="text()"
      [attr.aria-label]="text()"
    >
      <omc-icon name="info" />
    </button>
  `,
  styles: `
    .help {
      width: 28px;
      height: 28px;
      color: var(--omc-text-muted);
      font-size: 14px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpButtonComponent {
  readonly text = input.required<string>();
}
