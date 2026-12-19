import { TestBed } from '@angular/core/testing';

import { ASSETS, DATA_QUALITY, SCENARIOS, buildScenarioState } from '../domain';
import meta from '../domain/parity/golden/meta.json';
import appOutage from '../domain/parity/golden/scenarios/appOutage.json';
import cyberThreat from '../domain/parity/golden/scenarios/cyberThreat.json';
import dbOutage from '../domain/parity/golden/scenarios/dbOutage.json';
import highLatency from '../domain/parity/golden/scenarios/highLatency.json';
import networkDisconnect from '../domain/parity/golden/scenarios/networkDisconnect.json';
import normal from '../domain/parity/golden/scenarios/normal.json';
import recovery from '../domain/parity/golden/scenarios/recovery.json';
import serverFailure from '../domain/parity/golden/scenarios/serverFailure.json';
import serviceDegradation from '../domain/parity/golden/scenarios/serviceDegradation.json';
import threatBlocked from '../domain/parity/golden/scenarios/threatBlocked.json';
import { mulberry32, normalizeActionTimes, toSnapshot } from '../domain/parity/parity-testing';
import { getAreaOf, resolveFocus } from '../domain/monitoring-state';
import { ScenarioId } from '../models';
import { MONITORING_PROVIDER, MonitoringSnapshot } from './monitoring-provider';
import { provideMonitoring } from './provide-monitoring';
import { SimulatedMonitoringProvider } from './simulated-monitoring-provider';
import { SeededSimulation } from './testing';

type Json = Record<string, unknown>;
const GOLDEN = {
  normal,
  dbOutage,
  serverFailure,
  networkDisconnect,
  highLatency,
  appOutage,
  cyberThreat,
  serviceDegradation,
  threatBlocked,
  recovery,
} as unknown as Record<ScenarioId, { state: Json; interaction: Json }>;

const SAME_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone === meta.timeZone;
const comparable = <T>(value: T): T => (SAME_TIME_ZONE ? value : normalizeActionTimes(value));

const focusSummary = (snapshot: MonitoringSnapshot) => {
  const f = resolveFocus(snapshot.state);
  return f
    ? {
        alertId: f.alert.id,
        ids: f.ids,
        areaIds: f.areaIds,
        connIds: f.connIds,
        linkIds: f.linkIds,
        pathKind: f.pathKind,
      }
    : null;
};

function setup() {
  const simulation = new SeededSimulation(meta.seed, meta.fixedNow);
  TestBed.configureTestingModule({ providers: [provideMonitoring(), simulation.provide()] });
  const provider = TestBed.inject(MONITORING_PROVIDER);
  const emitted: MonitoringSnapshot[] = [];
  const subscription = provider.snapshots$.subscribe((s) => emitted.push(s));
  return { provider, simulation, emitted, subscription };
}

