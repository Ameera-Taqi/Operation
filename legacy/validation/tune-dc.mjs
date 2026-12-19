/**
 * DEV: A/B rendering parameters for the Data Center close-up.
 * Usage: node validation/tune-dc.mjs
 */

import { chromium } from 'playwright';
import http from 'http';
import handler from 'serve-handler';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outDir = path.join(__dirname, 'screenshots', 'tune');
fs.mkdirSync(outDir, { recursive: true });

const PORT = 4182;
const server = http.createServer((req, res) => handler(req, res, { public: root }));
await new Promise((r) => server.listen(PORT, r));
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__dcStatus?.source === 'glb', null, { timeout: 30000 });
await page.waitForTimeout(2000);

const variants = JSON.parse(process.argv[2] || '[]');
for (const v of variants) {
  await page.evaluate((v) => {
    const view = window.__infraView;
    if (v.bloom) Object.assign(view.bloomPass, v.bloom);
    if (v.exposure != null) view.renderer.toneMappingExposure = v.exposure;
    for (const [k, i] of Object.entries(v.lights || {})) view.lights[k].intensity = i;
    if (v.dcEnv != null || v.dcEmissive) {
      view.assetMeshes.get('dc-core').group.traverse((o) => {
        if (!o.isMesh || !o.material?.name?.startsWith('DC_')) return;
        if (v.dcEnv != null) o.material.envMapIntensity = v.dcEnv;
        if (v.dcEmissive?.[o.material.name] != null) o.material.emissiveIntensity = v.dcEmissive[o.material.name];
      });
    }
  }, v);
  await page.waitForTimeout(600);
  const r = await page.evaluate(() => window.__dcStatus.screenRect());
  const pad = 70;
  await page.screenshot({
    path: path.join(outDir, `${v.name}.png`),
    clip: { x: r.x - pad, y: r.y - pad, width: r.width + pad * 2, height: r.height + pad * 2 },
  });
  if (v.full) await page.screenshot({ path: path.join(outDir, `${v.name}_full.png`) });
}

await browser.close();
server.close();
console.log('done', variants.map((v) => v.name).join(', '));
