import { createInitialState } from './mock-data';
import {
  alertsFor,
  connectedIds,
  deriveMonitoringState,
  getAreaOf,
  getEntity,
  resolveFocus,
} from './monitoring-state';
import { mulberry32 } from './parity/parity-testing';
import { SCENARIOS, buildScenarioState } from './simulation';

const NOW = Date.UTC(2026, 11, 19, 20, 0, 0);

describe('deriveMonitoringState', () => {
  it('does not modify its input', () => {
    const raw = createInitialState(mulberry32(1));
    raw.devices.find((d) => d.id === 'DB-01')!.status = 'critical';
    const copy = structuredClone(raw);
    deriveMonitoringState(raw, NOW);
    expect(raw).toEqual(copy);
  });

  it('keeps the rounded health distribution at exactly 100 % in every scenario', () => {
    for (const s of SCENARIOS) {
      const state = buildScenarioState(s.id, { now: NOW, random: mulberry32(1) });
      const sum = Object.values(state.distributionPct).reduce((a, b) => a + b, 0);
      expect(sum).toBe(100);
      expect(Object.values(state.distribution).reduce((a, b) => a + b, 0)).toBe(
        state.systemCounts.totalSystems,
      );
    }
  });

  it('clears a focus that no longer matches an alert', () => {
    const raw = createInitialState(mulberry32(1));
    raw.focusAlertId = 'scn-db';
    expect(deriveMonitoringState(raw, NOW).focusAlertId).toBeNull();
    raw.focusAlertId = 'a1';
    expect(deriveMonitoringState(raw, NOW).focusAlertId).toBe('a1');
  });

  it('times alerts from the scenario start', () => {
    const state = buildScenarioState('normal', { now: NOW, random: mulberry32(1) });
    for (const a of state.alerts) expect(a.detectedAt).toBe(NOW - a.minutesAgo * 60000);
  });
});

describe('selectors', () => {
  const state = buildScenarioState('dbOutage', { now: NOW, random: mulberry32(1) });

  it('resolve racks as devices and areas as assets', () => {
    expect(getEntity(state, 'rack-2')?.kind).toBe('device');
    expect(getEntity(state, 'databases')?.kind).toBe('asset');
    expect(getEntity(state, 'nope')).toBeNull();
    expect(getAreaOf(state, 'DB-03')).toBe('databases');
    expect(getAreaOf(state, 'nope')).toBeNull();
  });

  it('find related alerts and defined connections', () => {
    expect(alertsFor(state, 'databases').map((a) => a.id)).toContain('scn-db');
    expect(connectedIds(state, 'DB-02')).toEqual(['databases', 'DB-01']);
  });

  it('resolve an incident focus with only the reported path', () => {
    const focus = resolveFocus(state, 'scn-db');
    expect([...(focus?.connIds ?? [])]).toEqual(['c-db-dc', 'c-db-core', 'c-app-db']);
    expect(focus?.pathKind).toBe('failed');
    expect(resolveFocus(state, 'a2')?.pathKind).toBeNull();
  });
});
