import { Page, expect, test } from '@playwright/test';

const CHARTS = [
  'traffic',
  'attacks',
  'distribution',
  'kpi-availability',
  'kpi-responseMs',
  'kpi-utilization',
];

async function open(page: Page, lang: 'ar' | 'en', viewport = { width: 1920, height: 1080 }) {
  await page.setViewportSize(viewport);
  await page.addInitScript((l) => localStorage.setItem('omc.lang', l), lang);
  await page.goto('/');
  await expect(page.locator('[data-testid="chart"][data-chart-ready]')).toHaveCount(CHARTS.length);
}

const instances = (page: Page) => page.locator('[_echarts_instance_]').count();
const chart = (page: Page, name: string) => page.locator(`[data-chart="${name}"]`);

/** Visible axis label texts of a chart with their x positions, left to right. */
const axisLabels = (page: Page, name: string) =>
  chart(page, name).evaluate((host) =>
    [...host.querySelectorAll('svg text')]
      .map((t) => ({ text: t.textContent ?? '', x: t.getBoundingClientRect().x }))
      .sort((a, b) => a.x - b.x)
      .map((t) => t.text),
  );

test.describe('Analytics charts', () => {
  test('renders every chart as an accessible SVG image', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await open(page, 'en');
    for (const name of CHARTS) {
      const host = chart(page, name);
      await expect(host.locator('svg')).toHaveCount(1);
      await expect(host).toHaveAttribute('dir', 'ltr');
      expect((await host.getAttribute('aria-label'))?.length).toBeGreaterThan(10);
    }
    expect(await instances(page)).toBe(CHARTS.length);
    expect(errors).toEqual([]);
  });

  test('does not leak chart instances across repeated scenario switching', async ({ page }) => {
    await open(page, 'en');
    const select = page.getByTestId('scenario-select');
    const scenarios = await select
      .locator('option')
      .evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value));
    expect(scenarios).toHaveLength(10);
    const ids = () =>
      page
        .locator('[_echarts_instance_]')
        .evaluateAll((els) => els.map((e) => e.getAttribute('_echarts_instance_')));
    const before = await ids();

    for (let round = 0; round < 3; round++) {
      for (const scenario of scenarios) await select.selectOption(scenario);
    }
    await select.selectOption('dbOutage');
    expect(await ids()).toEqual(before);
    expect(await page.locator('[data-testid="chart"] svg').count()).toBe(CHARTS.length);
    await expect(page.getByTestId('kpi-response')).toContainText('890');
  });

  test('resizes with the viewport', async ({ page }) => {
    await open(page, 'en');
    const svgWidth = () =>
      chart(page, 'traffic')
        .locator('svg')
        .evaluate((s) => s.getBoundingClientRect().width);
    const hostWidth = () => chart(page, 'traffic').evaluate((h) => h.getBoundingClientRect().width);
    const wide = await svgWidth();
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect.poll(svgWidth).toBeLessThan(wide);
    await expect
      .poll(async () => Math.abs((await svgWidth()) - (await hostWidth())))
      .toBeLessThanOrEqual(1);
  });

  test('switches chart language while keeping time axes left-to-right', async ({ page }) => {
    await open(page, 'en');
    expect(await axisLabels(page, 'attacks')).toEqual(['23 h ago', 'Now']);
    const trafficEn = await axisLabels(page, 'traffic');
    expect(trafficEn.at(-1)).toBe('just now');

    await page.getByTestId('lang-ar').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect.poll(() => axisLabels(page, 'attacks')).toEqual(['قبل 23 س', 'الآن']);
    expect((await axisLabels(page, 'traffic')).at(-1)).toBe('الآن');
    expect(await instances(page)).toBe(CHARTS.length);
    await expect(chart(page, 'traffic')).toHaveAttribute('aria-label', /حركة الشبكة/);
  });

  test('shows localized tooltips on hover', async ({ page }) => {
    await open(page, 'ar');
    const box = (await chart(page, 'traffic').boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5);
    const tip = page.locator('.omc-chart-tip').filter({ hasText: 'Mbps' });
    await expect(tip).toBeVisible();
    await expect(tip).toContainText('وارد');
    await expect(tip).toContainText('Mbps');
    await expect(tip).toHaveCSS('direction', 'rtl');
  });
});
