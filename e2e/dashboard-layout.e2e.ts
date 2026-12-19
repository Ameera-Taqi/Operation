import { Page, expect, test } from '@playwright/test';

const DESKTOP = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 2560, height: 1440 },
  { width: 1280, height: 720 },
];

async function open(page: Page, lang: 'ar' | 'en', viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  await page.addInitScript((l) => localStorage.setItem('omc.lang', l), lang);
  await page.goto('/');
  await expect(page.getByTestId('viz-stage')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

const box = async (page: Page, selector: string) => {
  const b = await page.locator(selector).first().boundingBox();
  if (!b) throw new Error(`no box for ${selector}`);
  return b;
};

test.describe('Dashboard layout', () => {
  for (const viewport of DESKTOP) {
    test(`fits ${viewport.width}×${viewport.height} without page scrolling`, async ({ page }) => {
      await open(page, 'en', viewport);
      await page.getByTestId('scenario-select').selectOption('dbOutage');
      await page.getByTestId('alert').first().click();
      const overflow = await page.evaluate(() => ({
        x: document.documentElement.scrollWidth - innerWidth,
        y: document.documentElement.scrollHeight - innerHeight,
        shellX: document.querySelector('.shell')!.scrollWidth - document.querySelector('.shell')!.clientWidth,
      }));
      expect(overflow).toEqual({ x: 0, y: 0, shellX: 0 });
    });
  }

  test('mirrors the columns in Arabic while the scene host stays left-to-right (DS-01)', async ({ page }) => {
    await open(page, 'en', DESKTOP[0]!);
    const enStart = await box(page, 'aside.start');
    const enEnd = await box(page, 'aside.end');
    expect(enStart.x).toBeLessThan(enEnd.x);

    await page.getByTestId('lang-ar').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const arStart = await box(page, 'aside.start');
    const arEnd = await box(page, 'aside.end');
    expect(arStart.x).toBeGreaterThan(arEnd.x);
    expect(Math.abs(arStart.x + arStart.width - (enEnd.x + enEnd.width))).toBeLessThanOrEqual(1);
    await expect(page.getByTestId('scene-host')).toHaveAttribute('dir', 'ltr');

    const rail = await box(page, '[data-testid="asset-rail"]');
    const tools = await box(page, 'omc-viz-toolbar');
    expect(rail.x).toBeGreaterThan(tools.x);
  });

  test('loads the bundled fonts and icon font', async ({ page }) => {
    await open(page, 'ar', DESKTOP[0]!);
    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return {
        cairo: document.fonts.check('600 16px Cairo', 'مركز'),
        inter: document.fonts.check('500 16px Inter', 'Abc'),
        icon: getComputedStyle(document.querySelector('[class^="fi-rr-"]')!, '::before').fontFamily,
      };
    });
    expect(fonts.cairo).toBe(true);
    expect(fonts.inter).toBe(true);
    expect(fonts.icon).toContain('uicons-regular-rounded');
  });

  test('shows the icon licence credit in the help popover', async ({ page }) => {
    await open(page, 'en', DESKTOP[0]!);
    await page.getByTestId('viz-help').click();
    const credit = page.getByTestId('icon-credit');
    await expect(credit).toHaveText('Uicons by Flaticon');
    await expect(credit).toHaveAttribute('href', 'https://www.flaticon.com/uicons');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('viz-help')).toHaveAttribute('aria-expanded', 'false');
  });

  test('keeps Arabic text free of untranslated English, apart from allowed names', async ({ page }) => {
    // Identifier values are marked translate="no" and skipped. Allowed: Latin terms present in the
    // approved legacy Arabic translations, device labels from the monitoring data, and the required
    // icon credit (DS-11).
    const allowed = new Set([
      ...['ERP', 'IDS', 'IPS', 'VPN', 'SIEM', 'Mbps', 'ms', 'xx'],
      ...['APP', 'DB', 'DS', 'FW', 'RACK', 'SVC', 'TOR'],
      ...['Uicons', 'Flaticon'],
    ]);
    const latinWords = () =>
      page.evaluate(() => {
        const words: string[] = [];
        const walker = document.createTreeWalker(document.querySelector('omc-root')!, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const declared = node.parentElement?.closest('[lang]');
          if (declared && declared !== document.documentElement) continue;
          if (node.parentElement?.closest('[translate="no"]')) continue;
          words.push(...(node.textContent!.match(/[A-Za-z]{2,}/g) ?? []));
        }
        return words;
      });
    const unexpected = new Set<string>();
    const check = async () => (await latinWords()).filter((w) => !allowed.has(w)).forEach((w) => unexpected.add(w));

    await open(page, 'ar', DESKTOP[0]!);
    await page.getByTestId('viz-help').click();
    await check();
    const scenarios = await page.getByTestId('scenario-select').locator('option').evaluateAll((o) =>
      o.map((x) => (x as HTMLOptionElement).value),
    );
    for (const scenario of scenarios) {
      await page.getByTestId('scenario-select').selectOption(scenario);
      await page.getByTestId('alert').first().click();
      await check();
      await page.getByTestId('area-row').nth(6).click();
      await check();
    }
    expect([...unexpected]).toEqual([]);
  });

  test('opens the incident drawer from the header at 1024×768', async ({ page }) => {
    await open(page, 'en', { width: 1024, height: 768 });
    await expect(page.locator('aside.end')).toBeHidden();
    await page.getByTestId('incidents-toggle').click();
    await expect(page.locator('aside.end')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('aside.end')).toBeHidden();
  });

  test('stacks for monitoring on a phone without horizontal scrolling', async ({ page }) => {
    await open(page, 'en', { width: 390, height: 844 });
    await page.getByTestId('nav-menu').click();
    await expect(page.getByTestId('nav-tab').first()).toBeVisible();
    const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflowX).toBe(0);
    const health = await box(page, 'omc-health-summary-card');
    const feed = await box(page, 'omc-incident-feed');
    const stage = await box(page, '[data-testid="viz-stage"]');
    expect(health.y).toBeLessThan(feed.y);
    expect(feed.y).toBeLessThan(stage.y);
  });
});
