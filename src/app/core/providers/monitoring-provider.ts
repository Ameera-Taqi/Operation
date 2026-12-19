import { InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';

import { MonitoringState, ScenarioDefinition, ScenarioId } from '../models';

/**
 * Why a snapshot was emitted. `initial` is the snapshot a provider starts with; the others match
 * the legacy engine's `emit(reason)`.
 */
export type MonitoringChangeReason = 'initial' | 'scenario' | 'selection' | 'focus';

/** Simulation status shown to the user (simulated data must always be labelled). */
export interface SimulationStatus {
  readonly isSimulated: boolean;
  /** Active scenario; `null` for providers without scenarios (live data). */
  readonly scenarioId: ScenarioId | null;
}

/** One immutable emission of a provider. */
export interface MonitoringSnapshot {
  /** Deeply frozen derived state. */
  readonly state: MonitoringState;
  readonly reason: MonitoringChangeReason;
  /** Increases by one with every emission, including repeated identical commands. */
  readonly revision: number;
  readonly simulation: SimulationStatus;
}

/**
 * Contract between the UI and any monitoring source (simulation now; API, WebSocket or other
 * integrations later). The UI depends only on this interface through `MONITORING_PROVIDER`.
 *
 * - `snapshots$` emits the current snapshot synchronously on subscription, then one snapshot per
 *   command, and completes when the provider is destroyed.
 * - Every command emits, even when it repeats the previous one (the legacy UI re-opens panels and
 *   re-frames views on repeated focus or selection).
 * - Ids are stored as given; unknown ids are resolved to "nothing" by the selectors.
 * - Providers are read-only views of the monitored estate: commands change only what the user
 *   looks at, never the monitored systems.
 */
export interface MonitoringProvider {
  readonly snapshots$: Observable<MonitoringSnapshot>;
  /** Scenarios the provider can switch to; empty when it has none. */
  readonly scenarios: readonly ScenarioDefinition[];
  /** Latest snapshot. */
  snapshot(): MonitoringSnapshot;
  /** Selects an asset or device; `null` clears the selection. Reason `selection`. */
  selectAsset(id: string | null): void;
  /** Focuses an incident. Reason `focus`. */
  focusAlert(alertId: string): void;
  /** Leaves incident focus. Reason `focus`. */
  clearFocus(): void;
  /** Switches scenario (unknown ids fall back to `normal`); providers without scenarios ignore it. Reason `scenario`. */
  applyScenario(scenarioId: string): void;
}

export const MONITORING_PROVIDER = new InjectionToken<MonitoringProvider>('MONITORING_PROVIDER');
