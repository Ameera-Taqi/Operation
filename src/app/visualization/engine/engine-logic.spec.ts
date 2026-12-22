import {
  ASSET_DISPLAY_SCALE,
  LED_EMISSIVE,
  LIBRARY_ID,
  LIBRARY_IDS,
  emissiveFor,
  envIntensityFor,
  libraryUrl,
  modelScale,
} from './config/asset-library';
import { CAMERA_PRESETS } from './config/camera-presets';
import { countOverlaps, declutterLabels } from './declutter';
import { easeInOutCubic, fitOrthographic, projectOrtho, viewBasis, viewDirection } from './framing';
import { loopMode } from './motion-policy';
import { GOVERNOR, QualityGovernor, percentile, qualitySettings } from './quality-governor';

describe('asset library configuration', () => {
  it('maps every area type except racks to one of the eleven library models', () => {
    expect(new Set(LIBRARY_IDS).size).toBe(11);
    expect(LIBRARY_ID.server).toBeUndefined();
    expect(libraryUrl('data_center')).toBe('assets/models/library/data_center_v01.glb');
  });

  it('keeps the legacy scale calibration', () => {
    expect(modelScale('data_center')).toBeCloseTo(1.22 * ASSET_DISPLAY_SCALE);
    expect(modelScale('vpn')).toBeCloseTo(1.04 * ASSET_DISPLAY_SCALE);
  });

  it('calibrates emissive and reflection strength by material name only', () => {
    expect(emissiveFor('OMC_LED_Green', 5)).toBe(LED_EMISSIVE);
    expect(emissiveFor('OMC_CyanEmit', 10)).toBe(0.9);
    expect(emissiveFor('OMC_Unknown', 2)).toBeCloseTo(0.64);
    expect(emissiveFor('OMC_Unknown', 10)).toBe(1);
    expect(envIntensityFor('OMC_CloudGlass', 0, true)).toBe(1.0);
    expect(envIntensityFor('OMC_Steel', 1, false)).toBe(1.1);
    expect(envIntensityFor('OMC_NavyMetal', 0.9, false)).toBe(0.95);
    expect(envIntensityFor('OMC_Plastic', 0.1, false)).toBe(0.45);
    expect(envIntensityFor('OMC_LED_Green', 0, false)).toBe(0.3);
  });
});

describe('orthographic framing', () => {
  const preset = CAMERA_PRESETS.design02;
  const bounds = { minX: -7, maxX: 7, minZ: -5.5, maxZ: 4.8, height: 2 };
  const corners = () =>
    [bounds.minX, bounds.maxX].flatMap((x) =>
      [0, bounds.height].flatMap((y) => [bounds.minZ, bounds.maxZ].map((z) => [x, y, z] as const)),
    );

  it('builds an orthonormal camera basis with world up', () => {
    const dir = viewDirection(0, 35);
    const { right, up } = viewBasis(dir);
    expect(right[0]).toBeCloseTo(1);
    expect(up[1]).toBeGreaterThan(0);
    expect(right[0] * up[0] + right[1] * up[1] + right[2] * up[2]).toBeCloseTo(0);
    expect(dir[0] * up[0] + dir[1] * up[1] + dir[2] * up[2]).toBeCloseTo(0);
  });

  it.each([
    [
      { width: 1088, height: 716 },
      { top: 0, right: 0, bottom: 0, left: 0 },
    ],
    [
      { width: 1088, height: 716 },
      { top: 60, right: 70, bottom: 56, left: 64 },
    ],
    [
      { width: 752, height: 602 },
      { top: 60, right: 380, bottom: 56, left: 64 },
    ],
  ])('fits all content inside the usable rectangle (%o, %o)', (viewport, insets) => {
    const framing = fitOrthographic(bounds, preset, viewport, insets);
    const m = preset.fitMargin;
    const usable = {
      left: insets.left + (viewport.width - insets.left - insets.right) * m - 0.5,
      right:
        viewport.width - insets.right - (viewport.width - insets.left - insets.right) * m + 0.5,
      top: insets.top + (viewport.height - insets.top - insets.bottom) * m - 0.5,
      bottom:
        viewport.height - insets.bottom - (viewport.height - insets.top - insets.bottom) * m + 0.5,
    };
    const pts = corners().map((p) => projectOrtho(p, framing, preset, viewport));
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(usable.left);
      expect(p.x).toBeLessThanOrEqual(usable.right);
      expect(p.y).toBeGreaterThanOrEqual(usable.top);
      expect(p.y).toBeLessThanOrEqual(usable.bottom);
    }
    // Content is centred in the usable rectangle and touches it on at least one axis.
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    expect(cx).toBeCloseTo((usable.left + usable.right) / 2, 0);
    expect(cy).toBeCloseTo((usable.top + usable.bottom) / 2, 0);
    const fillX = (Math.max(...xs) - Math.min(...xs)) / (usable.right - usable.left - 1);
    const fillY = (Math.max(...ys) - Math.min(...ys)) / (usable.bottom - usable.top - 1);
    expect(Math.max(fillX, fillY)).toBeGreaterThan(0.99);
  });

  it('puts the far side (Internet, negative z) at the top of the screen', () => {
    const viewport = { width: 1088, height: 716 };
    const framing = fitOrthographic(bounds, preset, viewport);
    const internet = projectOrtho([0, 0, -4.7], framing, preset, viewport);
    const users = projectOrtho([1.9, 0, 4.0], framing, preset, viewport);
    expect(internet.y).toBeLessThan(users.y);
  });

  it('eases camera tweens symmetrically', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.25) + easeInOutCubic(0.75)).toBeCloseTo(1);
  });
});

