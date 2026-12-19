import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { FormatService, LanguageService } from '../../../core/i18n';
import { Alert } from '../../../core/models';
import { MonitoringStore, UIStore } from '../../../core/state';
import { AlertTagsComponent } from '../../../shared/components/alert-tags/alert-tags';
import { CardComponent } from '../../../shared/components/card/card';
import { IconComponent } from '../../../shared/components/icon/icon';
import { SeverityBadgeComponent } from '../../../shared/components/severity-badge/severity-badge';
import { CATEGORY_ICON } from '../../../shared/presentation/alerts';
import { severityVariant } from '../../../shared/presentation/icons';

/** Live incident feed (`alerts`, most important first); a row toggles incident focus. */
@Component({
  selector: 'omc-incident-feed',
  imports: [CardComponent, IconComponent, SeverityBadgeComponent, AlertTagsComponent],
  templateUrl: './incident-feed.html',
  styleUrl: './incident-feed.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IncidentFeedComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly ui = inject(UIStore);
  protected readonly i18n = inject(LanguageService);
  protected readonly format = inject(FormatService);
  protected readonly categoryIcon = CATEGORY_ICON;
  protected readonly variant = severityVariant;

  /** Legacy accessible name: title — severity, lifecycle. Show incident on map. */
  protected accessibleName(alert: Alert): string {
    const t = (key: string) => this.i18n.translate(key);
    return `${t(alert.titleKey)} — ${t('severity.' + alert.severity)}, ${t('alertStatus.' + alert.status)}. ${t('incident.show')}`;
  }
}
