import { Injectable, Signal, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import {
  KPI_THRESHOLDS,
  alertsFor,
  areaHealthRows,
  contextIncident,
  getAreaOf,
  getEntity,
  kpiStatus,
  openAlertCounts,
  resolveFocus,
} from '../domain';
import { EntityRef, IncidentFocus, KpiKind, OperationalStatus } from '../models';
import { MONITORING_PROVIDER, MonitoringSnapshot } from '../providers';

const sameEntity = (a: EntityRef | null, b: EntityRef | null): boolean =>
  a === b || (a !== null && b !== null && a.kind === b.kind && a.item === b.item);

const sameFocus = (a: IncidentFocus | null, b: IncidentFocus | null): boolean =>
  a === b || (a !== null && b !== null && a.alert === b.alert && a.pathKind === b.pathKind);

const sameRecord = <T extends object>(a: T, b: T): boolean =>
  Object.keys(a).length === Object.keys(b).length &&
  Object.entries(a).every(([k, v]) => Object.is(v, (b as Record<string, unknown>)[k]));

/**
 * Monitoring domain state as Angular Signals. Holds no business logic of its own: values come
 * from the provider's snapshots and the M2 selectors. Every provider emission updates `snapshot`
 * (so repeated commands are observable through `revision`); derived selectors only notify when
 * their own value changes.
 */
@Injectable({ providedIn: 'root' })
export class MonitoringStore {
  private readonly provider = inject(MONITORING_PROVIDER);

  /** Unsubscribed automatically when the injector is destroyed. */
  readonly snapshot: Signal<MonitoringSnapshot> = toSignal(this.provider.snapshots$, {
    requireSync: true,
  });
  /** Provider emissions, for consumers that must react to each command (e.g. UI interaction rules). */
  readonly changes$ = this.provider.snapshots$;
  readonly scenarios = this.provider.scenarios;

  readonly state = computed(() => this.snapshot().state);
  readonly revision = computed(() => this.snapshot().revision);
  readonly lastChange = computed(
    () => ({ reason: this.snapshot().reason, revision: this.snapshot().revision }),
    { equal: sameRecord },
  );
  readonly simulation = computed(() => this.snapshot().simulation, { equal: sameRecord });
  readonly isSimulated = computed(() => this.simulation().isSimulated);
  readonly scenarioId = computed(() => this.simulation().scenarioId);

  readonly selectedAssetId = computed(() => this.state().selectedAssetId);
  readonly focusAlertId = computed(() => this.state().focusAlertId);

  readonly assets = computed(() => this.state().assets);
  readonly devices = computed(() => this.state().devices);
  readonly connections = computed(() => this.state().connections);
  readonly links = computed(() => this.state().links);
  readonly alerts = computed(() => this.state().alerts);
  readonly actions = computed(() => this.state().actions);
  readonly services = computed(() => this.state().services);
  readonly kpis = computed(() => this.state().kpis);
  readonly systemCounts = computed(() => this.state().systemCounts);
  readonly distribution = computed(() => this.state().distribution);
  readonly distributionPct = computed(() => this.state().distributionPct);
  readonly overallHealth = computed(() => this.state().overallHealth);
  readonly healthPct = computed(() => this.state().healthPct);
  readonly metrics = computed(() => this.state().metrics);
  readonly traffic = computed(() => this.state().traffic);
  readonly attackBars = computed(() => this.state().attackBars);
  readonly attackStats = computed(() => this.state().attackStats);

  readonly kpiStatus = computed(
    (): Record<KpiKind, OperationalStatus> => {
      const kpis = this.kpis();
      return {
        availability: kpiStatus('availability', kpis.availability, KPI_THRESHOLDS),
        responseMs: kpiStatus('responseMs', kpis.responseMs, KPI_THRESHOLDS),
        utilization: kpiStatus('utilization', kpis.utilization, KPI_THRESHOLDS),
      };
    },
    { equal: sameRecord },
  );

  /** Selected asset or device, `null` when nothing (or an unknown id) is selected. */
  readonly selectedEntity = computed(
    () => {
      const id = this.selectedAssetId();
      return id === null ? null : getEntity(this.state(), id);
    },
    { equal: sameEntity },
  );
  readonly selectedAreaId = computed(() => {
    const id = this.selectedAssetId();
    return id === null ? null : getAreaOf(this.state(), id);
  });
  readonly selectedAlerts = computed(() => {
    const id = this.selectedAssetId();
    return id === null ? [] : alertsFor(this.state(), id);
  });

  /** Resolved incident focus, `null` without focus or for an unknown alert id. */
  readonly focus = computed(() => resolveFocus(this.state()), { equal: sameFocus });

  readonly openAlertCounts = computed(() => openAlertCounts(this.state()), { equal: sameRecord });
  readonly areaHealthRows = computed(() => areaHealthRows(this.state()));
  readonly contextIncident = computed(() => contextIncident(this.state()), {
    equal: (a, b) => a === b || (a !== null && b !== null && a.alert === b.alert && a.focused === b.focused),
  });

  selectAsset(id: string | null): void {
    this.provider.selectAsset(id);
  }

  focusAlert(alertId: string): void {
    this.provider.focusAlert(alertId);
  }

  clearFocus(): void {
    this.provider.clearFocus();
  }

  applyScenario(scenarioId: string): void {
    this.provider.applyScenario(scenarioId);
  }
}
