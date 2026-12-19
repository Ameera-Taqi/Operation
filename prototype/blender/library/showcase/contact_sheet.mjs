/**
 * Builds the asset contact sheet (HTML → PNG) from the library previews and metadata.
 * Every tile uses the identical Blender studio, camera and scale.
 *
 *   node blender/library/showcase/contact_sheet.mjs
 */

import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lib = path.resolve(here, '..');
const ORDER = [
  'data_center', 'core_systems', 'databases', 'firewall',
  'internet', 'ids_ips', 'vpn', 'corporate_network',
  'applications', 'user_services', 'branches',
];

const tiles = ORDER.map((id) => {
  const meta = JSON.parse(fs.readFileSync(path.join(lib, 'metadata', `${id}_v01.json`), 'utf8'));
  const v = meta.validation;
  return `
    <figure class="tile">
      <img src="file://${path.join(lib, 'renders', `${id}_v01.png`)}" />
      <figcaption>
        <div class="names"><span class="en">${meta.name.en}</span><span class="ar">${meta.name.ar}</span></div>
        <div class="stats">${v.triangles.toLocaleString()} tris · ${v.drawCalls} draw calls · ${(v.sizeBytes / 1024).toFixed(0)} KB</div>
      </figcaption>
    </figure>`;
}).join('');

const swatches = [
  ['Dark navy', '#071525'], ['Metallic blue', '#173B59'], ['Cyan', '#27C5FF'], ['Electric blue', '#087FD8'],
  ['Healthy', '#35DB65'], ['Warning', '#FFAD32'], ['Critical', '#FF414D'],
].map(([n, c]) => `<div class="sw"><i style="background:${c}"></i><span>${n}<br/><b>${c}</b></span></div>`).join('');

const html = `<!doctype html><html><head><meta charset="utf-8"/>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Cairo:wght@600&display=swap');
  * { box-sizing: border-box; }
  body { margin: 0; background: #050E1A; color: #F1F6FC; font-family: Inter, system-ui, sans-serif; }
  header { padding: 48px 56px 24px; display: flex; justify-content: space-between; align-items: flex-end; }
  h1 { margin: 0; font-size: 34px; font-weight: 700; letter-spacing: .2px; }
  .sub { color: #A3B8CC; font-size: 16px; margin-top: 8px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 22px; padding: 0 56px 56px; }
  .tile { margin: 0; background: #071B2D; border: 1px solid #123B59; border-radius: 14px; overflow: hidden; }
  .tile img { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; }
  figcaption { padding: 14px 18px 16px; border-top: 1px solid #123B59; }
  .names { display: flex; justify-content: space-between; align-items: baseline; }
  .en { font-size: 20px; font-weight: 600; }
  .ar { font-family: Cairo, sans-serif; font-size: 18px; color: #B7C9DB; direction: rtl; }
  .stats { margin-top: 6px; font-size: 13px; color: #93A8BD; font-variant-numeric: tabular-nums; }
  .legend { background: #071B2D; border: 1px solid #123B59; border-radius: 14px; padding: 26px; display: flex; flex-direction: column; gap: 14px; }
  .legend h2 { margin: 0 0 4px; font-size: 20px; }
  .legend p { margin: 0; color: #A3B8CC; font-size: 14px; line-height: 1.55; }
  .sws { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 6px; }
  .sw { display: flex; gap: 10px; align-items: center; font-size: 13px; color: #B7C9DB; }
  .sw i { width: 30px; height: 30px; border-radius: 6px; border: 1px solid #ffffff22; flex: none; }
  .sw b { color: #F1F6FC; font-weight: 600; }
</style></head><body>
<header>
  <div><h1>Operations Monitoring Center — 3D Infrastructure Asset Library v01</h1>
  <div class="sub">Blender 5.3 · Cycles · identical studio, lighting and orthographic isometric camera · shared scale (Data Center framed at 0.91× to fit) · GLB-ready PBR</div></div>
  <div class="sub">Phase 01 · pending approval</div>
</header>
<section class="grid">${tiles}
  <div class="legend">
    <h2>Design system</h2>
    <p>Dark navy metal, beveled edges, thin cyan platform perimeter, controlled emissive accents. Status colors limited to small LEDs.</p>
    <div class="sws">${swatches}</div>
    <p>Platform height 0.125 m on every asset · front faces −Y (glTF +Z) · origin at platform center, ground level · rim anchors in metadata.</p>
  </div>
</section></body></html>`;

const htmlPath = path.join(here, 'contact_sheet.html');
fs.writeFileSync(htmlPath, html);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 2400, height: 1600 }, deviceScaleFactor: 1 });
await page.goto(`file://${htmlPath}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(here, 'contact_sheet_v01.png'), fullPage: true });
await browser.close();
console.log('contact sheet written');