describe('QualityGovernor (NETWORK §11, VA-3D16)', () => {
  const run = (g: QualityGovernor, ms: number, fromMs: number, toMs: number) => {
    const changes: string[] = [];
    for (let t = fromMs; t <= toMs; t += 16) {
      const c = g.sample(ms, t);
      if (c) changes.push(`${t}:${c}`);
    }
    return changes;
  };

  it('defines the three tiers', () => {
    expect(qualitySettings('high', 3)).toEqual({
      tier: 'high',
      dpr: 2,
      bloomScale: 0.5,
      shadowMap: true,
    });
    expect(qualitySettings('balanced', 2)).toEqual({
      tier: 'balanced',
      dpr: 1.5,
      bloomScale: 0.5,
      shadowMap: true,
    });
    expect(qualitySettings('balanced', 1)).toMatchObject({ dpr: 1 });
    expect(qualitySettings('low', 2)).toEqual({
      tier: 'low',
      dpr: 1,
      bloomScale: 0.25,
      shadowMap: false,
    });
  });

  it('starts balanced and steps down after p95 > 20 ms for 2 s', () => {
    const g = new QualityGovernor();
    expect(g.tier).toBe('balanced');
    const changes = run(g, 25, 0, 4000);
    expect(changes).toHaveLength(1);
    const at = Number(changes[0]!.split(':')[0]);
    expect(at).toBeGreaterThanOrEqual(GOVERNOR.dropAfterMs);
    expect(at).toBeLessThan(GOVERNOR.dropAfterMs + 100);
    expect(g.tier).toBe('low');
  });

  it('steps up after 10 s below 12 ms and never more than once per 10 s', () => {
    const g = new QualityGovernor('low');
    const changes = run(g, 8, 0, 25000);
    expect(changes.map((c) => c.split(':')[1])).toEqual(['balanced', 'high']);
    const times = changes.map((c) => Number(c.split(':')[0]));
    expect(times[0]).toBeGreaterThanOrEqual(GOVERNOR.raiseAfterMs);
    expect(times[1]! - times[0]!).toBeGreaterThanOrEqual(GOVERNOR.minStepIntervalMs);
  });

  it('holds the tier between thresholds and honours a session override', () => {
    const g = new QualityGovernor();
    expect(run(g, 15, 0, 30000)).toEqual([]);
    g.setMode('high');
    expect(g.tier).toBe('high');
    expect(run(g, 40, 30000, 40000)).toEqual([]);
    g.setMode('auto');
    expect(g.tier).toBe('balanced');
  });

  it('computes the p95 of the sliding window', () => {
    expect(percentile([], 95)).toBe(0);
    expect(
      percentile(
        [...Array(100).keys()].map((i) => i + 1),
        95,
      ),
    ).toBe(95);
  });
});

