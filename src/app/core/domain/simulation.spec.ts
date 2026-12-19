import { ALERT_LIBRARY, ASSETS, CONNECTIONS, DEVICES, SERVICES } from './mock-data';
import { resolveFocus } from './monitoring-state';
import { mulberry32 } from './parity/parity-testing';
import {
  SCENARIOS,
  buildScenarioState,
  focusAlert,
  isScenarioId,
  nowAction,
  resolveScenarioId,
  selectAsset,
} from './simulation';

const NOW = Date.UTC(2026, 11, 19, 20, 0, 0);
const build = (id: string, seed = 1) =>
  buildScenarioState(id, { now: NOW, random: mulberry32(seed) });

describe('scenarios', () => {
  it('defines the ten legacy scenarios', () => {
    expect(SCENARIOS.map((s) => s.id)).toEqual([
      'normal',
      'dbOutage',
      'serverFailure',
      'networkDisconnect',
      'highLatency',
      'appOutage',
      'cyberThreat',
      'serviceDegradation',
      'threatBlocked',
      'recovery',
    ]);
    for (const s of SCENARIOS) expect(isScenarioId(s.id)).toBe(true);
  });

  it('falls back to normal for unknown ids, including inherited object keys', () => {
    expect(resolveScenarioId('bogus')).toBe('normal');
    expect(resolveScenarioId('toString')).toBe('normal');
    expect(resolveScenarioId('dbOutage')).toBe('dbOutage');
  });

  it('is deterministic for the same clock and random seed', () => {
    for (const s of SCENARIOS) expect(build(s.id, 5)).toEqual(build(s.id, 5));
  });

  it('starts every scenario without selection or focus and with the scenario clock', () => {
    for (const s of SCENARIOS) {
      const state = build(s.id);
      expect(state.selectedAssetId).toBeNull();
      expect(state.focusAlertId).toBeNull();
      expect(state.scenarioStartedAt).toBe(NOW);
      expect(state.generatedAt).toBe(NOW);
    }
  });

  it('never mutates the shared templates', () => {
    const before = structuredClone({ ASSETS, CONNECTIONS, DEVICES, SERVICES, ALERT_LIBRARY });
    for (const s of SCENARIOS) build(s.id);
    expect({ ASSETS, CONNECTIONS, DEVICES, SERVICES, ALERT_LIBRARY }).toEqual(before);
  });
});

describe('nowAction', () => {
  it('stamps the scenario clock as local HH:MM', () => {
    const d = new Date(NOW);
    const expected = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    expect(nowAction('action.fwBlock', NOW)).toEqual({
      id: 'act-action.fwBlock',
      textKey: 'action.fwBlock',
      time: expected,
    });
  });
});

describe('selection and incident focus', () => {
  it('returns new states and leaves the input unchanged', () => {
    const state = build('dbOutage');
    const selected = selectAsset(state, 'databases');
    const focused = focusAlert(selected, 'scn-db');
    expect(state.selectedAssetId).toBeNull();
    expect(state.focusAlertId).toBeNull();
    expect(focused.selectedAssetId).toBe('databases');
    expect(focused.focusAlertId).toBe('scn-db');
    expect(resolveFocus(focused)?.alert.id).toBe('scn-db');
  });

  it('stores unknown focus ids as given; focus resolution then yields nothing', () => {
    const focused = focusAlert(build('normal'), 'unknown-alert');
    expect(focused.focusAlertId).toBe('unknown-alert');
    expect(resolveFocus(focused)).toBeNull();
  });
});
