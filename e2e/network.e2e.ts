import { Page, expect, test } from '@playwright/test';

/** Engine budgets (THREEJS-VISUAL-ARCHITECTURE §16, NETWORK-VISUALIZATION §11). */
const MAX_DRAW_CALLS = 250;
const MAX_TRIANGLES = 350_000;

const viewport = (page: Page) => page.getByTestId('scene-viewport');
const stat = async (page: Page, name: string) =>
  Number(await viewport(page).getAttribute(`data-${name}`));
const label = (page: Page, id: string) => page.locator(`.omc-scene-label[data-id="${id}"]`);
const tags = (page: Page, id: string) =>
  label(page, id).locator('.omc-scene-label__tag').allTextContents();

async function openNetwork(
  page: Page,
  lang: 'ar' | 'en' = 'en',
  size = { width: 1920, height: 1080 },
): Promise<void> {
  await page.setViewportSize(size);
  await page.addInitScript((l) => localStorage.setItem('omc.lang', l), lang);
  await page.goto('/');
  await expect(viewport(page)).toHaveAttribute('data-engine-state', 'ready', { timeout: 20_000 });
  await page.getByTestId('mode-topo').click();
  await expect(page.locator('.omc-scene-label--hub')).toHaveCount(11);
  await expect(viewport(page)).toHaveAttribute('data-engine-state', 'ready', { timeout: 20_000 });
  await expect.poll(() => stat(page, 'frames')).toBeGreaterThan(0);
}

async function focusAlert(page: Page, scenario: string, alertId: string): Promise<void> {
  await page.getByTestId('scenario-select').selectOption(scenario);
  await page.locator(`[data-testid="alert"][data-alert-id="${alertId}"]`).click();
  await expect(page.getByTestId('focus')).toBeVisible();
}

/** Moves over the globe until a device label appears (hover), returns its id and position. */
async function findDevice(page: Page): Promise<{ id: string; x: number; y: number }> {
  const box = (await page.getByTestId('scene-canvas').boundingBox())!;
  for (let gy = 0.25; gy < 0.7; gy += 0.025)
    for (let gx = 0.3; gx < 0.7; gx += 0.012) {
      const x = box.x + box.width * gx;
      const y = box.y + box.height * gy;
      await page.mouse.move(x, y);
      await page.waitForTimeout(20);
      const device = page.locator('.omc-scene-label--device');
      if (await device.count())
        return { id: (await device.first().getAttribute('data-id'))!, x, y };
    }
  throw new Error('no device under the pointer');
}

