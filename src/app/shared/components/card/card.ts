import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { HelpButtonComponent } from '../help-button/help-button';
import { IconComponent } from '../icon/icon';

let nextId = 0;

/** Card frame: header (icon, title, optional count, help, actions slot) and body slot. */
@Component({
  selector: 'omc-card',
  imports: [IconComponent, HelpButtonComponent],
  template: `
    <section
      class="omc-card"
      [class.omc-card--alert]="variant() === 'alert'"
      [attr.aria-labelledby]="headingId"
    >
      <header class="omc-card__header">
        @if (icon()) {
          <omc-icon class="omc-card__icon" [name]="icon()!" />
        }
        <h2 class="omc-card__title" [id]="headingId">
          {{ title() }}
          @if (count() !== null) {
            <span class="omc-card__count omc-num">({{ count() }})</span>
          }
        </h2>
        <div class="omc-card__actions">
          <ng-content select="[card-actions]" />
          @if (help()) {
            <omc-help-button [text]="help()!" />
          }
        </div>
      </header>
      <div class="omc-card__body" [class.omc-scroll]="scroll()">
        <ng-content />
      </div>
    </section>
  `,
  styles: `
    :host {
      display: flex;
      min-height: 0;
      min-width: 0;
    }
    section {
      flex: 1;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CardComponent {
  readonly title = input.required<string>();
  readonly icon = input<string | null>(null);
  readonly help = input<string | null>(null);
  readonly count = input<string | null>(null);
  readonly variant = input<'default' | 'alert'>('default');
  readonly scroll = input(false);

  protected readonly headingId = `omc-card-title-${nextId++}`;
}
