import { KPI_THRESHOLDS, kpiStatus } from './kpi-thresholds';

describe('kpiStatus', () => {
  it('availability: higher is better, boundaries inclusive', () => {
    expect([99, 98.99, 95, 94.99].map((v) => kpiStatus('availability', v))).toEqual([
      'healthy',
      'warning',
      'warning',
      'critical',
    ]);
  });

  it('response time: lower is better, boundaries inclusive', () => {
    expect([150, 150.1, 300, 300.1].map((v) => kpiStatus('responseMs', v))).toEqual([
      'healthy',
      'warning',
      'warning',
      'critical',
    ]);
  });

  it('utilization: lower is better, boundaries exclusive', () => {
    expect([69.9, 70, 84.9, 85].map((v) => kpiStatus('utilization', v))).toEqual([
      'healthy',
      'warning',
      'warning',
      'critical',
    ]);
  });

  it('is unavailable for missing values and unknown KPIs', () => {
    expect(kpiStatus('utilization', null)).toBe('unavailable');
    expect(kpiStatus('utilization', undefined)).toBe('unavailable');
    expect(kpiStatus('utilization', NaN)).toBe('unavailable');
    expect(kpiStatus('unknownKpi', 50)).toBe('unavailable');
  });

  it('accepts alternative thresholds', () => {
    const strict = {
      ...KPI_THRESHOLDS,
      availability: { direction: 'higher' as const, good: 99.95, warn: 99 },
    };
    expect(kpiStatus('availability', 99.9, strict)).toBe('warning');
  });
});