test.describe('Live Network Topology (M6.3, Design 03)', () => {
  test('draws the globe network in the same WebGL context within budget', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await openNetwork(page);

    await expect(page.locator('canvas')).toHaveCount(1);
    await expect(page.getByTestId('scene-pending')).toHaveCount(0);
    await expect(page.getByTestId('asset-rail')).toBeVisible();
    // Group captions only where they add information (M6.4A): Edge, Security, Applications &
    // Services; groups named like one of their hubs are identified by the hub label.
    await expect(page.locator('.omc-scene-label--group')).toHaveCount(3);
    const hubTexts = await page.locator('.omc-scene-label--hub').allTextContents();
    for (const caption of await page.locator('.omc-scene-label--group').allTextContents())
      expect(hubTexts.map((t) => t.trim().toLowerCase())).not.toContain(
        caption.trim().toLowerCase(),
      );
    await expect(page.locator('.omc-scene-label--device')).toHaveCount(0);
    await expect(viewport(page)).toHaveAttribute('data-assets-loaded', '11');
    await expect.poll(() => stat(page, 'particles')).toBeGreaterThan(0);
    expect(await stat(page, 'draw-calls')).toBeLessThanOrEqual(MAX_DRAW_CALLS);
    expect(await stat(page, 'triangles')).toBeLessThanOrEqual(MAX_TRIANGLES);
    for (const id of ['viz-reset', 'viz-zoom-in', 'viz-zoom-out'])
      await expect(page.getByTestId(id)).not.toHaveAttribute('aria-disabled', 'true');
    expect(errors).toEqual([]);
  });

  test('keeps every hub label inside the stage', async ({ page }) => {
    for (const size of [
      { width: 1920, height: 1080 },
      { width: 1440, height: 900 },
    ]) {
      await openNetwork(page, 'en', size);
      await page.waitForTimeout(300);
      const stage = (await page.getByTestId('viz-stage').boundingBox())!;
      const boxes = await page.locator('.omc-scene-label--hub').evaluateAll((els) =>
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
    }
  });

  test('identifies a device on hover, selects it and highlights its connections', async ({
    page,
  }) => {
    await openNetwork(page);
    const device = await findDevice(page);
    await expect(page.getByTestId('scene-canvas')).toHaveCSS('cursor', 'pointer');
    await page.mouse.click(device.x, device.y);
    await expect(page.getByTestId('panel')).toHaveAttribute('data-panel', 'asset');
    await expect(page.getByTestId('panel')).toContainText(device.id);
    await expect(label(page, device.id)).toHaveClass(/is-selected/);
    // Unconnected hubs step back; the selection stays visible.
    await expect(page.locator('.omc-scene-label--hub.is-dimmed')).not.toHaveCount(0);
    // Closing the panel keeps the selection (legacy behaviour, as in the Infrastructure view).
    await page.getByTestId('panel-close').click();
    await expect(label(page, device.id)).toHaveClass(/is-selected/);
  });

  test('marks a suspected cyber incident, its observed path and detection point', async ({
    page,
  }) => {
    await openNetwork(page);
    await focusAlert(page, 'cyberThreat', 'scn-cyber');
    for (const id of ['ids-ips', 'firewall', 'internet'])
      await expect.poll(() => tags(page, id)).toContain('Suspected');
    await expect(label(page, 'IDS-02')).toBeVisible();
    await expect.poll(() => tags(page, 'IDS-02')).toEqual(['Suspected', 'Detection point']);
    // Unrelated hubs are dimmed, not hidden.
    await expect(label(page, 'databases')).toHaveClass(/is-dimmed/);
    await expect(label(page, 'databases')).toBeVisible();
    await expect(page.getByTestId('panel')).toHaveAttribute('data-panel', 'incident');
    expect(await stat(page, 'draw-calls')).toBeLessThanOrEqual(MAX_DRAW_CALLS);

    await page.getByTestId('panel-exit-focus').click();
    await expect(page.locator('.omc-scene-label.is-dimmed')).toHaveCount(0);
    await expect(page.locator('.omc-scene-label__tag')).toHaveCount(0);
    await expect(page.locator('.omc-scene-label--device')).toHaveCount(0);
  });

  test('distinguishes a confirmed, contained threat from unresolved activity', async ({ page }) => {
    await openNetwork(page);
    await focusAlert(page, 'threatBlocked', 'scn-block');
    await expect.poll(() => tags(page, 'firewall')).toEqual(['Confirmed', 'Contained']);
    await expect
      .poll(() => tags(page, 'FW-01'))
      .toEqual(['Confirmed', 'Contained', 'Detection point']);
    await expect(
      label(page, 'firewall').locator('.omc-scene-label__tag[data-tone="critical"]'),
    ).toHaveCount(1);
  });

  test('shows an asset failure without security labels', async ({ page }) => {
    await openNetwork(page);
    await focusAlert(page, 'dbOutage', 'scn-db');
    await expect(label(page, 'databases')).toHaveAttribute('data-status', 'unavailable');
    await expect(label(page, 'databases')).not.toHaveClass(/is-dimmed/);
    await expect(label(page, 'internet')).toHaveClass(/is-dimmed/);
    await expect(page.locator('.omc-scene-label__tag')).toHaveCount(0);
    await expect(page.locator('.omc-scene-label--device')).not.toHaveCount(0);
  });

  test('follows the platform, traffic and labels layers', async ({ page }) => {
    await openNetwork(page);
    await page.getByTestId('viz-layers').click();
    await expect(page.locator('.popover-note')).toHaveCount(0);
    await page.locator('input[data-layer="platform"]').click();
    await page.waitForTimeout(1200);
    const withoutPlatform = await stat(page, 'draw-calls');
    expect(withoutPlatform).toBeGreaterThan(0);
    await page.locator('input[data-layer="platform"]').click();
    // Eleven models, plinths, status rings: well over ten extra draws.
    await expect.poll(() => stat(page, 'draw-calls')).toBeGreaterThan(withoutPlatform + 10);
    await page.locator('input[data-layer="labels"]').click();
    await expect(page.getByTestId('scene-labels')).toBeHidden();
    await page.locator('input[data-layer="labels"]').click();
    await expect(page.getByTestId('scene-labels')).toBeVisible();
  });

  test('preserves selection, incident focus and scenario across mode switches', async ({
    page,
  }) => {
    await openNetwork(page);
    await focusAlert(page, 'cyberThreat', 'scn-cyber');
    await page.getByTestId('mode-infra').click();
    await expect(viewport(page)).toHaveAttribute('data-engine-state', 'ready');
    await expect(page.getByTestId('focus')).toBeVisible();
    await expect(page.getByTestId('panel')).toHaveAttribute('data-panel', 'incident');
    await expect(page.getByTestId('scenario-select')).toHaveValue('cyberThreat');
    await page.getByTestId('mode-topo').click();
    await expect(page.locator('.omc-scene-label--hub')).toHaveCount(11);
    await expect.poll(() => tags(page, 'ids-ips')).toContain('Suspected');
    await expect(page.getByTestId('panel')).toHaveAttribute('data-panel', 'incident');
  });

  test('shows labels in Arabic with right-to-left text', async ({ page }) => {
    await openNetwork(page, 'ar');
    const text = label(page, 'dc-core').locator('.omc-scene-label__text');
    await expect(text).toHaveAttribute('dir', 'rtl');
    await expect(text).toHaveText(/[\u0600-\u06FF]/);
    await expect(page.getByTestId('scene-host')).toHaveAttribute('dir', 'ltr');
  });

  test('releases network resources across repeated mode switches and scenarios', async ({
    page,
  }) => {
    await openNetwork(page);
    await page.waitForTimeout(600);
    const baseline = {
      geometries: await stat(page, 'geometries'),
      textures: await stat(page, 'textures'),
    };
    for (let i = 0; i < 8; i++) {
      await page.getByTestId('mode-infra').click();
      await expect(page.locator('.omc-scene-label--hub')).toHaveCount(0);
      await expect(viewport(page)).toHaveAttribute('data-engine-state', 'ready');
      await page.getByTestId('mode-topo').click();
      await expect(page.locator('.omc-scene-label--hub')).toHaveCount(11);
      await expect(viewport(page)).toHaveAttribute('data-engine-state', 'ready');
    }
    const select = page.getByTestId('scenario-select');
    for (const scenario of await select
      .locator('option')
      .evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value)))
      await select.selectOption(scenario);
    await select.selectOption('normal');
    await expect(page.locator('canvas')).toHaveCount(1);
    await expect.poll(() => stat(page, 'geometries')).toBe(baseline.geometries);
    await expect.poll(() => stat(page, 'textures')).toBe(baseline.textures);
  });

  test('renders on demand with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openNetwork(page);
    await expect(viewport(page)).toHaveAttribute('data-loop', 'on-demand');
    const frames = await stat(page, 'frames');
    await page.waitForTimeout(1500);
    expect(await stat(page, 'frames')).toBeLessThanOrEqual(frames + 2);
  });
});
