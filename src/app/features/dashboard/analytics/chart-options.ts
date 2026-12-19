import { KPI_STATUS_COLOR, KPI_THRESHOLDS } from '../../../core/domain';
import type { KpiKind, OperationalStatus, TrafficSeries } from '../../../core/models';
import {
  CHART_COLOR,
  CHART_GRID_LINE,
  CHART_TRACK,
  CHART_ZERO_LINE,
  type ChartLocale,
  alpha,
  axisLabel,
  baseTooltip,
  chartFont,
  tooltipRow,
  tooltipTitle,
  verticalFade,
} from '../../../shared/charts/chart-theme';
import type { ChartOption } from '../../../shared/charts/chart-types';
import { STATUS_ORDER } from '../../../shared/presentation/icons';

/** Localized text and number formatting for chart builders (from LanguageService / FormatService). */
export interface ChartText {
  locale: ChartLocale;
  t(key: string, params?: Record<string, string>): string;
  number(value: number): string;
  minutesAgo(minutes: number): string;
}

type Status = (typeof STATUS_ORDER)[number];

/** Axis tooltip params (subset used here). */
interface AxisParam {
  dataIndex: number;
  value: unknown;
  color?: unknown;
  seriesName?: string;
}

const asList = (params: unknown): AxisParam[] =>
  (Array.isArray(params) ? params : [params]) as AxisParam[];

/* —— Network traffic: inbound / outbound Mbps, one point per minute, oldest on the left —— */

const TRAFFIC_LABEL_EVERY = 15;

export function trafficChart(traffic: TrafficSeries, x: ChartText): ChartOption {
  const count = Math.max(traffic.inbound.length, traffic.outbound.length);
  const ago = (i: number) => count - 1 - i;
  const unit = x.t('unit.mbps');
  const series = [
    { key: 'inbound', color: CHART_COLOR.violet, fill: 0.26, data: traffic.inbound },
    { key: 'outbound', color: CHART_COLOR.cyan, fill: 0.2, data: traffic.outbound },
  ] as const;

  return {
    grid: { left: 4, right: 10, top: 24, bottom: 2, containLabel: true },
    tooltip: {
      ...baseTooltip(x.locale),
      trigger: 'axis',
      axisPointer: {
        type: 'line',
        lineStyle: { color: alpha(CHART_COLOR.cyan, 0.5), type: 'dashed' },
      },
      formatter: (params: unknown) => {
        const list = asList(params);
        const index = list[0]?.dataIndex ?? 0;
        return (
          tooltipTitle(x.minutesAgo(ago(index))) +
          series
            .map((s) =>
              tooltipRow(
                s.color,
                x.t('traffic.' + s.key),
                `${x.number(s.data[index] ?? 0)} ${unit}`,
              ),
            )
            .join('')
        );
      },
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: Array.from({ length: count }, (_, i) => String(i)),
      axisLine: { lineStyle: { color: CHART_ZERO_LINE } },
      axisTick: { show: false },
      axisLabel: axisLabel(x.locale, {
        interval: (i: number) => ago(i) % TRAFFIC_LABEL_EVERY === 0,
        formatter: (_: string, i: number) => x.minutesAgo(ago(i)),
        hideOverlap: true,
        alignMaxLabel: 'right',
        fontFamily: chartFont(x.locale),
      }),
    },
    yAxis: {
      type: 'value',
      name: x.t('traffic.axis'),
      nameGap: 10,
      nameTextStyle: { ...axisLabel(x.locale), align: 'left' },
      splitNumber: 2,
      axisLabel: axisLabel(x.locale, { formatter: (v: number) => x.number(v) }),
      splitLine: { lineStyle: { color: CHART_GRID_LINE, type: [3, 4] } },
    },
    series: series.map((s) => ({
      type: 'line' as const,
      id: s.key,
      name: x.t('traffic.' + s.key),
      data: [...s.data],
      smooth: 0.25,
      showSymbol: false,
      symbolSize: 6,
      lineStyle: { color: s.color, width: 1.5 },
      itemStyle: { color: s.color },
      areaStyle: { color: verticalFade(s.color, s.fill) },
      emphasis: { disabled: true },
    })),
  };
}

