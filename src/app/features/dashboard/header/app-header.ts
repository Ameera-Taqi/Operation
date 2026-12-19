import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';

import { FormatService, LanguageService } from '../../../core/i18n';
import { MonitoringStore } from '../../../core/state';
import { IconComponent } from '../../../shared/components/icon/icon';
import { TooltipDirective } from '../../../shared/directives/tooltip';
import { HeaderClockComponent } from './header-clock';
import { NavTabsComponent } from './nav-tabs';

@Component({
  selector: 'omc-app-header',
  imports: [IconComponent, NavTabsComponent, TooltipDirective, HeaderClockComponent],
  templateUrl: './app-header.html',
  styleUrl: './app-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppHeaderComponent {
  /** Whether the incidents drawer (md layout) is open. */
  readonly incidentsOpen = input(false);
  readonly toggleIncidents = output<void>();

  protected readonly monitoring = inject(MonitoringStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly format = inject(FormatService);

  protected setLanguage(lang: 'ar' | 'en'): void {
    void this.i18n.setLanguage(lang);
  }
}
