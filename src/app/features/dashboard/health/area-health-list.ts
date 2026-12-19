import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { FormatService, LanguageService } from '../../../core/i18n';
import { MonitoringStore, UIStore } from '../../../core/state';
import { CardComponent } from '../../../shared/components/card/card';
import { IconComponent } from '../../../shared/components/icon/icon';
import { STATUS_ICON, TYPE_ICON } from '../../../shared/presentation/icons';

/** The 11 infrastructure areas with status and availability; selecting opens the asset panel. */
@Component({
  selector: 'omc-area-health-list',
  imports: [CardComponent, IconComponent],
  templateUrl: './area-health-list.html',
  styleUrl: './area-health-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AreaHealthListComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly ui = inject(UIStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly format = inject(FormatService);
  protected readonly typeIcon = TYPE_ICON;
  protected readonly statusIcon = STATUS_ICON;

  /** Areas emphasised by incident focus (legacy rail: `areaIds` or `ids`); `null` without focus. */
  protected readonly focusAreas = computed(() => {
    const focus = this.monitoring.focus();
    return focus ? new Set([...focus.areaIds, ...focus.ids]) : null;
  });
}
