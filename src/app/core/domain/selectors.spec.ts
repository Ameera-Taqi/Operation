import { mulberry32 } from './parity/parity-testing';
import { areaHealthRows, contextIncident, openAlertCounts } from './selectors';
import { SCENARIOS, buildScenarioState, focusAlert } from './simulation';

const NOW = Date.UTC(2026, 11, 19, 20, 0, 0);
const build = (id: string) => buildScenarioState(id, { now: NOW, random: mulberry32(1) });

describe('openAlertCounts', () => {
  it.each(SCENARIOS.map((s) => s.id))('counts open alerts by severity in %s', (id) => {
    const state = build(id);
    const open = state.alerts.filter((a) => a.status !== 'resolved');
    const counts = openAlertCounts(state);
    expect(counts.total).toBe(open.length);
    expect(counts.critical).toBe(open.filter((a) => a.severity === 'critical').length);
    expect(counts.warning).toBe(open.filter((a) => a.severity === 'warning').length);
    expect(counts.unavailable).toBe(open.filter((a) => a.severity === 'unavailable').length);
    expect(counts.info).toBe(open.filter((a) => a.severity === 'healthy').length);
    expect(counts.critical + counts.warning + counts.unavailable + counts.info).toBe(counts.total);
  });

  it('excludes resolved alerts', () => {
    const state = build('normal');
    const resolved = { ...state, alerts: state.alerts.map((a) => ({ ...a, status: 'resolved' as const })) };
    expect(openAlertCounts(resolved)).toEqual({ critical: 0, warning: 0, info: 0, unavailable: 0, total: 0 });
  });
});

describe('areaHealthRows', () => {
  it.each(SCENARIOS.map((s) => s.id))('lists every area with its derived status in %s', (id) => {
    const state = build(id);
    const rows = areaHealthRows(state);
    const areas = state.assets.filter((a) => !a.parent);
    expect(rows.map((r) => r.asset)).toEqual(areas);
    for (const row of rows) {
      expect(row.status).toBe(row.asset.status);
      const metrics = state.metrics[row.asset.id];
      expect(row.availability).toBe(metrics ? metrics.values.availability : null);
    }
  });

  it('keeps "not reported" (undefined) distinct from "not measurable" (null)', () => {
    const state = build('normal');
    const id = state.assets.find((a) => !a.parent && state.metrics[a.id])!.id;
    const metrics = state.metrics[id]!;
    const missing = {
      ...state,
      metrics: { ...state.metrics, [id]: { ...metrics, values: { ...metrics.values, availability: undefined } } },
    };
    expect(areaHealthRows(missing).find((r) => r.asset.id === id)!.availability).toBeUndefined();
    const none = { ...state, metrics: { ...state.metrics, [id]: null } };
    expect(areaHealthRows(none).find((r) => r.asset.id === id)!.availability).toBeNull();
  });
});

describe('contextIncident', () => {
  it.each(SCENARIOS.map((s) => s.id))('defaults to the first open alert in %s', (id) => {
    const state = build(id);
    const first = state.alerts.find((a) => a.status !== 'resolved') ?? null;
    const context = contextIncident(state);
    expect(context?.alert ?? null).toBe(first);
    if (context) expect(context.focused).toBe(false);
  });

  it('prefers the focused incident', () => {
    const state = build('dbOutage');
    const target = state.alerts[2]!;
    const context = contextIncident(focusAlert(state, target.id));
    expect(context?.alert.id).toBe(target.id);
    expect(context?.focused).toBe(true);
  });

  it('is null without open alerts', () => {
    const state = build('normal');
    expect(contextIncident({ ...state, alerts: [] })).toBeNull();
  });
});
