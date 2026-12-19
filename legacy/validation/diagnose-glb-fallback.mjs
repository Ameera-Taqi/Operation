/**
 * DEV: verify the procedural Data Center stays on screen when the GLB is
 * missing (404) or empty (0 meshes).
 * Usage: node validation/diagnose-glb-fallback.mjs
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
const emptyStub = fs.readFileSync(path.join(__dirname, 'backup', 'data_center_v01.EMPTY_STUB_132B.glb'));

const PORT = 4181;
const server = http.createServer((req, res) => handler(req, res, { public: root }));
await new Promise((r) => server.listen(PORT, r));
const browser = await chromium.launch({ headless: true });
const results = {};

for (const [name, fulfill] of [
  ['fallback_404', { status: 404, body: 'not found' }],
  ['fallback_empty_glb', { status: 200, body: emptyStub, contentType: 'model/gltf-binary' }],
]) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('**/data_center_v01.glb*', (route) => route.fulfill(fulfill));
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => ['failed', 'ready'].includes(window.__dcStatus?.glb?.status) || window.__dcStatus?.source, null, { timeout: 30000 });
  await page.waitForTimeout(3500);
  results[name] = {
    pageErrors: errors,
    status: await page.evaluate(() => ({ ...window.__dcStatus, visible: window.__dcStatus.visibleCheck() })),
  };
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  await page.close();
}

await browser.close();
server.close();
console.log(JSON.stringify(results, null, 2));
