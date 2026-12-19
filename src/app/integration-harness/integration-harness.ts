import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { FormatService, LanguageService } from '../core/i18n';
import { MonitoringStore, UIStore } from '../core/state';

/**
 * TEMPORARY (M3): exercises provider, stores and localization end to end. Not a dashboard design
 * and not a feature; remove when the dashboard shell lands (M4).
 */
@Component({
  selector: 'omc-integration-harness',
  templateUrl: './integration-harness.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'ui.escape()' },
})
export class IntegrationHarness {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly ui = inject(UIStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly format = inject(FormatService);

  protected readonly selectedName = computed(() => {
    const entity = this.monitoring.selectedEntity();
    if (!entity) return this.i18n.translate('details.none');
    return entity.kind === 'asset' ? this.i18n.translate(entity.item.labelKey) : entity.item.label;
  });

  protected t(key: string): string {
    return this.i18n.translate(key);
  }

  protected onScenarioChange(event: Event): void {
    this.ui.applyScenario((event.target as HTMLSelectElement).value);
  }
}
