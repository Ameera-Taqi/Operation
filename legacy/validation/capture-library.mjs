/**
 * Captures the Infrastructure View with the Blender asset library loaded and
 * reports which source (library GLB or procedural fallback) each asset uses.
 *
 *   node validation/capture-library.mjs [suffix]
 */

import { chromium } from 'playwright';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, 'screenshots');
const suffix = process.argv[2] || 'library';

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
await page.waitForFunction(
  () => window.__infraView && [...window.__infraView.assetMeshes.values()].every((e) => e.model.userData.fromGlb),
  null,
  { timeout: 30000 }
);
await page.waitForTimeout(1500);

const report = await page.evaluate(() =>
  [...window.__infraView.assetMeshes.values()].map((e) => ({
    id: e.asset.id,
    source: e.model.userData.fromGlb ? `library:${e.model.userData.libraryId}` : 'procedural',
  }))
);
console.table(report);

await page.screenshot({ path: path.join(out, `dashboard_${suffix}.png`) });
const viz = await page.$('#viz-canvas-host');
if (viz) {
  const box = await viz.boundingBox();
  await page.screenshot({ path: path.join(out, `infra_${suffix}.png`), clip: box });
}
console.log(errors.length ? `errors:\n${errors.join('\n')}` : 'no console errors');
await browser.close();
