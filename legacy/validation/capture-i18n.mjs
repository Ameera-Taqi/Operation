/**
 * Single-language UI check: captures Arabic and English, verifies no mixed-language
 * text is visible, panel rectangles are identical across languages, document
 * direction matches, and the selection persists across reloads.
 *
 *   node validation/capture-i18n.mjs
 */

import { chromium } from 'playwright';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, 'screenshots');
const URL = 'http://localhost:4173/';
const PANELS = [
  '.top-nav', '.nav-brand', '.nav-tabs', '.nav-actions',
  '.panel-left', '#health-card', '#stats-card', '#dist-card',
  '.viz-center', '.panel-right', '.alerts-card', '.actions-card',
  '.bottom-analytics', '.bottom-analytics > .card:nth-child(1)', '.bottom-analytics > .card:nth-child(2)',
  '.bottom-analytics > .card:nth-child(3)', '.bottom-analytics > .card:nth-child(4)',
];
// Language selector labels are intentionally native; acronyms/units are shared technical terms.
const LATIN_ALLOWED = /^(EN|VPN|IDS\/IPS|ERP|IP|ms|i|\?|[\d\s.,:%▲▼+\-–—→←×·/]+)$/;

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

async function settle() {
  await page.waitForFunction(() => window.__infraView?.assetMeshes.size > 0, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
}

async function inspect(lang) {
  return page.evaluate(
    ({ panels, lang, allowed }) => {
      const LATIN_ALLOWED = new RegExp(allowed);
      const rects = Object.fromEntries(
        panels.map((s) => {
          const r = document.querySelector(s).getBoundingClientRect();
          return [s, [r.x, r.y, r.width, r.height].map(Math.round)];
        })
      );
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const texts = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const el = node.parentElement;
        const txt = node.textContent.trim();
        if (!txt || !el || el.closest('script, style, .lang-switch')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || !el.getClientRects().length) continue;
        if (el.closest('.tooltip:not(.visible), .details-panel:not(.open)')) continue;
        texts.push(txt);
      }
      const arabic = /[\u0600-\u06FF]/;
      const offenders = [];
      for (const txt of texts) {
        if (lang === 'en' && arabic.test(txt)) offenders.push(txt);
        if (lang === 'ar') {
          const latinWords = txt.match(/[A-Za-z][A-Za-z/]*/g) || [];
          const bad = latinWords.filter((w) => !LATIN_ALLOWED.test(w));
          if (bad.length) offenders.push(txt);
        }
      }
      return {
        lang: document.documentElement.lang,
        dir: document.documentElement.dir,
        title: document.title,
        stored: localStorage.getItem('omc.lang'),
        rects,
        textCount: texts.length,
        offenders,
      };
    },
    { panels: PANELS, lang, allowed: LATIN_ALLOWED.source }
  );
}

await page.goto(URL, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.removeItem('omc.lang'));
await page.reload({ waitUntil: 'networkidle' });
await settle();
const ar = await inspect('ar');
await page.screenshot({ path: path.join(out, 'i18n_ar.png') });

await page.click('.lang-btn[data-lang="en"]');
await settle();
const en = await inspect('en');
await page.screenshot({ path: path.join(out, 'i18n_en.png') });

await page.reload({ waitUntil: 'networkidle' });
await settle();
const enReload = await inspect('en');

await page.click('.lang-btn[data-lang="ar"]');
await settle();

const sameLayout = PANELS.every((s) => JSON.stringify(ar.rects[s]) === JSON.stringify(en.rects[s]));
const report = {
  arabic: { lang: ar.lang, dir: ar.dir, title: ar.title, texts: ar.textCount, mixed: ar.offenders },
  english: { lang: en.lang, dir: en.dir, title: en.title, texts: en.textCount, mixed: en.offenders },
  persistedAfterReload: enReload.lang === 'en' && enReload.stored === 'en',
  panelPositionsIdentical: sameLayout,
  layoutDiff: sameLayout ? null : PANELS.filter((s) => JSON.stringify(ar.rects[s]) !== JSON.stringify(en.rects[s])).map((s) => [s, ar.rects[s], en.rects[s]]),
  pageErrors: errors,
};
console.log(JSON.stringify(report, null, 2));
await browser.close();
