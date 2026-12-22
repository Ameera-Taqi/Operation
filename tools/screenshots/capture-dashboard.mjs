// Captures dashboard screenshots with the locally installed Google Chrome (no browser download).
// Usage: node tools/screenshots/capture-dashboard.mjs <outDir> [baseURL] [filter]
// Refuses to overwrite existing files unless OMC_SHOTS_OVERWRITE=1 (scratch runs only).
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const [outDir, baseURL = 'http://localhost:4200', filter = ''] = process.argv.slice(2);
if (!outDir) {
  console.error('usage: capture-dashboard.mjs <outDir> [baseURL] [filter]');
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });

const VIEWPORTS = [
  [1920, 1080],
  [1440, 900],
  [2560, 1440],
  [1280, 720],
  [1024, 768],
  [390, 844],
];
const STATES = [
  { id: 'normal', run: async () => {} },
  {
    id: 'focus',
    run: async (page) => {
      await page.getByTestId('scenario-select').selectOption('dbOutage');
      await page.getByTestId('alert').first().click();
    },
  },
  {
    id: 'asset',
    run: async (page) => {
      await page.getByTestId('area-row').first().click();
    },
  },
  {
    id: 'topology',
    run: async (page) => {
      await page.getByTestId('mode-topo').click();
    },
  },
];

const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const [width, height] of VIEWPORTS) {
    for (const lang of ['ar', 'en']) {
      for (const state of STATES) {
        const name = `${width}x${height}-${lang}-${state.id}.png`;
        if (filter && !name.includes(filter)) continue;
        if (state.id !== 'normal' && width < 1280) continue;
        const file = join(outDir, name);
        if (existsSync(file) && process.env.OMC_SHOTS_OVERWRITE !== '1') {
          console.log(`skip (exists) ${name}`);
          continue;
        }
        const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
        await context.addInitScript((l) => localStorage.setItem('omc.lang', l), lang);
        const page = await context.newPage();
        await page.goto(baseURL, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForFunction(() => {
          const charts = document.querySelectorAll('[data-testid="chart"]');
          return [...charts].every((c) => c.hasAttribute('data-chart-ready'));
        });
        // The 3D view is ready, or reported unavailable.
        await page.waitForFunction(
          () => {
            const v = document.querySelector('[data-testid="scene-viewport"]');
            return v?.dataset.engineState === 'ready' || ['unsupported', 'error'].includes(v?.dataset.status ?? '');
          },
          null,
          { timeout: 30_000 },
        );
        await state.run(page);
        // Covers the 400 ms chart draw / 250 ms update animations and the scene re-framing.
        await page.waitForTimeout(900);
        await page.screenshot({ path: file, fullPage: width < 1280 });
        const scroll = await page.evaluate(() => ({
          x: document.documentElement.scrollWidth - innerWidth,
          y: document.documentElement.scrollHeight - innerHeight,
        }));
        console.log(`${name} overflowX=${scroll.x} overflowY=${scroll.y}`);
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
