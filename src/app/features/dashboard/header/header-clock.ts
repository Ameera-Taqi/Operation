import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';

import { FormatService } from '../../../core/i18n';
import { IconComponent } from '../../../shared/components/icon/icon';

const CLOCK_TICK_MS = 1000;

/** Local date, time and time-zone name, updated every second. */
@Component({
  selector: 'omc-header-clock',
  imports: [IconComponent],
  template: `
    <div class="clock" data-testid="clock">
      <omc-icon name="calendar-clock" class="clock-icon" />
      <div class="clock-text">
        <span class="clock-date">{{ format.date(now()) }}</span>
        <span class="clock-time">
          <time class="omc-num" dir="ltr">{{ format.time(now()) }}</time>
          <span class="clock-zone">{{ format.timeZoneName(now()) }}</span>
        </span>
      </div>
    </div>
  `,
  styles: `
    @use 'tokens/breakpoints' as bp;

    .clock {
      display: flex;
      align-items: center;
      gap: var(--omc-space-4);
      padding-inline-end: var(--omc-space-5);
      border-inline-end: 1px solid var(--omc-border-subtle);
      white-space: nowrap;
    }
    .clock-icon {
      color: var(--omc-accent);
      font-size: calc(18px * var(--omc-ui-scale));
    }
    .clock-text {
      display: flex;
      flex-direction: column;
      line-height: calc(1.3 * var(--omc-lh-factor));
    }
    .clock-date {
      color: var(--omc-text-muted);
      font-size: var(--omc-fs-caption);
    }
    .clock-time {
      display: flex;
      align-items: baseline;
      gap: var(--omc-space-3);
      color: var(--omc-text-primary);
      font-size: var(--omc-fs-title-sm);
      font-weight: 600;
    }
    .clock-zone {
      color: var(--omc-text-muted);
      font-size: var(--omc-fs-caption);
      font-weight: 500;
    }
    @include bp.down(xl) {
      .clock-date {
        display: none;
      }
    }
    @media (min-width: 1024px) and (max-width: 1279px) {
      .clock-icon,
      .clock-zone {
        display: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderClockComponent {
  protected readonly format = inject(FormatService);
  protected readonly now = signal(Date.now());

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), CLOCK_TICK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
