/**
 * DEV diagnostics for the Data Center GLB.
 * Usage: node validation/diagnose-glb.mjs
 */

import { chromium } from 'playwright';
import http from 'http';
import handler from 'serve-handler';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outDir = path.join(__dirname, 'screenshots');
fs.mkdirSync(outDir, { recursive: true });

const PORT = 4180;
const base = `http://127.0.0.1:${PORT}`;
const server = http.createServer((req, res) => handler(req, res, { public: root }));
await new Promise((r) => server.listen(PORT, r));

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const results = {};

function attach(page, bucket) {
  bucket.console = [];
  bucket.network = [];
  page.on('console', (m) => bucket.console.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => bucket.console.push(`pageerror: ${e}`));
  page.on('response', (r) => {
    if (/\.glb/.test(r.url())) bucket.network.push(`${r.status()} ${r.url()} (${r.headers()['content-length'] ?? '?'} B)`);
  });
  page.on('requestfailed', (r) => bucket.network.push(`FAILED ${r.url()} ${r.failure()?.errorText}`));
}

async function preview(name, src) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const bucket = {};
  attach(page, bucket);
  await page.goto(`${base}/model-preview.html${src ? `?src=${encodeURIComponent(src)}` : ''}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => ['loaded', 'error'].includes(document.getElementById('status').textContent), null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);
  bucket.panel = await page.evaluate(() =>
    Object.fromEntries([...document.querySelectorAll('#panel .row')].map((r) => [r.children[0].textContent, r.children[1].textContent]))
  );
  bucket.error = await page.evaluate(() => document.getElementById('error').textContent);
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  results[name] = bucket;
  await page.close();
}

async function dashboard() {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const bucket = {};
  attach(page, bucket);
  await page.goto(`${base}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__dcStatus?.source, null, { timeout: 30000 }).catch(() => {});
  bucket.firstSource = await page.evaluate(() => window.__dcStatus?.source ?? null);
  await page.waitForFunction(() => window.__dcStatus?.source === 'glb', null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  bucket.dcStatus = await page.evaluate(() => window.__dcStatus || null);
  bucket.dcVisible = await page.evaluate(() => window.__dcStatus?.visibleCheck?.() ?? null);
  await page.screenshot({ path: path.join(outDir, 'dashboard_datacenter_glb.png') });
  const r = await page.evaluate(() => window.__dcStatus?.screenRect?.());
  if (r) {
    const pad = 60;
    await page.screenshot({
      path: path.join(outDir, 'dashboard_datacenter_closeup.png'),
      clip: { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: r.width + pad * 2, height: r.height + pad * 2 },
    });
  }

  // Camera interaction: drag-rotate inside the viz, then zoom; model must stay present
  const viz = await page.locator('#viz-canvas-host canvas').first().boundingBox();
  if (viz) {
    const cx = viz.x + viz.width / 2;
    const cy = viz.y + viz.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 220, cy - 40, { steps: 12 });
    await page.mouse.up();
    await page.mouse.wheel(0, -300);
    await page.waitForTimeout(1200);
  }
  bucket.dcAfterInteraction = await page.evaluate(() => window.__dcStatus?.visibleCheck?.() ?? null);
  bucket.labelDomCount = await page.evaluate(() => document.querySelectorAll('.viz-asset-label').length);
  await page.screenshot({ path: path.join(outDir, 'dashboard_datacenter_glb_rotated.png') });

  await page.click('#mode-topo');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(outDir, 'dashboard_topology_after_glb.png') });
  await page.click('#mode-infra');
  await page.waitForTimeout(1500);
  bucket.dcAfterModeSwitch = await page.evaluate(() => window.__dcStatus?.visibleCheck?.() ?? null);
  await page.screenshot({ path: path.join(outDir, 'dashboard_infra_after_mode_switch.png') });
  results.dashboard = bucket;
  await page.close();
}

try {
  const mode = process.argv[2] || 'all';
  if (mode === 'all' || mode === 'preview') {
    await preview('preview_served_asset', './assets/models/data_center_v01.glb');
  }
  if (mode === 'all' || mode === 'dashboard') {
    await dashboard();
  }
} finally {
  await browser.close();
  server.close();
}

const report = JSON.stringify(results, null, 2);
fs.writeFileSync(path.join(__dirname, 'glb-diagnostics.json'), report);
console.log(report);
