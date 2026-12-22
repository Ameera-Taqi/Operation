import { SCENARIOS, buildScenarioState, resolveFocus } from '../../core/domain';
import { mulberry32 } from '../../core/domain/parity/parity-testing';
import { INITIAL_UI_STATE } from '../../core/state/ui-state';
import { GLOBE, NETWORK_LAYOUT, NETWORK_PARTICLE, PLATFORM } from './config/network-style';
import {
  areaArcLift,
  globeArc,
  globeNormal,
  globePoint,
  networkLayout,
  networkParticlePlan,
  platformLayout,
  sectors,
} from './network-layout';
import { deviceLinkState, detectionPoints, diffSceneInput, mapSceneInput } from './scene-input';

const NOW = Date.UTC(2026, 11, 19, 20);
const build = (id: string) => buildScenarioState(id, { now: NOW, random: mulberry32(1) });
const topo = { vizMode: 'topology' as const, hoveredId: null, layers: INITIAL_UI_STATE.layers };
const network = (id = 'normal') => mapSceneInput(build(id), topo, null).network!;

describe('network scene input', () => {
  it('maps all 142 devices and every device uplink, only in the topology mode', () => {
    const state = build('normal');
    const net = network();
    expect(net.devices).toHaveLength(142);
    expect(net.devices.map((d) => d.id)).toEqual(state.devices.map((d) => d.id));
    const uplinks = state.devices.reduce((n, d) => n + d.uplinks.length, 0);
    expect(net.deviceLinks).toHaveLength(uplinks);
    for (const l of net.deviceLinks) {
      const link = state.links.find((x) => x.id === l.id)!;
      expect([link.from, link.to]).toEqual([l.from, l.to]);
      expect(l.state).toBe(deviceLinkState(link));
    }
    expect(net.groups.flatMap((g) => g.hubs).sort()).toEqual(
      state.assets
        .filter((a) => !a.parent)
        .map((a) => a.id)
        .sort(),
    );
    const infra = { ...topo, vizMode: 'infrastructure' as const };
    expect(mapSceneInput(state, infra, null).network).toBeNull();
  });

  it('lists the entities connected to the selection through defined relationships', () => {
    const state = { ...build('normal'), selectedAssetId: 'DS-02' };
    const net = mapSceneInput(state, topo, null).network!;
    const expected = state.links
      .filter((l) => l.from === 'DS-02' || l.to === 'DS-02')
      .map((l) => (l.from === 'DS-02' ? l.to : l.from));
    expect([...net.connected].sort()).toEqual([...new Set(expected)].sort());
  });

  it('carries confidence, lifecycle and detection points of the focused incident', () => {
    const facts = (scenario: string, alertId: string) => {
      const base = build(scenario);
      const state = { ...base, focusAlertId: alertId };
      return mapSceneInput(state, topo, resolveFocus(state)).emphasis.focus!;
    };
    const cyber = facts('cyberThreat', 'scn-cyber');
    expect(cyber.threat).toMatchObject({
      security: true,
      severity: 'critical',
      confirmed: false,
      lifecycle: 'investigating',
      detectionIds: ['IDS-02'],
    });
    expect([...cyber.linkIds]).toEqual(['c-inet-fw', 'c-fw-ids']);
    const blocked = facts('threatBlocked', 'scn-block');
    expect(blocked.threat).toMatchObject({
      confirmed: true,
      lifecycle: 'contained',
      detectionIds: ['FW-01', 'FW-02'],
    });
    const db = facts('dbOutage', 'scn-db');
    expect(db.threat.security).toBe(false);
    expect(db.threat.detectionIds).toEqual([]);
  });

  it('marks detection points only from the alert source and its affected entities', () => {
    const parent = (id: string) => ({ 'IDS-02': 'ids-ips', 'FW-01': 'firewall' })[id];
    expect(
      detectionPoints({ sourceKey: 'source.ids', assetIds: ['IDS-02', 'firewall'] }, parent),
    ).toEqual(['IDS-02']);
    expect(
      detectionPoints({ sourceKey: 'source.firewall', assetIds: ['firewall'] }, parent),
    ).toEqual(['firewall']);
    expect(detectionPoints({ sourceKey: 'source.ids', assetIds: ['firewall'] }, parent)).toEqual(
      [],
    );
    expect(detectionPoints({ sourceKey: 'source.nms', assetIds: ['DS-01'] }, parent)).toEqual([]);
  });

  it('reports device status changes and ignores focus object identity', () => {
    const normal = mapSceneInput(build('normal'), topo, null);
    const outage = mapSceneInput(build('networkDisconnect'), topo, null);
    expect(diffSceneInput(normal, outage)).toMatchObject({ structure: false, status: true });
    const state = { ...build('dbOutage'), focusAlertId: 'scn-db' as const };
    const a = mapSceneInput(state, topo, resolveFocus(state));
    const b = mapSceneInput(state, topo, resolveFocus(state));
    expect(a.emphasis.focus).not.toBe(b.emphasis.focus);
    expect(diffSceneInput(a, b).emphasis).toBe(false);
  });
});

