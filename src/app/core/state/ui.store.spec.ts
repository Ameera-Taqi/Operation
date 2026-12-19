import { TestBed } from '@angular/core/testing';

import { buildScenarioState, focusAlert, selectAsset } from '../domain';
import { mulberry32 } from '../domain/parity/parity-testing';
import { MONITORING_PROVIDER, MonitoringSnapshot, provideMonitoring } from '../providers';
import { SeededSimulation } from '../providers/testing';
import { MonitoringStore } from './monitoring.store';
import { DetailsPanel, INITIAL_UI_STATE, panelAfterChange } from './ui-state';
import { UIStore } from './ui.store';

const NOW = Date.UTC(2026, 11, 19, 20, 0, 0);

describe('panelAfterChange', () => {
  const base = buildScenarioState('dbOutage', { now: NOW, random: mulberry32(1) });
  const snap = (
    reason: MonitoringSnapshot['reason'],
    focus: string | null,
    selected: string | null = null,
  ): MonitoringSnapshot => ({
    state: focusAlert(selectAsset(base, selected), focus),
    reason,
    revision: 1,
    simulation: { isSimulated: true, scenarioId: 'dbOutage' },
  });

  it.each<[DetailsPanel, MonitoringSnapshot, DetailsPanel]>([
    [null, snap('focus', 'scn-db'), 'incident'],
    ['asset', snap('focus', 'scn-db'), 'incident'],
    ['asset', snap('focus', 'unknown-alert'), 'asset'],
    ['incident', snap('focus', null), null],
    ['asset', snap('focus', null), 'asset'],
    ['incident', snap('selection', 'scn-db', 'databases'), 'incident'],
    ['asset', snap('initial', null), 'asset'],
    ['incident', snap('scenario', null), null],
    ['incident', snap('scenario', 'scn-db'), 'incident'],
    ['asset', snap('scenario', null, 'databases'), 'asset'],
    ['asset', snap('scenario', null, 'unknown-entity'), null],
    ['asset', snap('scenario', null), null],
  ])('%s + %o → %s', (panel, snapshot, expected) => {
    expect(panelAfterChange(panel, snapshot)).toBe(expected);
  });
});

describe('UIStore', () => {
  function setup() {
    const simulation = new SeededSimulation(1, NOW);
    TestBed.configureTestingModule({ providers: [provideMonitoring(), simulation.provide()] });
    const ui = TestBed.inject(UIStore);
    const monitoring = TestBed.inject(MonitoringStore);
    monitoring.applyScenario('dbOutage');
    return { ui, monitoring };
  }

  it('starts in the infrastructure view with no panel', () => {
    const { ui } = setup();
    expect(ui.state()).toEqual(INITIAL_UI_STATE);
    expect(ui.isPanelOpen()).toBe(false);
  });

  it('toggles incident focus from the alert list', () => {
    const { ui, monitoring } = setup();
    ui.toggleAlertFocus('scn-db');
    expect(monitoring.focusAlertId()).toBe('scn-db');
    expect(ui.panel()).toBe('incident');
    ui.toggleAlertFocus('scn-db');
    expect(monitoring.focusAlertId()).toBeNull();
    expect(ui.panel()).toBeNull();
  });

  it('opens the incident panel when focus comes from elsewhere', () => {
    const { ui, monitoring } = setup();
    monitoring.focusAlert('scn-db');
    expect(ui.panel()).toBe('incident');
  });

  it('opens asset details only for existing entities', () => {
    const { ui, monitoring } = setup();
    ui.openEntity('DB-02');
    expect(monitoring.selectedAssetId()).toBe('DB-02');
    expect(ui.panel()).toBe('asset');
    ui.closePanel();
    ui.openEntity('unknown-entity');
    expect(monitoring.selectedAssetId()).toBe('unknown-entity');
    expect(ui.panel()).toBeNull();
  });

  it('closes panels; closing an incident panel leaves focus', () => {
    const { ui, monitoring } = setup();
    ui.openEntity('databases');
    ui.closePanel();
    expect(ui.panel()).toBeNull();
    expect(monitoring.selectedAssetId()).toBe('databases');

    ui.focusAlert('scn-db');
    const revision = monitoring.revision();
    ui.closePanel();
    expect(ui.panel()).toBeNull();
    expect(monitoring.focusAlertId()).toBeNull();
    expect(monitoring.revision()).toBe(revision + 1);
  });

  it('leaves focus on Escape and does nothing without focus', () => {
    const { ui, monitoring } = setup();
    const revision = monitoring.revision();
    ui.escape();
    expect(monitoring.revision()).toBe(revision);
    ui.focusAlert('scn-db');
    ui.escape();
    expect(monitoring.focusAlertId()).toBeNull();
    expect(ui.panel()).toBeNull();
  });

  it('closes the panel on scenario change', () => {
    const { ui, monitoring } = setup();
    ui.focusAlert('scn-db');
    ui.applyScenario('serverFailure');
    expect(monitoring.scenarioId()).toBe('serverFailure');
    expect(ui.panel()).toBeNull();
  });

  it('switches view mode, clearing hover; the active mode is a no-op', () => {
    const { ui } = setup();
    ui.setHovered('databases');
    const before = ui.state();
    ui.setVizMode('infrastructure');
    expect(ui.state()).toBe(before);
    ui.setVizMode('topology');
    expect(ui.vizMode()).toBe('topology');
    expect(ui.hoveredId()).toBeNull();
  });

  it('toggles scene layers immutably, starting with every layer visible', () => {
    const { ui } = setup();
    const initial = ui.layers();
    expect(initial).toEqual({ labels: true, traffic: true, grid: true, platform: true });
    ui.toggleLayer('grid');
    expect(ui.layers()).toEqual({ labels: true, traffic: true, grid: false, platform: true });
    expect(Object.isFrozen(ui.layers())).toBe(true);
    expect(initial.grid).toBe(true);
    ui.toggleLayer('grid');
    expect(ui.layers().grid).toBe(true);
  });

  it('keeps presentation state out of the monitoring provider', () => {
    const { ui } = setup();
    const provider = TestBed.inject(MONITORING_PROVIDER);
    const revision = provider.snapshot().revision;
    ui.setVizMode('topology');
    ui.setHovered('databases');
    ui.toggleLayer('labels');
    expect(provider.snapshot().revision).toBe(revision);
  });

  it('stops reacting to provider emissions once destroyed', () => {
    const { ui } = setup();
    const provider = TestBed.inject(MONITORING_PROVIDER);
    TestBed.resetTestingModule();
    expect(() => provider.focusAlert('scn-db')).not.toThrow();
    expect(ui.panel()).toBeNull();
  });
});
