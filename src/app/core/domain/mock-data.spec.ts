import {
  ALERT_LIBRARY,
  ASSETS,
  BASE_ALERT_IDS,
  CONNECTIONS,
  DEPENDENCIES,
  DEVICES,
  createInitialState,
  generateAttackBars,
  generateTrafficSeries,
} from './mock-data';
import { mulberry32 } from './parity/parity-testing';

describe('mock data inventory', () => {
  const areaIds = ASSETS.filter((a) => a.type !== 'server').map((a) => a.id);
  const allIds = new Set([...ASSETS.map((a) => a.id), ...DEVICES.map((d) => d.id)]);

  it('has 142 monitored devices: 98 network, 24 security, 20 servers', () => {
    expect(DEVICES).toHaveLength(142);
    const count = (c: string) => DEVICES.filter((d) => d.category === c).length;
    expect([count('network'), count('security'), count('server')]).toEqual([98, 24, 20]);
  });

  it('has eleven infrastructure areas plus three racks, all with unique ids', () => {
    expect(areaIds).toHaveLength(11);
    expect(ASSETS.filter((a) => a.type === 'server').map((a) => a.id)).toEqual([
      'rack-1',
      'rack-2',
      'rack-3',
    ]);
    expect(new Set(DEVICES.map((d) => d.id)).size).toBe(DEVICES.length);
  });

  it('references only known entities in every relationship', () => {
    for (const d of DEVICES) {
      expect(areaIds).toContain(d.parent);
      for (const u of d.uplinks) expect(allIds.has(u)).toBe(true);
    }
    for (const c of CONNECTIONS) {
      expect(areaIds).toContain(c.from);
      expect(areaIds).toContain(c.to);
    }
    for (const [id, dependents] of Object.entries(DEPENDENCIES)) {
      expect(allIds.has(id)).toBe(true);
      for (const x of dependents) expect(allIds.has(x)).toBe(true);
    }
  });

  it('references only known entities and relationships in the incident catalogue', () => {
    const linkIds = new Set([
      ...CONNECTIONS.map((c) => c.id),
      ...DEVICES.flatMap((d) => d.uplinks.map((u) => `${d.id}>${u}`)),
    ]);
    for (const alert of Object.values(ALERT_LIBRARY)) {
      for (const id of alert.assetIds) expect(allIds.has(id)).toBe(true);
      for (const id of alert.pathConnIds) expect(linkIds.has(id)).toBe(true);
    }
  });
});

describe('series generators', () => {
  it('are deterministic for the same random source', () => {
    expect(generateTrafficSeries(45, mulberry32(7))).toEqual(
      generateTrafficSeries(45, mulberry32(7)),
    );
    expect(generateAttackBars(24, mulberry32(7))).toEqual(generateAttackBars(24, mulberry32(7)));
  });

  it('keep attack bars within [0.08, 1] and traffic at 45 points', () => {
    const bars = generateAttackBars(24, mulberry32(3));
    expect(bars).toHaveLength(24);
    for (const b of bars) {
      expect(b).toBeGreaterThanOrEqual(0.08);
      expect(b).toBeLessThanOrEqual(1);
    }
    const traffic = generateTrafficSeries(undefined, mulberry32(3));
    expect(traffic.inbound).toHaveLength(45);
    expect(traffic.outbound).toHaveLength(45);
  });
});

describe('createInitialState', () => {
  it('applies the baseline device conditions and base alerts', () => {
    const state = createInitialState(mulberry32(1));
    const statusOf = (id: string) => state.devices.find((d) => d.id === id)?.status;
    expect([statusOf('rack-2'), statusOf('DS-02'), statusOf('AP-31'), statusOf('AP-32')]).toEqual([
      'warning',
      'warning',
      'unavailable',
      'unavailable',
    ]);
    expect(state.alerts.map((a) => a.id)).toEqual(BASE_ALERT_IDS);
    expect(state.selectedAssetId).toBeNull();
    expect(state.focusAlertId).toBeNull();
  });

  it('returns copies that do not share references with the shared templates', () => {
    const state = createInitialState(mulberry32(1));
    state.devices[0]!.status = 'critical';
    state.assets[0]!.status = 'critical';
    state.alerts[0]!.assetIds.push('x');
    expect(DEVICES[0]!.status).toBe('healthy');
    expect(ASSETS[0]!.status).toBe('healthy');
    expect(ALERT_LIBRARY.a1.assetIds).not.toContain('x');
  });
});
