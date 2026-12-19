import { ApplicationInitStatus, type Signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import ar from '../../../../../public/assets/i18n/ar.json';
import en from '../../../../../public/assets/i18n/en.json';
import { KPI_STATUS_COLOR, KPI_THRESHOLDS, SCENARIOS } from '../../../core/domain';
import { LanguageService } from '../../../core/i18n';
import { provideI18nTesting } from '../../../core/i18n/testing';
import type { KpiKind } from '../../../core/models';
import { provideMonitoring } from '../../../core/providers';
import { SeededSimulation } from '../../../core/providers/testing';
import { MonitoringStore } from '../../../core/state';
import { STATUS_ORDER } from '../../../shared/presentation/icons';
import {
  GAUGE_RANGE,
  type ChartText,
  attackChart,
  attackSummary,
  distributionChart,
  kpiGauge,
  relativeToPeak,
  thresholdZones,
  trafficChart,
  trafficSummary,
} from './chart-options';
import { injectChartText } from './chart-text';

type Series = Record<string, unknown> & { data: unknown[] };
type Formatter = (params: unknown) => string;
type AxisLabel = { interval: (i: number) => boolean; formatter: (v: string, i: number) => string };

const seriesOf = (option: object) => (option as { series: Series[] }).series;
const tooltipOf = (option: object) =>
  (option as { tooltip: { formatter: Formatter } }).tooltip.formatter;
const xLabels = (option: object) => {
  const axis = (option as { xAxis: { data: string[]; axisLabel: AxisLabel } }).xAxis;
  return axis.data.flatMap((v, i) =>
    axis.axisLabel.interval(i) ? [axis.axisLabel.formatter(v, i)] : [],
  );
};
const values = (s: Series) =>
  s.data.map((d) => (typeof d === 'object' && d ? (d as { value: number }).value : d));

describe('dashboard chart options', () => {
  let store: MonitoringStore;
  let text: Signal<ChartText>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideI18nTesting({ ar, en }),
        provideMonitoring(),
        new SeededSimulation(1, Date.UTC(2026, 11, 19, 20)).provide(),
      ],
    });
    await TestBed.inject(ApplicationInitStatus).donePromise;
    store = TestBed.inject(MonitoringStore);
    text = TestBed.runInInjectionContext(() => injectChartText());
  });

  afterEach(() => {
    document.documentElement.removeAttribute('lang');
    document.documentElement.removeAttribute('dir');
  });

  it('covers all ten scenarios', () => {
    expect(SCENARIOS).toHaveLength(10);
    expect(store.scenarios.map((s) => s.id)).toEqual(SCENARIOS.map((s) => s.id));
  });

  describe.each(SCENARIOS.map((s) => s.id))('scenario %s', (id) => {
    beforeEach(() => store.applyScenario(id));

    it('is the active scenario', () => expect(store.scenarioId()).toBe(id));

    it('plots the store traffic series unchanged', () => {
      const traffic = store.traffic();
      const [inbound, outbound] = seriesOf(trafficChart(traffic, text()));
      expect(inbound!.data).toEqual(traffic.inbound);
      expect(outbound!.data).toEqual(traffic.outbound);
      expect(trafficSummary(traffic, text())).toContain(text().number(traffic.inbound.at(-1)!));
    });

    it('plots the store attack bars and their share of the peak', () => {
      const bars = store.attackBars();
      const [series] = seriesOf(attackChart(bars, text()));
      expect(values(series!)).toEqual([...bars]);
      const share = relativeToPeak(bars);
      expect(Math.max(...share)).toBe(100);
      expect(attackSummary(bars, text())).toContain(`${share.at(-1)}%`);
    });

    it('draws the distribution in the fixed status order with domain counts', () => {
      const dist = store.distribution();
      const [series] = seriesOf(distributionChart(dist, store.distributionPct(), text()));
      const shown = STATUS_ORDER.filter((s) => dist[s] > 0);
      expect(series!.data.map((d) => (d as { status: string }).status)).toEqual(shown);
      expect(values(series!)).toEqual(shown.map((s) => dist[s]));
    });

    it('fills each KPI gauge with the store value in the status colour', () => {
      const kpis = store.kpis();
      const status = store.kpiStatus();
      for (const kind of Object.keys(GAUGE_RANGE) as KpiKind[]) {
        const [, value] = seriesOf(kpiGauge(kind, kpis[kind], status[kind]));
        const { min, max } = GAUGE_RANGE[kind];
        const expected = kpis[kind] == null ? min : Math.min(max, Math.max(min, kpis[kind]!));
        expect(values(value!)).toEqual([expected]);
        expect((value!['progress'] as { itemStyle: { color: string } }).itemStyle.color).toBe(
          KPI_STATUS_COLOR[status[kind]],
        );
      }
    });
  });

  it('labels the traffic axis with relative minutes, oldest first', () => {
    const labels = xLabels(trafficChart(store.traffic(), text()));
    expect(labels).toEqual([
      ar['time.minutesAgo.many'].replace('{{n}}', '30'),
      ar['time.minutesAgo.many'].replace('{{n}}', '15'),
      ar['time.minutesAgo.zero'],
    ]);
    expect(labels.some((l) => /\d{1,2}:\d{2}/.test(l))).toBe(false);
  });

  it('formats tooltips with localized names, units and values', () => {
    const traffic = store.traffic();
    const last = traffic.inbound.length - 1;
    const html = tooltipOf(trafficChart(traffic, text()))([{ dataIndex: last }]);
    expect(html).toContain(ar['traffic.inbound']);
    expect(html).toContain(`${text().number(traffic.outbound[last]!)} ${ar['unit.mbps']}`);

    const bars = store.attackBars();
    const attack = tooltipOf(attackChart(bars, text()))([{ dataIndex: bars.length - 1 }]);
    expect(attack).toContain(ar['chart.currentHour']);

    const dist = store.distribution();
    const donut = tooltipOf(distributionChart(dist, store.distributionPct(), text()))({
      data: { status: 'healthy' },
    });
    expect(donut).toContain(`${dist.healthy} (${store.distributionPct().healthy}%)`);
  });

  it('escapes translated text in tooltips', () => {
    const hostile: ChartText = { ...text(), t: () => '<img src=x onerror=alert(1)>' };
    const html = tooltipOf(trafficChart(store.traffic(), hostile))([{ dataIndex: 0 }]);
    expect(html).not.toContain('<img');
  });

  it('switches chart text when the language changes', async () => {
    const before = xLabels(attackChart(store.attackBars(), text()));
    await TestBed.inject(LanguageService).setLanguage('en');
    const after = xLabels(attackChart(store.attackBars(), text()));
    expect(before.at(-1)).toBe(ar['chart.now']);
    expect(after).toEqual([en['chart.hoursAgo'].replace('{{n}}', '23'), en['chart.now']]);
    expect(text().locale).toMatchObject({ language: 'en', rtl: false });
  });

  it('scales axis text with the UI scale, never below 12 px', () => {
    const size = (scale: number) => {
      const option = trafficChart(store.traffic(), {
        ...text(),
        locale: { ...text().locale, scale },
      });
      return (option as { xAxis: { axisLabel: { fontSize: number } } }).xAxis.axisLabel.fontSize;
    };
    expect(size(1)).toBe(12);
    expect(size(0.875)).toBe(12);
    expect(size(1.25)).toBe(15);
  });

  it('derives gauge threshold zones from KPI_THRESHOLDS', () => {
    const { min, max } = GAUGE_RANGE.availability;
    const [critical, warning, healthy] = thresholdZones('availability');
    expect(critical![0]).toBeCloseTo((KPI_THRESHOLDS.availability.warn - min) / (max - min));
    expect(warning![0]).toBeCloseTo((KPI_THRESHOLDS.availability.good - min) / (max - min));
    expect(healthy![0]).toBe(1);
    expect(thresholdZones('responseMs').map(([stop]) => stop)).toEqual([0.25, 0.5, 1]);
  });

  it('shows an empty track when no systems are reported', () => {
    const zero = { healthy: 0, warning: 0, critical: 0, unavailable: 0 };
    const [series] = seriesOf(distributionChart(zero, zero, text()));
    expect(series!.data).toHaveLength(1);
    expect(series!['silent']).toBe(true);
  });
});
