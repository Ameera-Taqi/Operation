import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
const root = path.resolve(process.argv[2]);
const require = createRequire(path.join(root, 'package.json'));
const handler = require('serve-handler');
const { chromium } = require('playwright');
const server = http.createServer((q, s) => handler(q, s, { public: root })).listen(4180);
const browser = await chromium.launch({ args: ['--use-angle=metal'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://localhost:4180/index.html');
await page.waitForFunction(() => window.__omc && window.__infraView, null, { timeout: 30000 });
await page.waitForTimeout(2500);
const info = await page.evaluate(() => ({
  scenario: window.__omc.engine.getScenarioId?.() ?? null,
  assets: document.querySelectorAll('#asset-rail [data-asset], #asset-rail button').length,
  kpis: document.querySelectorAll('.kpi-card, [class*="kpi"]').length,
  canvas: !!document.querySelector('#viz-canvas-host canvas'),
  lang: document.documentElement.lang, dir: document.documentElement.dir,
}));
console.log(JSON.stringify({ ...info, pageErrors: errors }));
await browser.close(); server.close();