describe('loopMode (VA-3D10)', () => {
  const base = {
    documentVisible: true,
    stageVisible: true,
    reducedMotion: false,
    animating: false,
    active: true,
  };
  it('pauses when hidden, off-screen or without a scene', () => {
    expect(loopMode(base)).toBe('continuous');
    expect(loopMode({ ...base, documentVisible: false })).toBe('paused');
    expect(loopMode({ ...base, stageVisible: false })).toBe('paused');
    expect(loopMode({ ...base, active: false })).toBe('paused');
  });
  it('renders on demand with reduced motion unless a camera move is running', () => {
    expect(loopMode({ ...base, reducedMotion: true })).toBe('on-demand');
    expect(loopMode({ ...base, reducedMotion: true, animating: true })).toBe('continuous');
  });
});

describe('declutterLabels (THREEJS §13, VA-3D6)', () => {
  it('leaves separate labels in place', () => {
    const out = declutterLabels([
      { id: 'a', x: 0, y: 0, width: 80, height: 20, priority: 0 },
      { id: 'b', x: 200, y: 0, width: 80, height: 20, priority: 0 },
    ]);
    expect(out.map((p) => p.offsetY)).toEqual([0, 0]);
  });

  it('moves lower-priority labels until nothing overlaps, with leaders when far', () => {
    const boxes = Array.from({ length: 6 }, (_, i) => ({
      id: `l${i}`,
      x: i * 10,
      y: 0,
      width: 90,
      height: 22,
      priority: i === 3 ? 5 : 0,
    }));
    const out = declutterLabels(boxes);
    expect(out.find((p) => p.id === 'l3')!.offsetY).toBe(0);
    const rects = boxes.map((b, i) => ({
      x: b.x + out[i]!.offsetX,
      y: b.y + out[i]!.offsetY,
      width: b.width,
      height: b.height,
    }));
    expect(countOverlaps(rects)).toBe(0);
    expect(out.filter((p) => p.leader).length).toBeGreaterThan(0);
  });

  it('keeps labels off other models but not off their own', () => {
    const label = { id: 'internet', x: 100, y: 200, width: 80, height: 20, priority: 0 };
    const own = { id: 'internet', x: 90, y: 120, width: 100, height: 70 };
    const other = { id: 'dc', x: 60, y: 190, width: 200, height: 120 };
    const [p] = declutterLabels([{ ...label, owner: 'internet' }], [own, other]);
    // Moved above its own model (the Data Center racks stay uncovered), with a leader.
    expect(p!.offsetX).toBe(0);
    expect(label.y + p!.offsetY + label.height).toBeLessThanOrEqual(own.y);
    expect(p!.leader).toBe(true);
    const [q] = declutterLabels([{ ...label, owner: 'internet' }], [own]);
    expect([q!.offsetX, q!.offsetY]).toEqual([0, 0]);
  });

  it('keeps displaced labels inside the viewport and prefers the least covered spot', () => {
    const viewport = { x: 0, y: 0, width: 300, height: 300 };
    const label = { id: 'a', x: 200, y: 100, width: 90, height: 20, priority: 0, owner: 'a' };
    const wall = { id: 'b', x: 0, y: 0, width: 300, height: 300 };
    const [p] = declutterLabels([label], [wall], viewport);
    const r = { x: label.x + p!.offsetX, y: label.y + p!.offsetY };
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.x + label.width).toBeLessThanOrEqual(300);
    expect(r.y + label.height).toBeLessThanOrEqual(300);
  });

  it('declutters 100 labels quickly', () => {
    const boxes = Array.from({ length: 100 }, (_, i) => ({
      id: `l${i}`,
      x: (i % 10) * 60,
      y: Math.floor(i / 10) * 18,
      width: 110,
      height: 22,
      priority: i % 3,
    }));
    const t0 = performance.now();
    declutterLabels(boxes);
    expect(performance.now() - t0).toBeLessThan(50);
  });
});
