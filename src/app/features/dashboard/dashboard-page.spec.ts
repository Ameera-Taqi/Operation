import { ApplicationInitStatus } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import ar from '../../../../public/assets/i18n/ar.json';
import en from '../../../../public/assets/i18n/en.json';
import { ASSETS, KPI_THRESHOLDS, SCENARIOS } from '../../core/domain';
import { LANGUAGE_STORAGE_KEY } from '../../core/i18n';
import { MemoryLanguageStorage, provideI18nTesting } from '../../core/i18n/testing';
import { provideMonitoring } from '../../core/providers';
import { SeededSimulation } from '../../core/providers/testing';
import { MonitoringStore, UIStore } from '../../core/state';
import { loadChartRuntime } from '../../shared/charts/chart.directive';
import { stubCanvasContext } from '../../shared/charts/testing';
import { DashboardPageComponent } from './dashboard-page';

const AREAS = ASSETS.filter((a) => !a.parent);

describe('DashboardPageComponent', () => {
  let fixture: ComponentFixture<DashboardPageComponent>;
  let storage: MemoryLanguageStorage;
  const root = () => fixture.nativeElement as HTMLElement;
  const el = (testId: string) => root().querySelector<HTMLElement>(`[data-testid="${testId}"]`)!;
  const all = (testId: string) => [...root().querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)];
  const text = (testId: string) => el(testId).textContent!.replace(/\s+/g, ' ').trim();
  const stable = () => fixture.whenStable();
  const selectScenario = async (id: string) => {
    const select = el('scenario-select') as HTMLSelectElement;
    select.value = id;
    select.dispatchEvent(new Event('change'));
    await stable();
  };

  let restoreCanvas: () => void;
  beforeAll(() => (restoreCanvas = stubCanvasContext()));
  afterAll(() => restoreCanvas());

  beforeEach(async () => {
    storage = new MemoryLanguageStorage();
    TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [
        provideI18nTesting({ ar, en }, storage),
        provideMonitoring(),
        new SeededSimulation(1, Date.UTC(2026, 11, 19, 20)).provide(),
      ],
    });
    await TestBed.inject(ApplicationInitStatus).donePromise;
    fixture = TestBed.createComponent(DashboardPageComponent);
    await stable();
  });

  afterEach(() => {
    fixture.destroy();
    document.documentElement.removeAttribute('lang');
    document.documentElement.removeAttribute('dir');
  });

  describe('initial render (Arabic, simulated provider)', () => {
    it('shows the monitoring state', () => {
      expect(text('total-systems')).toBe('142');
      expect(text('sim-badge')).toBe(ar['sim.badge']);
      expect(all('alert')).toHaveLength(4);
      expect(document.documentElement.dir).toBe('rtl');
      expect(text('app-title')).toBe(ar['app.title']);
    });

    it('exposes the layout landmarks with localized names', () => {
      const asides = [...root().querySelectorAll('aside[aria-label]')].map((a) => a.getAttribute('aria-label'));
      expect(asides).toEqual(expect.arrayContaining([ar['a11y.healthColumn'], ar['a11y.incidentColumn']]));
      expect(root().querySelector('main')).not.toBeNull();
      expect(root().querySelector(`section[aria-label="${ar['a11y.analytics']}"]`)).not.toBeNull();
      expect(root().querySelector(`nav[aria-label="${ar['a11y.primaryNav']}"]`)).not.toBeNull();
    });

    it('renders every widget from store data', () => {
      const monitoring = TestBed.inject(MonitoringStore);
      const counts = monitoring.systemCounts();
      expect(text('stat-total')).toBe(String(counts.totalSystems));
      expect(text('stat-network')).toBe(String(counts.networkDevices));
      expect(text('stat-security')).toBe(String(counts.securityDevices));
      expect(el('overall-health').dataset['status']).toBe(monitoring.overallHealth());
      expect(text('health-pct')).toBe(`${monitoring.healthPct()}%`);

      const rows = [...el('distribution').querySelectorAll<HTMLElement>('tr[data-status]')];
      expect(rows.map((r) => r.dataset['status'])).toEqual(['healthy', 'warning', 'critical', 'unavailable']);
      for (const row of rows) {
        const status = row.dataset['status'] as keyof ReturnType<typeof monitoring.distribution>;
        expect(row.querySelector('.count')!.textContent!.trim()).toBe(String(monitoring.distribution()[status]));
      }

      expect(all('area-row')).toHaveLength(AREAS.length);
      expect(all('asset')).toHaveLength(AREAS.length);
      expect(el('services').querySelectorAll('li')).toHaveLength(monitoring.services().length);
      expect(el('recent-actions').querySelectorAll('li')).toHaveLength(monitoring.actions().length);
      expect(text('attack-total')).toBe(monitoring.attackStats().total24h.toLocaleString('ar-SA-u-nu-latn'));
      expect(el('attack-delta').getAttribute('dir')).toBe('ltr');
      expect(text('attack-delta')).toMatch(/^[▼▲] [-+]\d+%$/);
      expect(all('chart-pending')).toHaveLength(0);
    });

    it('renders the analytics charts with localized summaries', async () => {
      await loadChartRuntime();
      await stable();
      const charts = all('chart');
      expect(charts.map((c) => c.dataset['chart']).sort()).toEqual(
        ['attacks', 'distribution', 'kpi-availability', 'kpi-responseMs', 'kpi-utilization', 'traffic'],
      );
      for (const chart of charts) {
        expect(chart.dataset['chartReady']).toBe('true');
        expect(chart.querySelector('svg')).not.toBeNull();
      }
      const traffic = root().querySelector<HTMLElement>('[data-chart="traffic"]')!;
      expect(traffic.getAttribute('aria-label')).toContain(ar['traffic.title']);
    });

    it('describes KPI thresholds in the KPI tooltip text', () => {
      const kpi = el('kpi-availability');
      expect(kpi.getAttribute('aria-label')).toContain(ar['kpi.availability']);
      expect(kpi.getAttribute('aria-label')).toContain('99');
      expect(kpi.dataset['status']).toBe(TestBed.inject(MonitoringStore).kpiStatus().availability);
    });

    it('shows each KPI target from the configured thresholds', () => {
      const target = (id: string) => el(id).querySelector('.kpi-target [dir="ltr"]')!.textContent!.trim();
      expect(target('kpi-availability')).toBe(`≥ ${KPI_THRESHOLDS.availability.good}%`);
      expect(target('kpi-response')).toBe(`≤ ${KPI_THRESHOLDS.responseMs.good} ${ar['unit.ms']}`);
      expect(target('kpi-utilization')).toBe(`< ${KPI_THRESHOLDS.utilization.good}%`);
    });

    it('shows the highest-priority open incident in the context card', () => {
      const context = el('incident-context').querySelector<HTMLElement>('[data-alert-id]')!;
      expect(context.dataset['alertId']).toBe(all('alert')[0]!.dataset['alertId']);
      expect(context.dataset['focused']).toBe('false');
    });
  });

  it('updates derived state when the scenario changes', async () => {
    await selectScenario('dbOutage');
    expect(text('kpi-response')).toContain('890');
    expect(el('kpi-response').dataset['status']).toBe('critical');
    expect(all('alert')[0]!.dataset['alertId']).toBe('scn-db');
    expect(el('overall-health').dataset['status']).toBe('critical');
    expect(el('incident-context').querySelector<HTMLElement>('[data-alert-id]')!.dataset['alertId']).toBe('scn-db');
  });

  it('keeps one chart instance per widget across all scenarios and languages', async () => {
    const runtime = await loadChartRuntime();
    await stable();
    const before = runtime.liveCharts();
    expect(before).toHaveLength(6);
    const monitoring = TestBed.inject(MonitoringStore);
    const traffic = root().querySelector<HTMLElement>('[data-chart="traffic"]')!;
    const inboundOf = () =>
      (runtime.liveCharts().find((c) => c.getDom() === traffic)!.getOption() as { series: { data: number[] }[] }).series[0]!.data;

    for (let round = 0; round < 2; round++) {
      for (const { id } of SCENARIOS) {
        await selectScenario(id);
        expect(runtime.liveChartCount()).toBe(6);
        expect(inboundOf()).toEqual(monitoring.traffic().inbound);
      }
    }
    expect(runtime.liveCharts()).toEqual(before);

    const attackLabel = root().querySelector('[data-chart="attacks"]')!.getAttribute('aria-label');
    el('lang-en').click();
    await stable();
    expect(runtime.liveChartCount()).toBe(6);
    expect(root().querySelector('[data-chart="attacks"]')!.getAttribute('aria-label')).not.toBe(attackLabel);
    expect(root().querySelector('[data-chart="traffic"]')!.getAttribute('aria-label')).toContain(en['traffic.title']);

    fixture.destroy();
    expect(runtime.liveChartCount()).toBe(0);
  });

  it('selects assets and focuses incidents', async () => {
    all('asset')[0]!.click();
    await stable();
    expect(TestBed.inject(MonitoringStore).selectedAssetId()).toBe(AREAS[0]!.id);
    expect(all('asset')[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(all('area-row')[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(el('panel').dataset['panel']).toBe('asset');
    expect(el('panel').querySelector('h2')!.textContent!.trim()).toBe(ar[AREAS[0]!.labelKey as keyof typeof ar]);

    const alert = all('alert')[0]!;
    alert.click();
    await stable();
    expect(alert.getAttribute('aria-pressed')).toBe('true');
    expect(el('focus').dataset['alertId']).toBe(alert.dataset['alertId']);
    expect(el('panel').dataset['panel']).toBe('incident');
    expect(el('incident-context').querySelector<HTMLElement>('[data-alert-id]')!.dataset['focused']).toBe('true');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await stable();
    expect(el('focus')).toBeNull();
    expect(el('panel').dataset['panel']).toBeUndefined();
  });

  it('toggles focus off when the focused alert is activated again', async () => {
    const alert = all('alert')[1]!;
    alert.click();
    await stable();
    alert.click();
    await stable();
    expect(alert.getAttribute('aria-pressed')).toBe('false');
    expect(el('focus')).toBeNull();
  });

  it('opens the incident from the context card and exits focus from the chip', async () => {
    el('context-details').click();
    await stable();
    expect(el('panel').dataset['panel']).toBe('incident');
    expect(el('focus')).not.toBeNull();
    el('exit-focus').click();
    await stable();
    expect(el('focus')).toBeNull();
    expect(el('panel').dataset['panel']).toBeUndefined();
  });

  it('opens asset details from the area list and closes the panel', async () => {
    const row = all('area-row')[3]!;
    row.click();
    await stable();
    expect(el('panel').dataset['panel']).toBe('asset');
    expect(el('panel-metrics')).not.toBeNull();
    el('panel-close').click();
    await stable();
    expect(el('panel').dataset['panel']).toBeUndefined();
    expect(row.getAttribute('aria-pressed')).toBe('true');
  });

  it('dims areas outside the focused incident', async () => {
    await selectScenario('dbOutage');
    all('alert')[0]!.click();
    await stable();
    const focus = TestBed.inject(MonitoringStore).focus()!;
    for (const row of all('area-row')) {
      const id = row.dataset['assetId']!;
      const inFocus = focus.areaIds.has(id) || focus.ids.has(id);
      expect(row.classList.contains('is-dimmed')).toBe(!inFocus);
    }
  });

  it('switches visualization mode with the segmented control and arrow keys', async () => {
    const ui = TestBed.inject(UIStore);
    el('mode-topo').click();
    await stable();
    expect(ui.vizMode()).toBe('topology');
    expect(el('mode-topo').getAttribute('aria-checked')).toBe('true');
    // M6.3: the asset rail serves both 3D views.
    expect(el('asset-rail')).not.toBeNull();
    expect(el('viz-stage').dataset['mode']).toBe('topology');

    el('mode-topo').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await stable();
    // RTL: ArrowRight moves to the previous option.
    expect(ui.vizMode()).toBe('infrastructure');
    expect(el('asset-rail')).not.toBeNull();
  });

  it('keeps camera controls disabled without WebGL and stores layer visibility', async () => {
    for (const id of ['viz-reset', 'viz-zoom-in', 'viz-zoom-out']) {
      expect(el(id).getAttribute('aria-disabled')).toBe('true');
    }
    // jsdom has no WebGL: the engine chunk is never loaded and a notice replaces the 3D view.
    expect(el('scene-notice')).not.toBeNull();
    expect(el('scene-viewport').dataset['status']).toBe('unsupported');
    expect(root().querySelector('canvas')).toBeNull();
    el('viz-layers').click();
    await stable();
    expect(el('viz-layers').getAttribute('aria-expanded')).toBe('true');
    root().querySelector<HTMLInputElement>('input[data-layer="grid"]')!.click();
    await stable();
    expect(TestBed.inject(UIStore).layers().grid).toBe(false);

    el('viz-layers').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await stable();
    expect(el('viz-layers').getAttribute('aria-expanded')).toBe('false');
  });

  it('credits the icon set in the help popover', async () => {
    el('viz-help').click();
    await stable();
    const credit = el('icon-credit') as HTMLAnchorElement;
    expect(credit.textContent!.trim()).toBe(ar['viz.iconCredit']);
    expect(credit.href).toContain('flaticon.com');
    expect(credit.rel).toContain('noopener');
  });

  it('switches language and direction, persisting the choice', async () => {
    el('lang-en').click();
    await stable();
    expect(text('sim-badge')).toBe(en['sim.badge']);
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    expect(/[\u0600-\u06FF]/.test(el('scenario-select').textContent!)).toBe(false);
    expect(/[\u0600-\u06FF]/.test(root().textContent!.replace(/عربي/g, ''))).toBe(false);
    expect(el('lang-en').getAttribute('aria-pressed')).toBe('true');
  });

  it('toggles the incidents drawer from the header and closes it with Escape first', async () => {
    const toggle = el('incidents-toggle');
    toggle.click();
    await stable();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(root().querySelector('.shell')!.classList.contains('drawer-open')).toBe(true);

    all('alert')[0]!.click();
    await stable();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await stable();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(el('focus')).not.toBeNull();
  });
});
