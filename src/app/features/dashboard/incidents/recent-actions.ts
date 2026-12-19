import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { LanguageService } from '../../../core/i18n';
import { MonitoringStore } from '../../../core/state';
import { CardComponent } from '../../../shared/components/card/card';

/** Recent operational actions recorded by the specialised tools (read-only). */
@Component({
  selector: 'omc-recent-actions',
  imports: [CardComponent],
  template: `
    <omc-card
      [title]="i18n.translate('actions.title')"
      icon="time-past"
      [help]="i18n.translate('actions.help')"
      [scroll]="true"
    >
      <ol class="list" data-testid="recent-actions">
        @for (action of monitoring.actions(); track action.id) {
          <li>
            <span class="dot" aria-hidden="true"></span>
            <span class="text">{{ i18n.translate(action.textKey) }}</span>
            <time class="omc-num" dir="ltr">{{ action.time }}</time>
          </li>
        }
      </ol>
    </omc-card>
  `,
  styles: `
    :host {
      display: flex;
      min-height: 0;
    }
    omc-card {
      flex: 1;
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: var(--omc-space-2);
    }
    li {
      display: flex;
      align-items: center;
      gap: var(--omc-space-4);
      font-size: var(--omc-fs-caption);
    }
    .dot {
      flex: none;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--omc-accent);
      box-shadow: 0 0 6px rgb(39 197 255 / 0.6);
    }
    .text {
      flex: 1;
      min-width: 0;
      color: var(--omc-text-secondary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    time {
      color: var(--omc-text-muted);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecentActionsComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly i18n = inject(LanguageService);
}
