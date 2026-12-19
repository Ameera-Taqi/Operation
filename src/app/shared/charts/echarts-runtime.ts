// The only module that imports ECharts at runtime. Loaded with a dynamic import by
// ChartDirective, so ECharts stays out of the initial bundle (VA-B1). Tree-shaken: only the
// chart types, components and renderer the dashboard uses are registered.
import { BarChart, GaugeChart, LineChart, PieChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { init, use, type ECharts } from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';

use([LineChart, BarChart, PieChart, GaugeChart, GridComponent, TooltipComponent, SVGRenderer]);

const live = new Set<ECharts>();

export function createChart(host: HTMLElement, width: number, height: number): ECharts {
  const chart = init(host, null, {
    renderer: 'svg',
    width: width || undefined,
    height: height || undefined,
  });
  live.add(chart);
  return chart;
}

export function disposeChart(chart: ECharts): void {
  live.delete(chart);
  if (!chart.isDisposed()) chart.dispose();
}

/** Number of chart instances not yet disposed (leak checks). */
export function liveChartCount(): number {
  return live.size;
}

/** Chart instances not yet disposed, in creation order (tests). */
export function liveCharts(): readonly ECharts[] {
  return [...live];
}
