import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { LanguageService } from '../../core/i18n';
import { MonitoringStore, UIStore } from '../../core/state';
import { IconComponent } from '../../shared/components/icon/icon';

/** Demonstration scenario picker; only rendered while the provider is simulated. */
@Component({
  selector: 'omc-scenario-selector',
  imports: [IconComponent],
  template: `
    @if (monitoring.isSimulated() && monitoring.scenarios.length) {
      <label class="selector">
        <omc-icon name="flask" class="icon" />
        <span class="label">{{ i18n.translate('viz.scenario') }}</span>
        <select data-testid="scenario-select" (change)="onChange($event)">
          @for (scenario of monitoring.scenarios; track scenario.id) {
            <option [value]="scenario.id" [selected]="scenario.id === monitoring.scenarioId()">
              {{ i18n.translate(scenario.labelKey) }}
            </option>
          }
        </select>
        <omc-icon name="angle-small-down" class="chevron" />
      </label>
    }
  `,
  styles: `
    .selector {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: var(--omc-space-3);
      min-height: calc(36px * var(--omc-ui-scale));
      padding-inline: var(--omc-space-5) var(--omc-space-3);
      border: 1px solid var(--omc-border-control);
      border-radius: var(--omc-radius-sm);
      background: var(--omc-surface-overlay);
      backdrop-filter: var(--omc-blur-overlay);
      box-shadow: var(--omc-elevation-2);
      font-size: var(--omc-fs-body-sm);
    }
    .selector:focus-within {
      border-color: var(--omc-accent);
    }
    .icon {
      color: var(--omc-accent);
    }
    .label {
      color: var(--omc-text-muted);
      white-space: nowrap;
    }
    select {
      appearance: none;
      max-width: 15em;
      padding-block: var(--omc-space-2);
      padding-inline: var(--omc-space-2) var(--omc-space-8);
      border: 0;
      background: transparent;
      color: var(--omc-text-primary);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    select:focus-visible {
      outline: none;
    }
    option {
      background: var(--omc-surface-1);
      color: var(--omc-text-primary);
    }
    .chevron {
      position: absolute;
      inset-inline-end: var(--omc-space-4);
      color: var(--omc-text-secondary);
      pointer-events: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScenarioSelectorComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly ui = inject(UIStore);
  protected readonly i18n = inject(LanguageService);

  protected onChange(event: Event): void {
    this.ui.applyScenario((event.target as HTMLSelectElement).value);
  }
}
