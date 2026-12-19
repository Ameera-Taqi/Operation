import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { getEntity } from '../../../core/domain';
import { LanguageService } from '../../../core/i18n';
import { OperationalStatus } from '../../../core/models';
import { MonitoringStore, UIStore } from '../../../core/state';
import { AlertTagsComponent } from '../../../shared/components/alert-tags/alert-tags';
import { CardComponent } from '../../../shared/components/card/card';
import { IconComponent } from '../../../shared/components/icon/icon';
import { SeverityBadgeComponent } from '../../../shared/components/severity-badge/severity-badge';
import { entityName } from '../../../shared/presentation/entity';

const MAX_CHIPS = 4;
const PATH_NOTE = {
  observed: 'incident.pathObserved',
  failed: 'incident.pathFailed',
  degraded: 'incident.pathDegraded',
} as const;

/** Focused incident, otherwise the highest-priority open one: affected systems, path, impact. */
@Component({
  selector: 'omc-incident-context-card',
  imports: [CardComponent, IconComponent, SeverityBadgeComponent, AlertTagsComponent],
  templateUrl: './incident-context-card.html',
  styleUrl: './incident-context-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IncidentContextCardComponent {
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly ui = inject(UIStore);
  protected readonly i18n = inject(LanguageService);

  protected readonly view = computed(() => {
    const context = this.monitoring.contextIncident();
    if (!context) return null;
    const state = this.monitoring.state();
    const t = (key: string, params?: Record<string, string>) => this.i18n.translate(key, params);
    const { alert } = context;
    const chips = alert.assetIds.slice(0, MAX_CHIPS).map((id) => ({
      id,
      name: entityName(state, id, t),
      status: (getEntity(state, id)?.item.status ?? 'healthy') as OperationalStatus,
    }));
    const more = alert.assetIds.length - chips.length;
    const hasPath = alert.pathConnIds.length > 0;
    return {
      alert,
      focused: context.focused,
      chips,
      more: more > 0 ? t('details.more', { n: String(more) }) : null,
      pathNote: !hasPath ? 'incident.noPath' : alert.pathKind ? PATH_NOTE[alert.pathKind] : null,
    };
  });
}
