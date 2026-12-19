// Extended smoke test for the relocated legacy app. Uses only legacy/node_modules (no install).
// Usage: node smoke-relocated.mjs <legacy-dir> <screenshot-dir>
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const root = path.resolve(process.argv[2]);
const outDir = path.resolve(process.argv[3]);
fs.mkdirSync(outDir, { recursive: true });
const require = createRequire(path.join(root, 'package.json'));
const handler = require('serve-handler');
const { chromium } = require('playwright');
const config = JSON.parse(fs.readFileSync(path.join(root, 'serve.json'), 'utf8'));

const served = new Set();
const server = http
  .createServer((q, s) => { served.add(q.url.split('?')[0]); return handler(q, s, { ...config, public: root }); })
  .listen(4173);

const browser = await chromium.launch({ args: ['--use-angle=metal'] });
const result = { root, viewports: [] };
for (const [w, h, lang] of [[1920, 1080, 'ar'], [1440, 900, 'en']]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [], failed = [], consoleErrors = [], glb = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
  page.on('requestfailed', (r) => failed.push(`${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(`${r.url()} HTTP ${r.status()}`);
    if (r.url().endsWith('.glb')) glb.push(`${r.status()} ${new URL(r.url()).pathname}`);
  });
  await page.goto('http://localhost:4173/index.html');
  await page.waitForFunction(() => window.__omc && window.__infraView, null, { timeout: 60000 });
  if (lang === 'en') {
    await page.click('.lang-btn[data-lang="en"]');
  }
  await page.waitForTimeout(4000);
  const info = await page.evaluate(() => ({
    scenario: window.__omc.engine.getScenarioId?.() ?? null,
    simulated: typeof window.__omc.engine.isSimulated === 'function' ? window.__omc.engine.isSimulated() : window.__omc.engine.isSimulated ?? null,
    assetRail: document.querySelectorAll('#asset-rail button').length,
    canvas: !!document.querySelector('#viz-canvas-host canvas'),
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    dcStatus: window.__dcStatus ?? null,
  }));
  const shot = path.join(outDir, `smoke-${w}x${h}-${info.lang}-infrastructure.png`);
  await page.screenshot({ path: shot });
  await page.click('#mode-topo');
  await page.waitForTimeout(3000);
  const topo = await page.evaluate(() => ({
    topologyActive: !!window.__topoView,
    topoSelected: document.querySelector('#mode-topo')?.getAttribute('aria-selected'),
  }));
  await page.screenshot({ path: shot.replace('-infrastructure', '-topology') });
  result.viewports.push({ viewport: `${w}x${h}`, ...info, ...topo, glbResponses: glb.length, glbNon200: glb.filter((g) => !g.startsWith('200')),
    pageErrors: errors, consoleErrors, failedRequests: failed, screenshot: shot });
  await page.close();
}
result.distinctFilesServed = served.size;
console.log(JSON.stringify(result, null, 2));
await browser.close();
server.close();
