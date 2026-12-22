import { Page, expect, test } from '@playwright/test';

/** M6.4A scene composition and dashboard fixes. */
const viewport = (page: Page) => page.getByTestId('scene-viewport');
const label = (page: Page, id: string) => page.locator(`.omc-scene-label[data-id="${id}"]`);

async function open(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.addInitScript(() => localStorage.setItem('omc.lang', 'en'));
  await page.goto('/');
  await expect(viewport(page)).toHaveAttribute('data-engine-state', 'ready', { timeout: 20_000 });
  await expect(page.locator('.omc-scene-label')).toHaveCount(11);
}

const centre = async (page: Page, id: string) => {
  const b = (await label(page, id).locator('.omc-scene-label__pill').boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

test.describe('Scene composition and dashboard fixes (M6.4A)', () => {
  test('shows four complete alert summaries at 1920 × 1080', async ({ page }) => {
    await open(page, { width: 1920, height: 1080 });
    const feed = page.getByTestId('incident-feed');
    const scroller = feed.locator('xpath=..');
    const box = (await scroller.boundingBox())!;
    const rows = page.getByTestId('alert');
    await expect(rows).toHaveCount(4);
    for (const row of await rows.all()) {
      const r = (await row.boundingBox())!;
      expect(r.y).toBeGreaterThanOrEqual(box.y - 1);
      expect(r.y + r.height).toBeLessThanOrEqual(box.y + box.height + 1);
    }
  });

  test('keeps the focus banner clear of the asset rail at 1440 × 900', async ({ page }) => {
    await open(page, { width: 1440, height: 900 });
    await page.getByTestId('scenario-select').selectOption('cyberThreat');
    await page.locator('[data-testid="alert"][data-alert-id="scn-cyber"]').click();
    await expect(page.getByTestId('focus')).toBeVisible();
    await expect(page.getByTestId('panel')).toBeVisible();
    const banner = (await page.getByTestId('focus').boundingBox())!;
    const rail = (await page.getByTestId('asset-rail').boundingBox())!;
    const panel = (await page.getByTestId('panel').boundingBox())!;
    expect(banner.x).toBeGreaterThanOrEqual(rail.x + rail.width);
    expect(banner.x + banner.width).toBeLessThanOrEqual(panel.x);
  });

  test('marks open incidents separately from area health', async ({ page }) => {
    await open(page, { width: 1920, height: 1080 });
    // Normal operations: the Data Center is healthy and carries the open rack-2 warning.
    await expect(label(page, 'dc-core')).toHaveAttribute('data-status', 'healthy');
    const chip = label(page, 'dc-core').locator('.omc-scene-label__incident');
    await expect(chip).toHaveText('1');
    await expect(chip).toHaveAttribute('data-severity', 'warning');
    await expect(label(page, 'vpn').locator('.omc-scene-label__incident')).toHaveCount(0);
    const rail = page.locator('[data-testid="asset"][data-asset-id="dc-core"]');
    await expect(rail).toHaveAttribute('aria-label', /Open incidents: 1/);
  });

  test('frames the scene beside an open panel and restores the view on close', async ({ page }) => {
    await open(page, { width: 1920, height: 1080 });
    await page.waitForTimeout(600);
    const before = await centre(page, 'dc-core');
    await page.locator('[data-testid="asset"][data-asset-id="vpn"]').click();
    await expect(page.getByTestId('panel')).toBeVisible();
    const panel = (await page.getByTestId('panel').boundingBox())!;
    await page.waitForTimeout(1200);
    const ids = await page
      .locator('.omc-scene-label')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-id')!));
    let beside = 0;
    for (const id of ids) if ((await centre(page, id)).x < panel.x) beside++;
    expect(beside).toBe(ids.length);
    await page.getByTestId('panel-close').click();
    await expect(page.getByTestId('panel')).toBeHidden();
    await page.waitForTimeout(1200);
    const after = await centre(page, 'dc-core');
    expect(Math.abs(after.x - before.x)).toBeLessThan(3);
    expect(Math.abs(after.y - before.y)).toBeLessThan(3);
  });
});
