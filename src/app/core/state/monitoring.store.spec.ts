import { Injectable, computed } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';

import { SCENARIOS, buildScenarioState, getEntity, selectAsset } from '../domain';
import { mulberry32 } from '../domain/parity/parity-testing';
import {
  MONITORING_PROVIDER,
  MonitoringProvider,
  MonitoringSnapshot,
  deepFreeze,
  provideMonitoring,
} from '../providers';
import { SeededSimulation } from '../providers/testing';
import { MonitoringStore } from './monitoring.store';

const SEED = 20261219;
const NOW = Date.UTC(2026, 11, 19, 20, 0, 0);
const domainState = (id: string) => buildScenarioState(id, { now: NOW, random: mulberry32(SEED) });

/** A non-simulated source, standing in for a future API or WebSocket provider. */
@Injectable()
class FakeLiveProvider implements MonitoringProvider {
  readonly subject = new BehaviorSubject<MonitoringSnapshot>(
    deepFreeze({
      state: domainState('dbOutage'),
      reason: 'initial',
      revision: 0,
      simulation: { isSimulated: false, scenarioId: null },
    }),
  );
  readonly snapshots$ = this.subject.asObservable();
  readonly scenarios = [];
  readonly calls: string[] = [];

  snapshot(): MonitoringSnapshot {
    return this.subject.getValue();
  }
  selectAsset(id: string | null): void {
    this.calls.push(`select:${id}`);
    const s = this.snapshot();
    this.subject.next({
      ...s,
      state: selectAsset(s.state, id),
      reason: 'selection',
      revision: s.revision + 1,
    });
  }
  focusAlert(alertId: string): void {
    this.calls.push(`focus:${alertId}`);
  }
  clearFocus(): void {
    this.calls.push('clear');
  }
  applyScenario(scenarioId: string): void {
    this.calls.push(`scenario:${scenarioId}`);
  }
}

function simulated() {
  const simulation = new SeededSimulation(SEED, NOW);
  TestBed.configureTestingModule({ providers: [provideMonitoring(), simulation.provide()] });
  return { store: TestBed.inject(MonitoringStore), simulation };
}

describe('MonitoringStore with the simulated provider', () => {
  it('exposes the provider state synchronously as signals', () => {
    const { store } = simulated();
    expect(store.state()).toEqual(domainState('normal'));
    expect(store.lastChange()).toEqual({ reason: 'initial', revision: 0 });
    expect(store.isSimulated()).toBe(true);
    expect(store.scenarioId()).toBe('normal');
    expect(store.systemCounts()).toEqual({
      totalSystems: 142,
      networkDevices: 98,
      securityDevices: 24,
      servers: 20,
    });
    expect(store.scenarios).toBe(SCENARIOS);
  });

  it.each(SCENARIOS.map((s) => s.id))('switches to scenario %s and updates derived state', (id) => {
    const { store, simulation } = simulated();
    simulation.reseed();
    store.applyScenario(id);
    expect(store.scenarioId()).toBe(id);
    expect(store.lastChange().reason).toBe('scenario');
    expect(store.state()).toEqual(domainState(id));
    expect(store.alerts()).toBe(store.state().alerts);
  });

  it('derives KPI status, selection and focus with the M2 selectors', () => {
    const { store } = simulated();
    store.applyScenario('dbOutage');
    expect(store.kpis()).toEqual({ availability: 64.5, responseMs: 890, utilization: 47 });
    expect(store.kpiStatus()).toEqual({
      availability: 'critical',
      responseMs: 'critical',
      utilization: 'healthy',
    });

    store.selectAsset('DB-02');
    expect(store.selectedEntity()).toEqual(getEntity(store.state(), 'DB-02'));
    expect(store.selectedEntity()?.kind).toBe('device');
    expect(store.selectedAreaId()).toBe('databases');
    expect(store.selectedAlerts().map((a) => a.id)).toContain('scn-db');

    store.focusAlert('scn-db');
    expect(store.focus()?.alert.id).toBe('scn-db');
    expect(store.focus()?.pathKind).toBe('failed');
    store.clearFocus();
    expect(store.focus()).toBeNull();
  });

  it('resolves unknown selection and focus ids to nothing', () => {
    const { store } = simulated();
    store.selectAsset('unknown-entity');
    store.focusAlert('unknown-alert');
    expect(store.selectedAssetId()).toBe('unknown-entity');
    expect(store.selectedEntity()).toBeNull();
    expect(store.selectedAreaId()).toBeNull();
    expect(store.focusAlertId()).toBe('unknown-alert');
    expect(store.focus()).toBeNull();
  });

  it('propagates repeated commands through lastChange', () => {
    const { store } = simulated();
    const seen: number[] = [];
    const tracker = computed(() => seen.push(store.lastChange().revision));
    tracker();
    store.focusAlert('a1');
    tracker();
    store.focusAlert('a1');
    tracker();
    tracker();
    expect(seen).toEqual([0, 1, 2]);
    expect(store.focusAlertId()).toBe('a1');
  });

  it('does not notify unrelated selectors on selection or focus changes', () => {
    const { store } = simulated();
    let alertsRuns = 0;
    let entityRuns = 0;
    const alerts = computed(() => (alertsRuns++, store.alerts()));
    const entity = computed(() => (entityRuns++, store.selectedEntity()));
    const kpiStatus = store.kpiStatus();
    alerts();
    store.selectAsset('databases');
    entity();
    store.selectAsset('databases');
    store.focusAlert('a1');
    alerts();
    entity();
    expect(alertsRuns).toBe(1);
    expect(entityRuns).toBe(1);
    expect(store.kpiStatus()).toBe(kpiStatus);
  });

  it('keeps state snapshots immutable', () => {
    const { store } = simulated();
    const before = store.state();
    store.selectAsset('databases');
    expect(before.selectedAssetId).toBeNull();
    expect(store.state()).not.toBe(before);
    expect(Object.isFrozen(store.state())).toBe(true);
  });
});

describe('MonitoringStore with a replacement provider', () => {
  function live() {
    TestBed.configureTestingModule({ providers: [provideMonitoring(FakeLiveProvider)] });
    return {
      store: TestBed.inject(MonitoringStore),
      fake: TestBed.inject(MONITORING_PROVIDER) as FakeLiveProvider,
    };
  }

  it('works unchanged with any MonitoringProvider', () => {
    const { store, fake } = live();
    expect(fake).toBeInstanceOf(FakeLiveProvider);
    expect(store.isSimulated()).toBe(false);
    expect(store.scenarioId()).toBeNull();
    expect(store.scenarios).toEqual([]);
    expect(store.kpis().responseMs).toBe(890);

    store.selectAsset('databases');
    store.focusAlert('scn-db');
    store.clearFocus();
    store.applyScenario('normal');
    expect(fake.calls).toEqual(['select:databases', 'focus:scn-db', 'clear', 'scenario:normal']);
    expect(store.selectedAssetId()).toBe('databases');
    expect(store.lastChange()).toEqual({ reason: 'selection', revision: 1 });
  });

  it('unsubscribes from the provider when the injector is destroyed', () => {
    const { store, fake } = live();
    store.state();
    expect(fake.subject.observed).toBe(true);
    TestBed.resetTestingModule();
    expect(fake.subject.observed).toBe(false);
  });
});
