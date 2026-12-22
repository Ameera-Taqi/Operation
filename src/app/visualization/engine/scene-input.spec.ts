import { SCENARIOS, buildScenarioState, resolveFocus } from '../../core/domain';
import { mulberry32 } from '../../core/domain/parity/parity-testing';
import { INITIAL_UI_STATE } from '../../core/state/ui-state';
import { LIBRARY_ID } from './config/asset-library';
import { diffSceneInput, linkState, mapSceneInput } from './scene-input';

const NOW = Date.UTC(2026, 11, 19, 20);
const ui = { vizMode: INITIAL_UI_STATE.vizMode, hoveredId: null, layers: INITIAL_UI_STATE.layers };
const build = (id: string) => buildScenarioState(id, { now: NOW, random: mulberry32(1) });

describe('linkState (legacy _linkState)', () => {
  it('orders unavailable > critical > warning > abnormal > traffic kinds > healthy', () => {
    expect(linkState({ status: 'healthy', kind: 'edge', disconnected: true })).toBe('unavailable');
    expect(linkState({ status: 'unavailable', kind: 'edge' })).toBe('unavailable');
    expect(linkState({ status: 'critical', kind: 'internal' })).toBe('critical');
    expect(linkState({ status: 'warning', kind: 'edge', abnormal: true })).toBe('warning');
    expect(linkState({ status: 'healthy', kind: 'internal', abnormal: true })).toBe('critical');
    for (const kind of ['edge', 'security', 'data'] as const)
      expect(linkState({ status: 'healthy', kind })).toBe('traffic');
    for (const kind of ['vpn', 'internal', 'service', 'wan'] as const)
      expect(linkState({ status: 'healthy', kind })).toBe('healthy');
  });
});

describe('mapSceneInput', () => {
  it.each(SCENARIOS.map((s) => s.id))('maps scenario %s from domain data only', (id) => {
    const state = build(id);
    const input = mapSceneInput(state, ui, resolveFocus(state));
    const areas = state.assets.filter((a) => !a.parent);
    expect(input.areas.map((a) => a.id)).toEqual(areas.map((a) => a.id));
    for (const area of input.areas) {
      const asset = state.assets.find((a) => a.id === area.id)!;
      expect(area.status).toBe(asset.status);
      expect([area.x, area.z]).toEqual([asset.position.x, asset.position.z]);
      expect(area.libraryId).toBe(LIBRARY_ID[asset.type]);
    }
    const drawn = new Set(input.areas.map((a) => a.id));
    for (const link of input.links) {
      expect(drawn.has(link.from) && drawn.has(link.to)).toBe(true);
      expect(link.from).not.toBe(link.to);
      const conn = state.connections.find((c) => c.id === link.id)!;
      expect(link.state).toBe(linkState(conn));
    }
    expect(input.links.length).toBeLessThanOrEqual(state.connections.length);
  });

  it('draws all eleven areas with a library model and attaches rack connections to the Data Center', () => {
    const state = build('normal');
    const input = mapSceneInput(state, ui, null);
    expect(input.areas).toHaveLength(11);
    expect(input.areas.every((a) => a.libraryId !== null)).toBe(true);
    const rackConn = state.connections.find(
      (c) => c.from.startsWith('rack') || c.to.startsWith('rack'),
    );
    if (rackConn) {
      const mapped = input.links.find((l) => l.id === rackConn.id);
      if (mapped) expect([mapped.from, mapped.to]).toContain('dc-core');
    }
    expect(input.areas.some((a) => a.type === 'server')).toBe(false);
  });

  it('passes selection, hover, layers and the resolved focus through unchanged', () => {
    const base = build('dbOutage');
    const state = { ...base, selectedAssetId: 'databases', focusAlertId: base.alerts[0]!.id };
    const focus = resolveFocus(state)!;
    const layers = { ...ui.layers, grid: false };
    const input = mapSceneInput(
      state,
      { vizMode: 'topology', hoveredId: 'firewall', layers },
      focus,
    );
    expect(input.mode).toBe('topology');
    expect(input.emphasis.selectedId).toBe('databases');
    expect(input.emphasis.hoveredId).toBe('firewall');
    expect(input.emphasis.focus!.areaIds).toBe(focus.areaIds);
    expect(input.emphasis.focus!.connIds).toBe(focus.connIds);
    expect(input.layers.grid).toBe(false);
    expect(input.emphasis.selectedAreaId).toBe('databases');
    expect(input.emphasis.hoveredAreaId).toBe('firewall');
  });

  it('resolves racks and devices to the drawn area they belong to (legacy _areaOf)', () => {
    const state = build('normal');
    const rack = state.assets.find((a) => a.parent)!;
    const device = state.devices.find((d) => d.kind !== 'rack')!;
    const forSelection = (id: string | null) =>
      mapSceneInput({ ...state, selectedAssetId: id }, { ...ui, hoveredId: id }, null).emphasis;
    expect(forSelection(rack.id).selectedAreaId).toBe(rack.parent);
    expect(forSelection(device.id).selectedAreaId).toBe(device.parent);
    expect(forSelection(device.id).hoveredAreaId).toBe(device.parent);
    expect(forSelection('unknown').selectedAreaId).toBeNull();
    expect(forSelection(null).selectedAreaId).toBeNull();
  });
});

describe('diffSceneInput', () => {
  it('separates structure, status, emphasis, layer and mode changes', () => {
    const normal = mapSceneInput(build('normal'), ui, null);
    expect(diffSceneInput(null, normal)).toEqual({
      structure: true,
      status: true,
      emphasis: true,
      layers: true,
      mode: true,
    });
    expect(diffSceneInput(normal, normal)).toEqual({
      structure: false,
      status: false,
      emphasis: false,
      layers: false,
      mode: false,
    });

    const outage = mapSceneInput(build('dbOutage'), ui, null);
    const change = diffSceneInput(normal, outage);
    expect(change.status).toBe(true);
    expect(change.emphasis).toBe(false);

    const hovered = { ...normal, emphasis: { ...normal.emphasis, hoveredId: 'vpn' } };
    expect(diffSceneInput(normal, hovered)).toMatchObject({
      structure: false,
      status: false,
      emphasis: true,
    });
    const noGrid = { ...normal, layers: { ...normal.layers, grid: false } };
    expect(diffSceneInput(normal, noGrid)).toMatchObject({ layers: true, status: false });
    expect(diffSceneInput(normal, { ...normal, mode: 'topology' }).mode).toBe(true);
  });
});