export function trafficSummary(traffic: TrafficSeries, x: ChartText): string {
  const last = (s: number[]) => (s.length ? x.number(s.at(-1)!) : '—');
  return (
    `${x.t('traffic.title')} (${x.t('unit.mbps')}): ` +
    `${x.t('traffic.inbound')} ${last(traffic.inbound)}, ${x.t('traffic.outbound')} ${last(traffic.outbound)}`
  );
}

/* —— Attack attempts: relative hourly activity over the last 24 hours, current hour on the right —— */

/** Hour label: current hour or "n h ago". */
const hourLabel = (hoursAgo: number, x: ChartText) =>
  hoursAgo === 0 ? x.t('chart.currentHour') : x.t('chart.hoursAgo', { n: x.number(hoursAgo) });

/** Share of the busiest hour, in percent (the bars are relative values, not counts). */
export const relativeToPeak = (bars: readonly number[]) => {
  const peak = Math.max(0, ...bars);
  return bars.map((v) => (peak > 0 ? Math.round((v / peak) * 100) : 0));
};

export function attackChart(bars: readonly number[], x: ChartText): ChartOption {
  const ago = (i: number) => bars.length - 1 - i;
  const relative = relativeToPeak(bars);
  const last = bars.length - 1;

  return {
    grid: { left: 2, right: 2, top: 6, bottom: 2, containLabel: true },
    tooltip: {
      ...baseTooltip(x.locale),
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: alpha(CHART_COLOR.cyan, 0.08) } },
      formatter: (params: unknown) => {
        const index = asList(params)[0]?.dataIndex ?? 0;
        return (
          tooltipTitle(hourLabel(ago(index), x)) +
          tooltipRow(
            CHART_COLOR.cyan,
            x.t('attacks.activity'),
            x.t('attacks.relative', { p: x.number(relative[index] ?? 0) }),
          )
        );
      },
    },
    xAxis: {
      type: 'category',
      data: bars.map((_, i) => String(i)),
      axisLine: { lineStyle: { color: CHART_ZERO_LINE } },
      axisTick: { show: false },
      axisLabel: axisLabel(x.locale, {
        interval: (i: number) => i === 0 || i === last,
        formatter: (_: string, i: number) => (i === last ? x.t('chart.now') : hourLabel(ago(i), x)),
        alignMinLabel: 'left',
        alignMaxLabel: 'right',
        fontFamily: chartFont(x.locale),
      }),
    },
    yAxis: { type: 'value', show: false, min: 0, max: (v: { max: number }) => v.max * 1.05 },
    series: [
      {
        type: 'bar',
        id: 'attacks',
        name: x.t('attacks.activity'),
        barWidth: '62%',
        data: bars.map((v, i) => ({
          value: v,
          itemStyle:
            i === last
              ? {
                  color: CHART_COLOR.cyan,
                  borderRadius: [2, 2, 0, 0],
                  shadowBlur: 8,
                  shadowColor: alpha(CHART_COLOR.cyan, 0.45),
                }
              : { color: verticalFade(CHART_COLOR.cyan, 0.85, 0.35), borderRadius: [2, 2, 0, 0] },
        })),
        emphasis: { itemStyle: { color: CHART_COLOR.cyan } },
      },
    ],
  };
}

export function attackSummary(bars: readonly number[], x: ChartText): string {
  const relative = relativeToPeak(bars);
  return (
    x.t('a11y.attackChart') +
    '. ' +
    x.t('attacks.currentShare', { p: x.number(relative.at(-1) ?? 0) })
  );
}

/* —— Health distribution donut: fixed status order, clockwise from 12 o'clock —— */

