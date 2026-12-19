/**
 * Phase 01 final composition + UI polish validation.
 * Resolutions × languages × modes: GLB loading, framing, label overlap, overlay clearance,
 * bottom card order, typography, card overflow, tooltip, selection, scenario, fps, errors.
 *
 *   node validation/validate-phase01.mjs
 */

import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, 'screenshots', 'phase01');
fs.mkdirSync(out, { recursive: true });
const URL = 'http://localhost:4173/';
const SIZES = [
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
];
const LANGS = ['ar', 'en'];
const CARD_ORDER = ['traffic.title', 'attacks.title', 'availability.title', 'kpi.title'];

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });
const results = [];

for (const [width, height] of SIZES) {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  const failedRequests = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('requestfailed', (r) => failedRequests.push(r.url()));

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.setItem('omc.lang', 'ar'));

  for (const lang of LANGS) {
    await page.evaluate((l) => localStorage.setItem('omc.lang', l), lang);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(
      () => {
        const v = window.__infraView;
        if (!v || v.assetMeshes.size < 11) return false;
        return [...v.assetMeshes.values()].every((e) => e.model.userData.fromGlb);
      },
      null,
      { timeout: 40000 }
    );
    await page.waitForTimeout(1200);

    const r = await page.evaluate(({ cardOrder }) => {
      const rect = (el) => {
        const b = el.getBoundingClientRect();
        return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom };
      };
      const overlap = (a, b, m = 0) => a.x < b.r - m && a.r > b.x + m && a.y < b.b - m && a.b > b.y + m;
      const v = window.__infraView;
      const host = rect(document.getElementById('viz-canvas-host'));
      const overlays = ['.viz-mode-switcher', '.viz-legend', '.viz-scenario', '.viz-help'].map((s) => ({
        s,
        ...rect(document.querySelector(s)),
      }));

      // Asset projected bounding boxes
      const assets = [];
      for (const id of v.assetMeshes.keys()) assets.push({ id, ...v.screenRectOf(id) });
      const labels = [...document.querySelectorAll('.viz-asset-label')].map((el) => ({
        text: el.textContent.trim(),
        ...rect(el),
      }));
      const labelOverlaps = [];
      for (let i = 0; i < labels.length; i++)
        for (let j = i + 1; j < labels.length; j++)
          if (overlap(labels[i], labels[j], 1)) labelOverlaps.push([labels[i].text, labels[j].text]);
      const outOfHost = [...assets, ...labels].filter(
        (a) => a.x < host.x - 1 || a.r > host.r + 1 || a.y < host.y - 1 || a.b > host.b + 1
      ).map((a) => a.id || a.text);
      const overlayHits = [];
      for (const o of overlays)
        for (const a of [...assets, ...labels]) if (overlap(o, a, 2)) overlayHits.push([o.s, a.id || a.text]);
      const assetOverlaps = [];
      // Platform footprints overlapping (3D models should never touch)
      const ids = [...v.assetMeshes.keys()];
      for (let i = 0; i < ids.length; i++)
        for (let j = i + 1; j < ids.length; j++) {
          const A = v.assetMeshes.get(ids[i]);
          const B = v.assetMeshes.get(ids[j]);
          const pa = A.model.userData.platform, pb = B.model.userData.platform;
          if (!pa || !pb) continue;
          const dx = Math.abs(A.group.position.x - B.group.position.x);
          const dz = Math.abs(A.group.position.z - B.group.position.z);
          if (dx < pa.hx + pb.hx + 0.2 && dz < pa.hz + pb.hz + 0.2) assetOverlaps.push([ids[i], ids[j]]);
        }

      // Bottom card order (physical left → right)
      const cards = cardOrder.map((k) => {
        const h = document.querySelector(`.bottom-analytics [data-i18n="${k}"]`);
        return { k, x: h.closest('.card').getBoundingClientRect().x };
      });
      const orderOk = cards.every((c, i) => i === 0 || c.x > cards[i - 1].x);

      const px = (s) => {
        const el = document.querySelector(s);
        return el ? parseFloat(getComputedStyle(el).fontSize) : null;
      };
      const typography = {
        appTitle: px('.nav-title'),
        nav: px('.nav-tab-label'),
        cardHeading: px('.card-title'),
        content: px('.stat-name'),
        secondary: px('.alert-time'),
        kpi: px('.attack-number'),
        infraLabel: px('.viz-asset-name'),
        tag: px('.tag'),
      };
      const tooSmall = [...document.querySelectorAll('body *')].filter((el) => {
        if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
        if (!el.getClientRects().length || el.closest('.tooltip:not(.visible), .details-panel:not(.open)')) return false;
        return parseFloat(getComputedStyle(el).fontSize) < 12;
      }).map((el) => `${el.className || el.tagName}:${getComputedStyle(el).fontSize}`);

      // Clipped content (overflow hidden with content larger than box, excluding intentional ellipsis/scroll)
      const clipped = [];
      document.querySelectorAll('.card, .card *').forEach((el) => {
        const cs = getComputedStyle(el);
        if (cs.overflowY === 'hidden' && el.scrollHeight > el.clientHeight + 2 && !cs.webkitLineClamp?.match(/\d/)) {
          if (cs.textOverflow === 'ellipsis' || cs.whiteSpace === 'nowrap') return;
          clipped.push(`${el.className}:${el.scrollHeight}>${el.clientHeight}`);
        }
      });
      const linkCount = v.connectionGroup.children.length;
      return {
        dir: document.documentElement.dir,
        assetsLoaded: [...v.assetMeshes.values()].filter((e) => e.model.userData.fromGlb).length,
        labelOverlaps,
        outOfHost,
        overlayHits,
        assetOverlaps,
        cardOrder: cards.map((c) => c.k),
        orderOk,
        typography,
        tooSmall: [...new Set(tooSmall)].slice(0, 15),
        clipped,
        linkCount,
        pulses: v.pulses.length,
      };
    }, { cardOrder: CARD_ORDER }).catch((e) => ({ evalError: String(e) }));

    // fps over 2s in infrastructure mode
    const fps = await page.evaluate(
      () =>
        new Promise((res) => {
          let n = 0;
          const t0 = performance.now();
          const f = () => {
            n++;
            if (performance.now() - t0 < 2000) requestAnimationFrame(f);
            else res(Math.round((n * 1000) / (performance.now() - t0)));
          };
          requestAnimationFrame(f);
        })
    );

    const tag = `${width}x${height}_${lang}`;
    await page.screenshot({ path: path.join(out, `full_${tag}.png`) });
    if (width === 1920) {
      await page.locator('#viz-canvas-host').screenshot({ path: path.join(out, `infra_${lang}.png`) });
    }

    // Pulse movement (animated connections)
    const pulseMoved = await page.evaluate(async () => {
      const p = window.__infraView.pulses[0]?.mesh.position.clone();
      await new Promise((r) => setTimeout(r, 400));
      return p ? p.distanceTo(window.__infraView.pulses[0].mesh.position) > 0.01 : false;
    });

    // Tooltip + selection on the Databases asset
    const pt = await page.evaluate(() => {
      const v = window.__infraView;
      const b = v.screenRectOf('databases');
      return { x: b.x + b.w / 2, y: b.y + b.h * 0.62 };
    });
    await page.mouse.move(pt.x, pt.y);
    await page.waitForTimeout(300);
    const tooltip = await page.evaluate(() => {
      const el = document.getElementById('tooltip');
      return el.classList.contains('visible') ? el.textContent.replace(/\s+/g, ' ').trim() : null;
    });
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(400);
    const selection = await page.evaluate(() => ({
      selected: window.__infraView.selectedId,
      detailsOpen: document.getElementById('details-panel').classList.contains('open'),
      labelSelected: !!document.querySelector('.viz-asset-label.is-selected'),
    }));
    await page.evaluate(() => document.querySelector('.details-panel-close')?.click());

    // Scenario: database outage — links/labels reflect simulation state
    await page.selectOption('#scenario-select', 'dbOutage');
    await page.waitForTimeout(2200);
    const scenario = await page.evaluate(() => ({
      criticalLabels: [...document.querySelectorAll('.viz-asset-label.status-critical, .viz-asset-label.status-unavailable')].map((e) => e.textContent.trim()),
      warningLabels: [...document.querySelectorAll('.viz-asset-label.status-warning')].map((e) => e.textContent.trim()),
      linkColors: [...new Set(window.__infraView.connectionGroup.children.map((c) => c.material.color.getHexString()))],
    }));
    if (width === 1920) await page.screenshot({ path: path.join(out, `scenario_dbOutage_${lang}.png`) });
    await page.selectOption('#scenario-select', 'normal');
    await page.waitForTimeout(1200);

    // Topology mode
    await page.click('#mode-topo');
    await page.mouse.move(5, 5);
    await page.waitForTimeout(1800);
    const topo = await page.evaluate(() => ({
      infraHidden: getComputedStyle(window.__infraView.renderer.domElement).display === 'none',
      bottomUnchanged: !!document.querySelector('.bottom-analytics'),
    }));
    await page.screenshot({ path: path.join(out, `topology_${tag}.png`) });
    await page.click('#mode-infra');
    await page.waitForTimeout(800);

    results.push({ size: `${width}x${height}`, lang, fps, pulseMoved, tooltip, selection, scenario, topo, ...r });
  }
  results.push({ size: `${width}x${height}`, errors, failedRequests });
  await page.close();
}

console.log(JSON.stringify(results, null, 2));
fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
await browser.close();
