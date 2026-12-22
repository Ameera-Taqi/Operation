import { SCENARIOS, buildScenarioState, resolveFocus } from '../../core/domain';
import { alertsFor } from '../../core/domain/monitoring-state';
import { mulberry32 } from '../../core/domain/parity/parity-testing';
import { INITIAL_UI_STATE } from '../../core/state/ui-state';
import { GLOBE, NETWORK_LAYOUT, NETWORK_PARTICLE, PLATFORM } from './config/network-style';
import {
  areaArcLift,
  discToGlobe,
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

  it('counts open incidents per area separately from its health', () => {
    const normal = mapSceneInput(build('normal'), topo, null);
    const dc = normal.areas.find((a) => a.id === 'dc-core')!;
    // A healthy Data Center still shows the open rack-2 warning, without turning unhealthy.
    expect(dc.status).toBe('healthy');
    expect(dc.incidents).toEqual({ count: 1, severity: 'warning' });
    for (const s of SCENARIOS) {
      const state = build(s.id);
      for (const area of mapSceneInput(state, topo, null).areas) {
        const open = alertsFor(state, area.id).filter((a) => a.status !== 'resolved');
        expect(area.incidents.count).toBe(open.length);
        expect(area.incidents.severity === null).toBe(open.length === 0);
      }
    }
    const db = mapSceneInput(build('dbOutage'), topo, null).areas.find(
      (a) => a.id === 'databases',
    )!;
    expect(db.incidents.severity).toBe('critical');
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

  it('splits the visible disc into contiguous angular sectors around the centre group', () => {
    const s = [...sectors(net.groups, net.devices).entries()];
    expect(s.map(([id]) => id)).toEqual(['edge', 'security', 'apps', 'campus', 'wan']);
    expect(s[0]![1].from).toBeCloseTo(NETWORK_LAYOUT.startDeg);
    expect(s.at(-1)![1].to).toBeCloseTo(NETWORK_LAYOUT.startDeg - 360);
    for (let i = 1; i < s.length; i++) expect(s[i]![1].from).toBeCloseTo(s[i - 1]![1].to);
    const count = (hubs: readonly string[]) =>
      net.devices.filter((d) => hubs.includes(d.parent)).length;
    const { devices, hubs } = NETWORK_LAYOUT.sectorWeight;
    const weight = (id: string) => {
      const g = net.groups.find((x) => x.id === id)!;
      return devices * Math.sqrt(Math.max(1, count(g.hubs))) + hubs * g.hubs.length;
    };
    const width = (id: string) => {
      const x = s.find(([g]) => g === id)![1];
      return x.from - x.to;
    };
    expect(width('security') / width('edge')).toBeCloseTo(weight('security') / weight('edge'));
    expect(width('campus') / width('wan')).toBeCloseTo(weight('campus') / weight('wan'));
  });

  it('maps the visible disc onto the camera-facing hemisphere', () => {
    const e = (NETWORK_LAYOUT.viewElevationDeg * Math.PI) / 180;
    const facing = (p: readonly number[]) => {
      const n = globeNormal(p as [number, number, number]);
      return n[1] * Math.sin(e) + n[2] * Math.cos(e);
    };
    expect(facing(globePoint(discToGlobe({ u: 0, v: 0 }), 1))).toBeCloseTo(1);
    const right = globePoint(discToGlobe({ u: 0.5, v: 0 }), 1);
    expect(right[0]).toBeCloseTo(GLOBE.radius * 0.5);
    const up = globePoint(discToGlobe({ u: 0, v: 0.5 }), 1);
    expect(up[1]).toBeGreaterThan(GLOBE.centerY);
    const far = discToGlobe({ u: 3, v: 0 });
    const limit = discToGlobe({ u: NETWORK_LAYOUT.maxRadius, v: 0 });
    expect(far.lon).toBeCloseTo(limit.lon);
    expect(far.lat).toBeCloseTo(limit.lat);
  });

  it('places every hub and device on the front hemisphere, deterministically', () => {
    expect(layout.hubs.size).toBe(11);
    expect(layout.devices.size).toBe(142);
    const e = (NETWORK_LAYOUT.viewElevationDeg * Math.PI) / 180;
    for (const a of [...layout.hubs.values(), ...layout.devices.values()]) {
      const n = globeNormal(globePoint(a));
      expect(n[1] * Math.sin(e) + n[2] * Math.cos(e)).toBeGreaterThan(0.3);
    }
    // Hubs use the disc vertically and horizontally, not only its lower half.
    const hubs = [...layout.hubs.values()].map((a) => globePoint(a, 1));
    const ys = hubs.map((p) => p[1] - GLOBE.centerY);
    const xs = hubs.map((p) => p[0]);
    expect(Math.max(...ys)).toBeGreaterThan(GLOBE.radius * 0.4);
    expect(Math.min(...ys)).toBeLessThan(-GLOBE.radius * 0.2);
    expect(Math.max(...xs)).toBeGreaterThan(GLOBE.radius * 0.4);
    expect(Math.min(...xs)).toBeLessThan(-GLOBE.radius * 0.4);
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

  it('places the platform as a shallow two-row horseshoe around the Data Center', () => {
    const ids = [PLATFORM.centre, ...PLATFORM.left, ...PLATFORM.right];
    const radius = (id: string) => (id === PLATFORM.centre ? 1.6 : 0.6);
    const items = [...ids].reverse().map((id) => ({ id, radius: radius(id) }));
    const arc = platformLayout(items);
    const dc = arc.get(PLATFORM.centre)!;
    expect(dc.x).toBeCloseTo(0);
    expect(dc.z).toBeCloseTo(GLOBE.radius * PLATFORM.centreFactor);
    for (const id of PLATFORM.left) expect(arc.get(id)!.x).toBeLessThan(0);
    for (const id of PLATFORM.right) expect(arc.get(id)!.x).toBeGreaterThan(0);
    for (const side of [PLATFORM.left, PLATFORM.right]) {
      const at = side.map((id) => arc.get(id)!);
      for (let k = 0; k < at.length; k++) {
        // The Data Center stays in front; each side walks outward.
        expect(at[k]!.z).toBeLessThan(dc.z);
        if (k > 0) expect(Math.abs(at[k]!.x)).toBeGreaterThan(Math.abs(at[k - 1]!.x));
        // Same-row neighbours keep their footprints apart horizontally.
        if (k > 1)
          expect(Math.abs(at[k]!.x - at[k - 2]!.x)).toBeGreaterThanOrEqual(
            1.2 + PLATFORM.gap - 1e-9,
          );
      }
      expect(Math.abs(at[0]!.x)).toBeGreaterThanOrEqual(1.6 + 0.6 + PLATFORM.gap - 1e-9);
      expect(at[0]!.z).toBeGreaterThan(at[1]!.z);
    }
    expect(platformLayout(items)).toEqual(arc);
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
