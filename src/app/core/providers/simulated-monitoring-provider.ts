import { Injectable, InjectionToken, OnDestroy, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

import {
  RandomSource,
  SCENARIOS,
  buildScenarioState,
  focusAlert,
  resolveScenarioId,
  selectAsset,
} from '../domain';
import { MonitoringState, ScenarioId } from '../models';
import { deepFreeze } from './deep-freeze';
import {
  MonitoringChangeReason,
  MonitoringProvider,
  MonitoringSnapshot,
} from './monitoring-provider';

/** Clock and randomness of the simulation; replaced in tests for deterministic states. */
export interface SimulationOptions {
  now: () => number;
  random: RandomSource;
}

export const SIMULATION_OPTIONS = new InjectionToken<SimulationOptions>('SIMULATION_OPTIONS', {
  providedIn: 'root',
  factory: () => ({ now: Date.now, random: Math.random }),
});

/** Simulated monitoring source: the legacy `SimulationEngine` behaviour on top of the M2 domain. */
@Injectable()
export class SimulatedMonitoringProvider implements MonitoringProvider, OnDestroy {
  private readonly options = inject(SIMULATION_OPTIONS);
  private readonly subject = new BehaviorSubject<MonitoringSnapshot>(
    this.createSnapshot(this.build('normal'), 'initial', 0, 'normal'),
  );

  readonly scenarios = SCENARIOS;
  readonly snapshots$ = this.subject.asObservable();

  snapshot(): MonitoringSnapshot {
    return this.subject.getValue();
  }

  selectAsset(id: string | null): void {
    this.emit(selectAsset(this.snapshot().state, id), 'selection');
  }

  focusAlert(alertId: string): void {
    this.emit(focusAlert(this.snapshot().state, alertId), 'focus');
  }

  clearFocus(): void {
    this.emit(focusAlert(this.snapshot().state, null), 'focus');
  }

  applyScenario(scenarioId: string): void {
    const id = resolveScenarioId(scenarioId);
    this.emit(this.build(id), 'scenario', id);
  }

  ngOnDestroy(): void {
    this.subject.complete();
  }

  /** The derived state shares a few constant arrays with the domain module; freeze a copy. */
  private build(id: ScenarioId): MonitoringState {
    return structuredClone(
      buildScenarioState(id, { now: this.options.now(), random: this.options.random }),
    );
  }

  private emit(
    state: MonitoringState,
    reason: MonitoringChangeReason,
    scenarioId = this.snapshot().simulation.scenarioId ?? 'normal',
  ): void {
    if (this.subject.closed || this.subject.isStopped) return;
    const { revision } = this.snapshot();
    this.subject.next(this.createSnapshot(state, reason, revision + 1, scenarioId));
  }

  private createSnapshot(
    state: MonitoringState,
    reason: MonitoringChangeReason,
    revision: number,
    scenarioId: ScenarioId,
  ): MonitoringSnapshot {
    return deepFreeze({
      state,
      reason,
      revision,
      simulation: { isSimulated: true, scenarioId },
    });
  }
}
