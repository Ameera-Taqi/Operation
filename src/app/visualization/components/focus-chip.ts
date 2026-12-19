import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { LanguageService } from '../../core/i18n';
import { MonitoringStore, UIStore } from '../../core/state';
import { IconComponent } from '../../shared/components/icon/icon';
import { SeverityBadgeComponent } from '../../shared/components/severity-badge/severity-badge';

/** Incident focus indicator (legacy `renderFocusChip`): reopen the incident or leave focus. */
@Component({
  selector: 'omc-focus-chip',
  imports: [IconComponent, SeverityBadgeComponent],
  template: `
    @if (monitoring.focus(); as focus) {
      <div class="chip" data-testid="focus" [attr.data-alert-id]="focus.alert.id" role="status">
        <button type="button" class="title" (click)="ui.focusAlert(focus.alert.id)">
          <omc-icon name="bullseye" class="icon" />
          <omc-severity [severity]="focus.alert.severity" />
          <span class="label">{{ i18n.translate('incident.focus') }}:</span>
          <span class="name">{{ i18n.translate(focus.alert.titleKey) }}</span>
        </button>
        <button type="button" class="exit" data-testid="exit-focus" (click)="ui.exitFocus()">
          {{ i18n.translate('incident.exit') }}
          <omc-icon name="cross-small" />
        </button>
      </div>
    }
  `,
  styles: `
    .chip {
      display: flex;
      align-items: center;
      max-width: 100%;
      border: 1px solid rgb(39 197 255 / 0.55);
      border-radius: var(--omc-radius-pill);
      background: var(--omc-surface-overlay);
      backdrop-filter: var(--omc-blur-overlay);
      box-shadow: var(--omc-glow-accent);
      overflow: hidden;
    }
    button {
      display: inline-flex;
      align-items: center;
      gap: var(--omc-space-3);
      min-height: calc(32px * var(--omc-ui-scale));
      border: 0;
      background: transparent;
      font-size: var(--omc-fs-body-sm);
    }
    .title {
      flex: 1;
      min-width: 0;
      padding-inline: var(--omc-space-5) var(--omc-space-4);
      color: var(--omc-text-primary);
    }
    .icon {
      color: var(--omc-accent);
    }
    .label {
      color: var(--omc-text-secondary);
      white-space: nowrap;
    }
    .name {
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .exit {
      flex: none;
      padding-inline: var(--omc-space-4) var(--omc-space-5);
      border-inline-start: 1px solid var(--omc-border-default);
      color: var(--omc-accent-strong);
      white-space: nowrap;
    }
    .exit:hover,
    .title:hover {
      background: var(--omc-surface-3);
    }
    @container stage-top (max-width: 420px) {
      .label,
      omc-severity {
        display: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FocusChipComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly ui = inject(UIStore);
  protected readonly i18n = inject(LanguageService);
}
