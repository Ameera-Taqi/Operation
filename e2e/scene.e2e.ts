import { Page, expect, test } from '@playwright/test';

/** Engine budgets (THREEJS-VISUAL-ARCHITECTURE §16, VA-3D3). */
const MAX_DRAW_CALLS = 250;
const MAX_TRIANGLES = 350_000;

const viewport = (page: Page) => page.getByTestId('scene-viewport');
const stat = async (page: Page, name: string) =>
  Number(await viewport(page).getAttribute(`data-${name}`));

async function open(page: Page, lang: 'ar' | 'en' = 'en', size = { width: 1920, height: 1080 }) {
  await page.setViewportSize(size);
  await page.addInitScript((l) => localStorage.setItem('omc.lang', l), lang);
  await page.goto('/');
  await expect(viewport(page)).toHaveAttribute('data-engine-state', 'ready', { timeout: 20_000 });
  await expect(viewport(page)).toHaveAttribute('data-assets-loaded', '11');
  await expect.poll(() => stat(page, 'frames')).toBeGreaterThan(0);
}

/** Centre of a scene label relative to the page. */
const labelCentre = (page: Page, id: string) =>
  page.locator(`.omc-scene-label[data-id="${id}"]`).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });

test.describe('3D engine foundation (M6.1)', () => {
  test('renders the eleven library models in one WebGL context within budget', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await open(page);

    await expect(page.locator('canvas')).toHaveCount(1);
    await expect(page.getByTestId('scene-canvas')).toBeVisible();
    await expect(page.getByTestId('scene-pending')).toHaveCount(0);
    await expect(page.locator('.omc-scene-label')).toHaveCount(11);
    await expect(page.getByTestId('scene-labels')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.getByTestId('scene-host')).toHaveAttribute('dir', 'ltr');

    await expect.poll(() => stat(page, 'draw-calls')).toBeGreaterThan(0);
    expect(await stat(page, 'draw-calls')).toBeLessThanOrEqual(MAX_DRAW_CALLS);
    expect(await stat(page, 'triangles')).toBeLessThanOrEqual(MAX_TRIANGLES);
    expect(await stat(page, 'first-frame')).toBeLessThan(10_000);
    expect(errors).toEqual([]);
  });

  test('frames every area inside the usable rectangle of the stage', async ({ page }) => {
    for (const size of [
      { width: 1920, height: 1080 },
      { width: 1440, height: 900 },
    ]) {
      await open(page, 'en', size);
      await page.waitForTimeout(300);
      const stage = (await page.getByTestId('viz-stage').boundingBox())!;
      const boxes = await page.locator('.omc-scene-label').evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { x: r.left, y: r.top, right: r.right, bottom: r.bottom };
        }),
      );
      expect(boxes).toHaveLength(11);
      for (const b of boxes) {
        expect(b.x).toBeGreaterThanOrEqual(stage.x);
        expect(b.right).toBeLessThanOrEqual(stage.x + stage.width);
        expect(b.y).toBeGreaterThanOrEqual(stage.y);
        expect(b.bottom).toBeLessThanOrEqual(stage.y + stage.height);
      }
      // The Data Center sits near the horizontal centre of the stage.
      const dc = await labelCentre(page, 'dc-core');
      expect(Math.abs(dc.x - (stage.x + stage.width / 2))).toBeLessThan(stage.width * 0.08);
    }
  });

  test('enables camera controls in the 3D view and zooms with the toolbar', async ({ page }) => {
    await open(page);
    for (const id of ['viz-reset', 'viz-zoom-in', 'viz-zoom-out']) {
      await expect(page.getByTestId(id)).not.toHaveAttribute('aria-disabled', 'true');
    }
    const spread = async () => {
      const a = await labelCentre(page, 'core-systems');
      const b = await labelCentre(page, 'corporate-network');
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const before = await spread();
    await page.getByTestId('viz-zoom-in').click();
    await expect.poll(spread).toBeGreaterThan(before * 1.1);
    await page.getByTestId('viz-reset').click();
    await expect.poll(async () => Math.abs((await spread()) - before)).toBeLessThan(2);

    await page.getByTestId('mode-topo').click();
    for (const id of ['viz-reset', 'viz-zoom-in', 'viz-zoom-out']) {
      await expect(page.getByTestId(id)).toHaveAttribute('aria-disabled', 'true');
    }
  });

  test('selecting a model opens its details', async ({ page }) => {
    await open(page);
    const dc = await labelCentre(page, 'dc-core');
    await page.mouse.click(dc.x, dc.y - 60);
    await expect(page.getByTestId('panel')).toHaveAttribute('data-panel', 'asset');
    await expect(page.getByTestId('panel')).toContainText('Data Center');
  });

  test('releases scene resources across 20 mode switches and 10 scenario changes (VA-3D4)', async ({
    page,
  }) => {
    await open(page);
    await page.waitForTimeout(600);
    const baseline = {
      geometries: await stat(page, 'geometries'),
      textures: await stat(page, 'textures'),
    };
    for (let i = 0; i < 10; i++) {
      await page.getByTestId('mode-topo').click();
      await expect(viewport(page)).toHaveAttribute('data-loop', 'paused');
      await expect(page.getByTestId('scene-pending')).toBeVisible();
      await page.getByTestId('mode-infra').click();
      await expect(viewport(page)).toHaveAttribute('data-engine-state', 'ready');
    }
    const select = page.getByTestId('scenario-select');
    const scenarios = await select
      .locator('option')
      .evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value));
    expect(scenarios).toHaveLength(10);
    for (const scenario of scenarios) await select.selectOption(scenario);
    await expect(page.locator('canvas')).toHaveCount(1);
    await expect.poll(() => stat(page, 'geometries')).toBe(baseline.geometries);
    await expect.poll(() => stat(page, 'textures')).toBe(baseline.textures);
    await expect(page.locator('.omc-scene-label')).toHaveCount(11);
  });

  test('pauses rendering while the tab is hidden (VA-3D10)', async ({ page }) => {
    await open(page);
    await expect(viewport(page)).toHaveAttribute('data-loop', 'continuous');
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(viewport(page)).toHaveAttribute('data-loop', 'paused');
    const frames = await stat(page, 'frames');
    await page.waitForTimeout(2000);
    expect(await stat(page, 'frames')).toBe(frames);
    // Statistics are published when the loop resumes, before its first frame; the next
    // publication is at least 500 ms later, so this value is the frame count while hidden.
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'visible',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(viewport(page)).toHaveAttribute('data-loop', 'continuous');
    expect(await stat(page, 'frames')).toBeLessThanOrEqual(frames + 1);
    await expect.poll(() => stat(page, 'frames')).toBeGreaterThan(frames + 5);
  });

  test('recovers from a lost WebGL context (VA-3D11)', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      const canvas = document.querySelector('canvas')!;
      (window as unknown as { __lose: WEBGL_lose_context }).__lose = canvas
        .getContext('webgl2')!
        .getExtension('WEBGL_lose_context')!;
      (window as unknown as { __lose: WEBGL_lose_context }).__lose.loseContext();
    });
    await expect(viewport(page)).toHaveAttribute('data-engine-state', 'context-lost');
    await expect(page.getByTestId('scene-notice')).toBeVisible();
    await page.evaluate(() =>
      (window as unknown as { __lose: WEBGL_lose_context }).__lose.restoreContext(),
    );
    await expect(viewport(page)).toHaveAttribute('data-engine-state', 'ready', { timeout: 20_000 });
    await expect(viewport(page)).toHaveAttribute('data-context-losses', '1');
    await expect(page.getByTestId('scene-notice')).toHaveCount(0);
    await expect(page.locator('canvas')).toHaveCount(1);
    await expect.poll(() => stat(page, 'draw-calls')).toBeGreaterThan(0);
  });

  test('shows labels in the active language and follows the labels layer', async ({ page }) => {
    await open(page, 'ar');
    const label = page.locator('.omc-scene-label[data-id="dc-core"] .omc-scene-label__text');
    await expect(label).toHaveAttribute('dir', 'rtl');
    await expect(label).toHaveText(/[\u0600-\u06FF]/);
    await page.getByTestId('viz-layers').click();
    await page.locator('input[data-layer="labels"]').click();
    await expect(page.getByTestId('scene-labels')).toBeHidden();
    await page.locator('input[data-layer="labels"]').click();
    await expect(page.getByTestId('scene-labels')).toBeVisible();
    await expect(viewport(page)).toHaveAttribute('data-assets-loaded', '11');
  });
});
