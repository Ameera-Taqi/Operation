import { expect, test } from '@playwright/test';

test.describe('Dashboard smoke', () => {
  test('boots the zoneless app and renders the dashboard without errors', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('omc.lang', 'en'));
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle('Operations Monitoring Center');
    await expect(page.locator('omc-root h1')).toHaveText('Operations Monitoring Center');
    await expect(page.getByTestId('viz-stage')).toBeVisible();
    await expect(page.getByTestId('chart-pending').first()).toBeVisible();
    await expect(page.locator('omc-integration-harness')).toHaveCount(0);
    await expect(page.locator('omc-root')).toHaveAttribute('ng-version', /^21\./);

    expect(await page.evaluate(() => typeof (globalThis as { Zone?: unknown }).Zone)).toBe(
      'undefined',
    );
    expect(errors).toEqual([]);
  });
});