describe('SimulatedMonitoringProvider', () => {
  it('is registered behind MONITORING_PROVIDER', () => {
    const { provider } = setup();
    expect(provider).toBeInstanceOf(SimulatedMonitoringProvider);
    expect(TestBed.inject(SimulatedMonitoringProvider)).toBe(provider);
  });

  it('starts in the normal scenario, built by the M2 domain', () => {
    const { provider, emitted } = setup();
    const first = emitted[0]!;
    expect(emitted).toHaveLength(1);
    expect(first.reason).toBe('initial');
    expect(first.revision).toBe(0);
    expect(first.simulation).toEqual({ isSimulated: true, scenarioId: 'normal' });
    expect(first.state).toEqual(
      buildScenarioState('normal', { now: meta.fixedNow, random: mulberry32(meta.seed) }),
    );
    expect(provider.snapshot()).toBe(first);
    expect(provider.scenarios).toBe(SCENARIOS);
  });

  describe.each(SCENARIOS.map((s) => s.id))('scenario %s', (id) => {
    it('matches the legacy golden state and interaction sequence', () => {
      const { provider, simulation, emitted } = setup();
      const golden = GOLDEN[id];

      simulation.reseed();
      provider.applyScenario(id);
      const applied = provider.snapshot();
      expect(applied.reason).toBe('scenario');
      expect(applied.simulation.scenarioId).toBe(id);
      expect(comparable({ state: toSnapshot(applied.state) })).toStrictEqual(
        comparable({ state: golden.state }),
      );

      const first = applied.state.alerts[0]!;
      provider.selectAsset(first.assetIds[0] ?? null);
      provider.focusAlert(first.id);
      const focused = provider.snapshot();
      const afterUnknown = (provider.focusAlert('unknown-alert'), provider.snapshot());
      provider.selectAsset(null);
      provider.clearFocus();
      const cleared = provider.snapshot();
      provider.applyScenario(id);
      const reapplied = provider.snapshot();

      expect(
        toSnapshot({
          afterSelectAndFocus: {
            selectedAssetId: focused.state.selectedAssetId,
            focusAlertId: focused.state.focusAlertId,
            focus: focusSummary(focused),
            selectedArea: getAreaOf(focused.state, focused.state.selectedAssetId as string),
          },
          afterUnknownFocus: {
            focusAlertId: afterUnknown.state.focusAlertId,
            focus: focusSummary(afterUnknown),
          },
          afterClear: {
            selectedAssetId: cleared.state.selectedAssetId,
            focusAlertId: cleared.state.focusAlertId,
          },
          afterScenarioReapply: {
            selectedAssetId: reapplied.state.selectedAssetId,
            focusAlertId: reapplied.state.focusAlertId,
          },
        }),
      ).toStrictEqual(golden.interaction);
      expect(emitted.map((s) => s.reason)).toEqual([
        'initial',
        'scenario',
        'selection',
        'focus',
        'focus',
        'selection',
        'focus',
        'scenario',
      ]);
      expect(emitted.map((s) => s.revision)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    });
  });

  it('falls back to normal for unknown scenario ids', () => {
    const { provider } = setup();
    provider.applyScenario('bogus');
    expect(provider.snapshot().simulation.scenarioId).toBe('normal');
    provider.applyScenario('toString');
    expect(provider.snapshot().simulation.scenarioId).toBe('normal');
  });

  it('emits for every command, including repeated identical ones', () => {
    const { provider, emitted } = setup();
    provider.selectAsset('databases');
    provider.selectAsset('databases');
    provider.focusAlert('a1');
    provider.focusAlert('a1');
    provider.clearFocus();
    provider.clearFocus();
    expect(emitted.slice(1).map((s) => [s.reason, s.revision])).toEqual([
      ['selection', 1],
      ['selection', 2],
      ['focus', 3],
      ['focus', 4],
      ['focus', 5],
      ['focus', 6],
    ]);
    expect(new Set(emitted).size).toBe(emitted.length);
  });

  it('stores ids as given, like the legacy engine', () => {
    const { provider } = setup();
    provider.selectAsset('unknown-entity');
    provider.focusAlert('unknown-alert');
    expect(provider.snapshot().state.selectedAssetId).toBe('unknown-entity');
    expect(provider.snapshot().state.focusAlertId).toBe('unknown-alert');
  });

  it('emits deeply frozen snapshots and never changes earlier ones', () => {
    const { provider } = setup();
    const before = provider.snapshot();
    provider.selectAsset('databases');
    const after = provider.snapshot();

    expect(before.state.selectedAssetId).toBeNull();
    expect(after.state.selectedAssetId).toBe('databases');
    expect(after.state.alerts).toBe(before.state.alerts);
    for (const value of [
      after,
      after.state,
      after.state.devices[0],
      after.state.kpis,
      after.simulation,
    ]) {
      expect(Object.isFrozen(value)).toBe(true);
    }
    expect(() => {
      (after.state.devices[0] as { status: string }).status = 'critical';
    }).toThrow(TypeError);
  });

  it('leaves the shared domain constants mutable and unchanged', () => {
    const { provider } = setup();
    provider.applyScenario('dbOutage');
    expect(Object.isFrozen(ASSETS)).toBe(false);
    expect(Object.isFrozen(ASSETS[0])).toBe(false);
    for (const missing of Object.values(DATA_QUALITY.missing)) {
      expect(Object.isFrozen(missing)).toBe(false);
    }
  });

  it('replays the current snapshot to late subscribers and stops after unsubscribe', () => {
    const { provider, emitted, subscription } = setup();
    provider.applyScenario('dbOutage');
    const late: MonitoringSnapshot[] = [];
    const lateSubscription = provider.snapshots$.subscribe((s) => late.push(s));
    expect(late).toEqual([provider.snapshot()]);

    subscription.unsubscribe();
    provider.selectAsset('databases');
    expect(emitted).toHaveLength(2);
    expect(late).toHaveLength(2);
    lateSubscription.unsubscribe();
  });

  it('completes the stream and ignores commands once destroyed', () => {
    const { provider, emitted } = setup();
    let completed = false;
    provider.snapshots$.subscribe({ complete: () => (completed = true) });
    const last = provider.snapshot();

    TestBed.resetTestingModule();

    expect(completed).toBe(true);
    provider.selectAsset('databases');
    provider.applyScenario('dbOutage');
    expect(provider.snapshot()).toBe(last);
    expect(emitted).toHaveLength(1);
  });
});