export function distributionChart(
  dist: Record<Status, number>,
  pct: Record<Status, number>,
  x: ChartText,
): ChartOption {
  const shown = STATUS_ORDER.filter((s) => dist[s] > 0);
  const empty = shown.length === 0;
  return {
    tooltip: {
      ...baseTooltip(x.locale),
      trigger: 'item',
      formatter: (params: unknown) => {
        const status = (params as { data?: { status?: Status } }).data?.status;
        if (!status) return '';
        return tooltipRow(
          KPI_STATUS_COLOR[status],
          x.t('health.' + status),
          `${x.number(dist[status])} (${x.number(pct[status])}%)`,
        );
      },
    },
    series: [
      {
        type: 'pie',
        id: 'distribution',
        radius: ['80%', '99%'],
        center: ['50%', '50%'],
        startAngle: 90,
        clockwise: true,
        padAngle: shown.length > 1 ? 2 : 0,
        avoidLabelOverlap: false,
        label: { show: false },
        labelLine: { show: false },
        silent: empty,
        emphasis: { scale: true, scaleSize: 3 },
        data: empty
          ? [{ value: 1, name: '', itemStyle: { color: CHART_TRACK } }]
          : shown.map((s) => ({
              value: dist[s],
              name: x.t('health.' + s),
              status: s,
              itemStyle: { color: KPI_STATUS_COLOR[s] },
            })),
      },
    ],
  };
}

/* —— KPI gauges: 270° arc in the status colour, threshold zones on a thin outer band —— */

/** Displayed scale per KPI (presentation only; thresholds come from KPI_THRESHOLDS). */
export const GAUGE_RANGE: Record<KpiKind, { min: number; max: number }> = {
  availability: { min: 90, max: 100 },
  responseMs: { min: 0, max: KPI_THRESHOLDS.responseMs.warn * 2 },
  utilization: { min: 0, max: 100 },
};

/** Threshold zones as gauge colour stops (fractions of the displayed range). */
export function thresholdZones(kind: KpiKind): [number, string][] {
  const { min, max } = GAUGE_RANGE[kind];
  const th = KPI_THRESHOLDS[kind];
  const at = (v: number) => Math.min(1, Math.max(0, (v - min) / (max - min)));
  const c = (s: OperationalStatus) => alpha(KPI_STATUS_COLOR[s], 0.55);
  return th.direction === 'higher'
    ? [
        [at(th.warn), c('critical')],
        [at(th.good), c('warning')],
        [1, c('healthy')],
      ]
    : [
        [at(th.good), c('healthy')],
        [at(th.warn), c('warning')],
        [1, c('critical')],
      ];
}

export function kpiGauge(
  kind: KpiKind,
  value: number | null,
  status: OperationalStatus,
): ChartOption {
  const { min, max } = GAUGE_RANGE[kind];
  const shown = value == null ? min : Math.min(max, Math.max(min, value));
  const arc = {
    startAngle: 225,
    endAngle: -45,
    min,
    max,
    center: ['50%', '54%'] as [string, string],
  };
  const hidden = {
    pointer: { show: false },
    axisTick: { show: false },
    splitLine: { show: false },
    axisLabel: { show: false },
    detail: { show: false },
    title: { show: false },
  };
  return {
    series: [
      {
        type: 'gauge',
        id: 'zones',
        ...arc,
        ...hidden,
        radius: '98%',
        silent: true,
        axisLine: { lineStyle: { width: 2, color: thresholdZones(kind) } },
        data: [{ value: min }],
      },
      {
        type: 'gauge',
        id: 'value',
        ...arc,
        ...hidden,
        radius: '88%',
        silent: true,
        axisLine: { roundCap: true, lineStyle: { width: 6, color: [[1, CHART_TRACK]] } },
        progress: {
          show: value != null,
          width: 6,
          roundCap: true,
          itemStyle: { color: KPI_STATUS_COLOR[status] },
        },
        data: [{ value: shown }],
      },
    ],
  };
}
