import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { LanguageService } from '../../core/i18n';
import { UIStore } from '../../core/state';
import { VisualizationStageComponent } from '../../visualization/components/visualization-stage';
import { AttackCardComponent } from './analytics/attack-card';
import { KpiCardComponent } from './analytics/kpi-card';
import { LegendCardComponent } from './analytics/legend-card';
import { ServiceAvailabilityCardComponent } from './analytics/service-availability-card';
import { TrafficCardComponent } from './analytics/traffic-card';
import { AppHeaderComponent } from './header/app-header';
import { AreaHealthListComponent } from './health/area-health-list';
import { HealthSummaryCardComponent } from './health/health-summary-card';
import { SystemStatsComponent } from './health/system-stats';
import { IncidentContextCardComponent } from './incidents/incident-context-card';
import { IncidentFeedComponent } from './incidents/incident-feed';
import { RecentActionsComponent } from './incidents/recent-actions';

/**
 * Dashboard shell (DASHBOARD-LAYOUT.md): header, health column, visualization stage, incident
 * column and analytics row on one logical grid that mirrors with the document direction.
 */
@Component({
  selector: 'omc-dashboard-page',
  imports: [
    AppHeaderComponent,
    HealthSummaryCardComponent,
    SystemStatsComponent,
    AreaHealthListComponent,
    VisualizationStageComponent,
    IncidentFeedComponent,
    IncidentContextCardComponent,
    RecentActionsComponent,
    TrafficCardComponent,
    AttackCardComponent,
    ServiceAvailabilityCardComponent,
    KpiCardComponent,
    LegendCardComponent,
  ],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class DashboardPageComponent {
  protected readonly ui = inject(UIStore);
  protected readonly i18n = inject(LanguageService);
  /** Incident drawer (md layout only; the column is always visible elsewhere). */
  protected readonly drawerOpen = signal(false);

  /** Escape closes the drawer first, otherwise leaves incident focus (legacy). */
  protected onEscape(): void {
    if (this.drawerOpen()) this.drawerOpen.set(false);
    else this.ui.escape();
  }
}
