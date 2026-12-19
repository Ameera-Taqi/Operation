import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChildren } from '@angular/core';

import { LanguageService } from '../../core/i18n';
import { UIStore, VisualizationMode } from '../../core/state';
import { IconComponent } from '../../shared/components/icon/icon';

const MODES: readonly { mode: VisualizationMode; label: string; icon: string; testId: string }[] = [
  { mode: 'infrastructure', label: 'viz.infra', icon: 'cubes', testId: 'mode-infra' },
  { mode: 'topology', label: 'viz.topology', icon: 'chart-network', testId: 'mode-topo' },
];

/** Infrastructure / Live Network segmented control (radio group with arrow-key navigation). */
@Component({
  selector: 'omc-mode-switcher',
  imports: [IconComponent],
  template: `
    <div class="switch" role="radiogroup" [attr.aria-label]="i18n.translate('a11y.vizMode')" (keydown)="onKeydown($event)">
      @for (item of modes; track item.mode) {
        @let active = ui.vizMode() === item.mode;
        <button
          #option
          type="button"
          role="radio"
          class="option"
          [attr.data-testid]="item.testId"
          [attr.aria-checked]="active"
          [attr.tabindex]="active ? 0 : -1"
          [attr.aria-label]="i18n.translate(item.label)"
          (click)="ui.setVizMode(item.mode)"
        >
          <omc-icon [name]="item.icon" />
          <span class="label">{{ i18n.translate(item.label) }}</span>
        </button>
      }
    </div>
  `,
  styles: `
    .switch {
      display: inline-flex;
      gap: 2px;
      padding: 3px;
      border: 1px solid var(--omc-border-control);
      border-radius: var(--omc-radius-pill);
      background: var(--omc-surface-overlay);
      backdrop-filter: var(--omc-blur-overlay);
      box-shadow: var(--omc-elevation-2);
    }
    .option {
      display: inline-flex;
      align-items: center;
      gap: var(--omc-space-3);
      min-height: calc(32px * var(--omc-ui-scale));
      padding: 0 var(--omc-space-7);
      border: 1px solid transparent;
      border-radius: var(--omc-radius-pill);
      background: transparent;
      color: var(--omc-text-secondary);
      font-size: var(--omc-fs-body-sm);
      font-weight: 500;
      white-space: nowrap;
      transition:
        background var(--omc-duration-fast) var(--omc-ease-standard),
        color var(--omc-duration-fast) var(--omc-ease-standard);
    }
    .option:hover {
      color: var(--omc-text-primary);
    }
    .option[aria-checked='true'] {
      background: linear-gradient(180deg, rgb(39 197 255 / 0.28), rgb(39 197 255 / 0.12));
      border-color: rgb(39 197 255 / 0.6);
      color: var(--omc-text-primary);
      box-shadow: var(--omc-glow-accent);
    }
    @container stage-top (max-width: 380px) {
      .option {
        padding: 0 var(--omc-space-6);
      }
      .label {
        display: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModeSwitcherComponent {
  protected readonly ui = inject(UIStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly modes = MODES;
  private readonly options = viewChildren<ElementRef<HTMLButtonElement>>('option');

  /** Arrow keys move between options in visual order (mirrored in RTL); Home / End jump. */
  protected onKeydown(event: KeyboardEvent): void {
    const index = MODES.findIndex((m) => m.mode === this.ui.vizMode());
    const rtl = this.i18n.direction() === 'rtl';
    const step: Record<string, number> = {
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
      ArrowDown: 1,
      ArrowUp: -1,
    };
    let next: number;
    if (event.key in step) next = (index + step[event.key] + MODES.length) % MODES.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = MODES.length - 1;
    else return;
    event.preventDefault();
    this.ui.setVizMode(MODES[next].mode);
    this.options()[next]?.nativeElement.focus();
  }
}
