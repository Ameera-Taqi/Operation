import {
  DestroyRef,
  Directive,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import type { ECharts } from 'echarts/core';

import { CHART_MOTION } from './chart-theme';
import type { ChartOption } from './chart-types';
import { ReducedMotion } from './reduced-motion';

type Runtime = typeof import('./echarts-runtime');

let runtime: Promise<Runtime> | null = null;

/** Loads the ECharts runtime chunk once. */
export const loadChartRuntime = (): Promise<Runtime> => (runtime ??= import('./echarts-runtime'));

/**
 * Hosts one ECharts instance (COMPONENT-ARCHITECTURE.md `OmcChartDirective`): lazy runtime,
 * reactive options, ResizeObserver, reduced motion, disposal on destroy. The host is an image
 * with an accessible text summary; the chart itself is decorative for assistive technology.
 */
@Directive({
  selector: '[omcChart]',
  host: {
    class: 'omc-chart',
    role: 'img',
    // Chart geometry and SVG text anchoring are left-to-right in both languages (DS-16).
    dir: 'ltr',
    '[attr.aria-label]': 'label()',
    '[attr.data-chart-ready]': 'ready() || null',
  },
})
export class ChartDirective {
  readonly option = input.required<ChartOption>({ alias: 'omcChart' });
  readonly label = input.required<string>({ alias: 'omcChartLabel' });

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly motion = inject(ReducedMotion);
  private readonly chart = signal<ECharts | null>(null);
  protected readonly ready = computed(() => this.chart() !== null);

  constructor() {
    let destroyed = false;
    let loaded: Runtime | null = null;
    let observer: ResizeObserver | undefined;
    let frame = 0;

    afterNextRender(() => {
      void loadChartRuntime().then((rt) => {
        if (destroyed) return;
        loaded = rt;
        const chart = rt.createChart(this.host, this.host.clientWidth, this.host.clientHeight);
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(([entry]) => {
            const { width, height } = entry!.contentRect;
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
              if (width > 0 && height > 0 && !chart.isDisposed()) chart.resize({ width, height });
            });
          });
          observer.observe(this.host);
        }
        this.chart.set(chart);
      });
    });

    effect(() => {
      const chart = this.chart();
      if (!chart) return;
      const animate = !this.motion.reduced();
      chart.setOption({
        ...this.option(),
        animation: animate,
        animationDuration: CHART_MOTION.initial,
        animationDurationUpdate: CHART_MOTION.update,
        animationEasing: 'cubicOut',
        animationEasingUpdate: 'cubicOut',
      });
    });

    inject(DestroyRef).onDestroy(() => {
      destroyed = true;
      observer?.disconnect();
      cancelAnimationFrame(frame);
      const chart = this.chart();
      if (chart && loaded) loaded.disposeChart(chart);
      this.chart.set(null);
    });
  }
}
