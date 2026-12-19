import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChartDirective, loadChartRuntime } from './chart.directive';
import type { ChartOption } from './chart-types';
import { ReducedMotion } from './reduced-motion';
import { stubCanvasContext } from './testing';

const bars = (data: number[]): ChartOption => ({
  xAxis: { type: 'category', data: data.map(String) },
  yAxis: { type: 'value' },
  series: [{ type: 'bar', id: 'bars', data }],
});

@Component({
  imports: [ChartDirective],
  template: `@if (shown()) {
    <div style="width: 320px; height: 160px" [omcChart]="option()" [omcChartLabel]="label()"></div>
  }`,
})
class Host {
  readonly shown = signal(true);
  readonly option = signal(bars([1, 2, 3]));
  readonly label = signal('Summary');
}

describe('ChartDirective', () => {
  let fixture: ComponentFixture<Host>;
  let runtime: Awaited<ReturnType<typeof loadChartRuntime>>;
  const reduced = signal(false);
  const hostEl = () => fixture.nativeElement.querySelector('.omc-chart') as HTMLElement | null;
  const chart = () => runtime.liveCharts().at(-1)!;
  const ready = async () => {
    await fixture.whenStable();
    await loadChartRuntime();
    await fixture.whenStable();
  };

  let restoreCanvas: () => void;
  beforeAll(() => (restoreCanvas = stubCanvasContext()));
  afterAll(() => restoreCanvas());

  beforeEach(async () => {
    reduced.set(false);
    runtime = await loadChartRuntime();
    TestBed.configureTestingModule({
      providers: [{ provide: ReducedMotion, useValue: { reduced } }],
    });
    fixture = TestBed.createComponent(Host);
    await ready();
  });

  afterEach(() => fixture.destroy());

  it('renders an accessible SVG chart from the option', () => {
    const host = hostEl()!;
    expect(host.getAttribute('role')).toBe('img');
    expect(host.getAttribute('aria-label')).toBe('Summary');
    expect(host.getAttribute('dir')).toBe('ltr');
    expect(host.dataset['chartReady']).toBe('true');
    expect(host.querySelector('svg')).not.toBeNull();
    expect(runtime.liveChartCount()).toBe(1);
  });

  it('updates the same instance when the option or label changes', async () => {
    const instance = chart();
    fixture.componentInstance.option.set(bars([4, 5, 6, 7]));
    fixture.componentInstance.label.set('Updated');
    await fixture.whenStable();
    expect(chart()).toBe(instance);
    expect(runtime.liveChartCount()).toBe(1);
    const series = (instance.getOption() as { series: { data: number[] }[] }).series;
    expect(series[0]!.data).toEqual([4, 5, 6, 7]);
    expect(hostEl()!.getAttribute('aria-label')).toBe('Updated');
  });

  it('disables animation when reduced motion is preferred', async () => {
    expect((chart().getOption() as { animation: boolean }).animation).toBe(true);
    reduced.set(true);
    await fixture.whenStable();
    expect((chart().getOption() as { animation: boolean }).animation).toBe(false);
  });

  it('disposes the instance when the host is destroyed and does not leak on re-creation', async () => {
    for (let i = 0; i < 5; i++) {
      fixture.componentInstance.shown.set(false);
      await fixture.whenStable();
      expect(runtime.liveChartCount()).toBe(0);
      fixture.componentInstance.shown.set(true);
      await ready();
      expect(runtime.liveChartCount()).toBe(1);
    }
    const last = chart();
    fixture.destroy();
    expect(last.isDisposed()).toBe(true);
    expect(runtime.liveChartCount()).toBe(0);
  });
});