describe('network layout (NETWORK §4)', () => {
  const net = network();
  const layout = networkLayout(net.groups, net.devices);

  it('splits the front hemisphere into contiguous group sectors in group order', () => {
    const s = [...sectors(net.groups, net.devices).entries()];
    expect(s.map(([id]) => id)).toEqual([
      'edge',
      'security',
      'datacenter',
      'apps',
      'campus',
      'wan',
    ]);
    expect(s[0]![1].from).toBeCloseTo(NETWORK_LAYOUT.longitude[0]);
    expect(s.at(-1)![1].to).toBeCloseTo(NETWORK_LAYOUT.longitude[1]);
    for (let i = 1; i < s.length; i++) expect(s[i]![1].from).toBeCloseTo(s[i - 1]![1].to);
    // Screen-space width (sine of longitude) follows 0.6 × √devices + 1.2 × hubs.
    const count = (hubs: readonly string[]) =>
      net.devices.filter((d) => hubs.includes(d.parent)).length;
    const weight = (id: string) => {
      const g = net.groups.find((x) => x.id === id)!;
      return 0.6 * Math.sqrt(Math.max(1, count(g.hubs))) + 1.2 * g.hubs.length;
    };
    const screen = (id: string) => {
      const x = s.find(([g]) => g === id)![1];
      return Math.sin((x.to * Math.PI) / 180) - Math.sin((x.from * Math.PI) / 180);
    };
    expect(screen('datacenter') / screen('edge')).toBeCloseTo(
      weight('datacenter') / weight('edge'),
    );
    expect(screen('campus') / screen('wan')).toBeCloseTo(weight('campus') / weight('wan'));
  });

  it('places every hub and device on the front hemisphere, deterministically', () => {
    expect(layout.hubs.size).toBe(11);
    expect(layout.devices.size).toBe(142);
    for (const a of [...layout.hubs.values(), ...layout.devices.values()]) {
      expect(Math.abs(a.lon)).toBeLessThanOrEqual(85);
      expect(Math.abs(a.lat)).toBeLessThanOrEqual(75);
      expect(globePoint(a)[2]).toBeGreaterThan(0);
    }
    expect(networkLayout(net.groups, net.devices)).toEqual(layout);
  });

  it('keeps node positions stable across scenarios', () => {
    for (const s of SCENARIOS) {
      const other = network(s.id);
      expect(networkLayout(other.groups, other.devices).devices).toEqual(layout.devices);
    }
  });

  it('draws each device around its own area hub and keeps hubs apart', () => {
    for (const d of net.devices) expect(layout.hubOf.get(d.id)).toBe(d.parent);
    const hubs = [...layout.hubs.values()].map((a) => globePoint(a));
    for (let i = 0; i < hubs.length; i++)
      for (let j = i + 1; j < hubs.length; j++) {
        const [a, b] = [hubs[i]!, hubs[j]!];
        expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeGreaterThan(0.6);
      }
  });

  it('places the platform on a front arc, Data Center centred, footprints apart', () => {
    const items = [...PLATFORM.order].reverse().map((id) => ({
      id,
      radius: id === 'dc-core' ? 1.6 : 0.6,
    }));
    const arc = platformLayout(items);
    expect(arc.get('dc-core')!.x).toBeCloseTo(0);
    expect(arc.get('dc-core')!.z).toBeGreaterThanOrEqual(GLOBE.radius * PLATFORM.radiusFactor);
    expect(arc.get('internet')!.x).toBeLessThan(0);
    expect(arc.get('branches')!.x).toBeGreaterThan(0);
    const order = PLATFORM.order.map((id) => ({ id, ...arc.get(id)! }));
    for (let i = 1; i < order.length; i++) {
      const [a, b] = [order[i - 1]!, order[i]!];
      const ra = items.find((x) => x.id === a.id)!.radius;
      const rb = items.find((x) => x.id === b.id)!.radius;
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(ra + rb);
      expect(b.angle).toBeGreaterThan(a.angle);
    }
    for (const p of arc.values())
      expect(Math.abs(p.angle)).toBeLessThanOrEqual((PLATFORM.spanDeg * Math.PI) / 180 + 1e-9);
  });
});

describe('globe arcs and pulses (NETWORK §5–§6)', () => {
  it('interpolates great circles with a sine lift', () => {
    const a = globePoint({ lon: -40, lat: 10 });
    const b = globePoint({ lon: 30, lat: -5 });
    const lift = areaArcLift(a, b);
    const arc = globeArc(a, b, lift, 33);
    expect(arc[0]).toEqual(a.map((v) => expect.closeTo(v, 6)));
    expect(arc.at(-1)).toEqual(b.map((v) => expect.closeTo(v, 6)));
    const r = (p: readonly number[]) => Math.hypot(p[0]!, p[1]! - GLOBE.centerY, p[2]!);
    expect(r(arc[16]!) - r(a)).toBeCloseTo(lift, 2);
    const n = globeNormal(a);
    expect(Math.hypot(...n)).toBeCloseTo(1);
  });

  it('follows the legacy topology counts and hides pulses on unavailable links', () => {
    const net = network('networkDisconnect');
    const area = mapSceneInput(build('networkDisconnect'), topo, null).links;
    const plan = networkParticlePlan(area, net.deviceLinks);
    expect(plan.length).toBeLessThanOrEqual(NETWORK_PARTICLE.max);
    for (const [i, link] of area.entries()) {
      const n = plan.filter((p) => p.linkIndex === i).length;
      expect(n).toBe(link.state === 'unavailable' ? 0 : link.state === 'critical' ? 3 : 2);
    }
    const down = net.deviceLinks.findIndex((l) => l.state === 'unavailable');
    if (down >= 0) expect(plan.some((p) => p.linkIndex === area.length + down)).toBe(false);
    const areaOnly = networkParticlePlan(area, net.deviceLinks, { areaOnly: true });
    expect(areaOnly.every((p) => p.linkIndex < area.length)).toBe(true);
    const dimmed = networkParticlePlan(area, net.deviceLinks, { dim: () => 0.08 });
    expect(dimmed.every((p) => p.dim === 0.08)).toBe(true);
  });
});
