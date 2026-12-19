import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { LanguageService } from '../../../core/i18n';
import { IconComponent } from '../../../shared/components/icon/icon';
import { TooltipDirective } from '../../../shared/directives/tooltip';

interface NavItem {
  id: string;
  icon: string;
}

/** Legacy six navigation items (DS-02); only the dashboard exists in this phase. */
const NAV_ITEMS: readonly NavItem[] = [
  { id: 'dashboard', icon: 'dashboard-panel' },
  { id: 'infrastructure', icon: 'cubes' },
  { id: 'cybersecurity', icon: 'shield-check' },
  { id: 'network', icon: 'chart-network' },
  { id: 'alerts', icon: 'bell' },
  { id: 'reports', icon: 'file-chart-line' },
];

@Component({
  selector: 'omc-nav-tabs',
  imports: [IconComponent, TooltipDirective],
  templateUrl: './nav-tabs.html',
  styleUrl: './nav-tabs.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'menuOpen.set(false)' },
})
export class NavTabsComponent {
  protected readonly i18n = inject(LanguageService);
  protected readonly items = NAV_ITEMS;
  protected readonly active = 'dashboard';
  protected readonly menuOpen = signal(false);
}
