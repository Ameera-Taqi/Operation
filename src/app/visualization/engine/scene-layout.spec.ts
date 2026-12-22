import { SCENARIOS, buildScenarioState, resolveFocus } from '../../core/domain';
import { mulberry32 } from '../../core/domain/parity/parity-testing';
import { INITIAL_UI_STATE } from '../../core/state/ui-state';
import { CAMERA_PRESETS } from './config/camera-presets';
import { LAYOUT, LINK, LINK_COLOR, PARTICLE, STATUS_COLOR } from './config/scene-style';
import { KPI_STATUS_COLOR } from '../../core/domain/kpi-thresholds';
import {
  bestSpread,
  hash01,
  layoutAspect,
  linkCurve,
  particlePlan,
  rimPoint,
  type AreaFootprint,
} from './layout';
import { mapSceneInput, type SceneLink } from './scene-input';

const NOW = Date.UTC(2026, 11, 19, 20);
const ui = { vizMode: INITIAL_UI_STATE.vizMode, hoveredId: null, layers: INITIAL_UI_STATE.layers };
const build = (id: string) => buildScenarioState(id, { now: NOW, random: mulberry32(1) });
const preset = CAMERA_PRESETS.design02;

const footprints = (): AreaFootprint[] =>
  mapSceneInput(build('normal'), ui, null).areas.map((a) => ({
    x: a.x,
    z: a.z,
    radius: 1.2,
    top: 1.8,
  }));

describe('scene style', () => {
  it('uses the domain status colours and the legacy link palette', () => {
    expect(STATUS_COLOR).toBe(KPI_STATUS_COLOR);
    expect(LINK_COLOR.healthy).toBe(KPI_STATUS_COLOR.healthy);
    expect(LINK_COLOR.critical).toBe(KPI_STATUS_COLOR.critical);
    expect(LINK_COLOR.traffic).toBe('#27c5ff');
  });
});

describe('adaptive layout spread (legacy _bestSpread)', () => {
  it('starts at the base spread and only grows within the caps', () => {
    const areas = footprints();
    for (const aspect of [0.8, 1.2, 1.6, 2.2, 3.5]) {
      const s = bestSpread(areas, preset, aspect);
      expect(s.x).toBeGreaterThanOrEqual(LAYOUT.baseSpread.x);
      expect(s.z).toBeGreaterThanOrEqual(LAYOUT.baseSpread.z);
      expect(s.x).toBeLessThanOrEqual(LAYOUT.maxSpread.x);
      expect(s.z).toBeLessThanOrEqual(LAYOUT.maxSpread.z);
    }
  });

  it('spreads along x for wide stages and along z for tall ones', () => {
    const areas = footprints();
    const wide = bestSpread(areas, preset, 3);
    const tall = bestSpread(areas, preset, 0.9);
    expect(wide.x).toBeGreaterThan(LAYOUT.baseSpread.x);
    expect(wide.z).toBe(LAYOUT.baseSpread.z);
    expect(tall.z).toBeGreaterThan(LAYOUT.baseSpread.z);
    expect(tall.x).toBe(LAYOUT.baseSpread.x);
    expect(layoutAspect(areas, preset, wide)).toBeGreaterThan(layoutAspect(areas, preset, tall));
  });

  it('falls back to the base spread without areas or a valid aspect', () => {
    expect(bestSpread([], preset, 2)).toEqual(LAYOUT.baseSpread);
    expect(bestSpread(footprints(), preset, Number.NaN)).toEqual(LAYOUT.baseSpread);
  });
});

describe('connection curves', () => {
  it('runs a lifted quadratic Bézier between the rim points (legacy lift)', () => {
    const a = [0, 0.1, 0] as const;
    const b = [4, 0.1, 0] as const;
    const points = linkCurve(a, b);
    expect(points).toHaveLength(LINK.samples);
    expect(points[0]).toEqual(a);
    expect(points.at(-1)![0]).toBeCloseTo(4);
    const peak = Math.max(...points.map((p) => p[1]));
    // The curve reaches half of the control point's lift.
    expect(peak).toBeCloseTo(0.1 + (LINK.lift.base + 4 * LINK.lift.perUnit) / 2, 2);
  });

  it('places end points on the plinth rim facing the other area', () => {
    expect(rimPoint({ x: 0, z: 0 }, { x: 3, z: 4 }, 1, 0.2)).toEqual([0.6, 0.2, 0.8]);
  });
});

describe('traffic particles (legacy counts, deterministic phases)', () => {
  const link = (id: string, state: SceneLink['state'], kind: SceneLink['kind']): SceneLink => ({
    id,
    from: 'a',
    to: 'b',
    state,
    kind,
  });

  it('applies the legacy count and speed rules', () => {
    const plan = particlePlan([
      link('crit', 'critical', 'internal'),
      link('edge', 'traffic', 'edge'),
      link('data', 'traffic', 'data'),
      link('vpn', 'healthy', 'vpn'),
      link('warn', 'warning', 'service'),
      link('down', 'unavailable', 'edge'),
    ]);
    const count = (i: number) => plan.filter((p) => p.linkIndex === i).length;
    expect([0, 1, 2, 3, 4, 5].map(count)).toEqual([3, 2, 2, 1, 1, 0]);
    const speeds = (i: number) => plan.filter((p) => p.linkIndex === i).map((p) => p.speed);
    for (const s of speeds(0))
      expect(Math.abs(s / PARTICLE.speed.critical - 1)).toBeLessThanOrEqual(PARTICLE.jitter);
    for (const s of speeds(4))
      expect(Math.abs(s / PARTICLE.speed.warning - 1)).toBeLessThanOrEqual(PARTICLE.jitter);
    for (const s of speeds(3))
      expect(Math.abs(s / PARTICLE.speed.normal - 1)).toBeLessThanOrEqual(PARTICLE.jitter);
    expect(plan.filter((p) => p.linkIndex === 3)[0]!.color).toBe('traffic');
    expect(plan.filter((p) => p.linkIndex === 0)[0]!.color).toBe('critical');
    for (const p of plan) {
      expect(p.phase).toBeGreaterThanOrEqual(0);
      expect(p.phase).toBeLessThan(1);
    }
  });

  it('is reproducible and hides pulses on dimmed links', () => {
    const links = [link('a', 'traffic', 'edge'), link('b', 'healthy', 'wan')];
    expect(particlePlan(links)).toEqual(particlePlan(links));
    expect(particlePlan(links, (l) => l.id === 'a').every((p) => p.linkIndex === 1)).toBe(true);
    expect(hash01('c-inet-fw')).toBe(hash01('c-inet-fw'));
    expect(hash01('x')).not.toBe(hash01('y'));
  });

  it.each(SCENARIOS.map((s) => s.id))(
    'stays within the instance budget and skips unavailable links in %s',
    (id) => {
      const state = build(id);
      const input = mapSceneInput(state, ui, resolveFocus(state));
      const plan = particlePlan(input.links);
      expect(plan.length).toBeLessThanOrEqual(PARTICLE.maxInstances);
      for (const p of plan) expect(input.links[p.linkIndex]!.state).not.toBe('unavailable');
    },
  );
});
