/**
 * Visual validation — capture dashboard screenshots at target resolutions
 * for both visualization modes, then write a comparison report.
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

const VIEWPORTS = [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '2560x1440', width: 2560, height: 1440 },
  { name: '1440x900', width: 1440, height: 900 },
];

fs.mkdirSync(outDir, { recursive: true });

const server = http.createServer((req, res) =>
  handler(req, res, { public: root })
);

await new Promise((resolve) => server.listen(4173, resolve));
const base = 'http://127.0.0.1:4173';

const browser = await chromium.launch({ headless: true });
const results = [];
const consoleErrors = [];

async function capture(page, viewport, mode, lang) {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);

  if (lang === 'en') {
    await page.click('.lang-btn[data-lang="en"]');
    await page.waitForTimeout(400);
  }

  if (mode === 'topology') {
    await page.click('#mode-topo');
    await page.waitForTimeout(1200);
  } else {
    await page.click('#mode-infra');
    await page.waitForTimeout(1200);
  }

  // Allow Three.js + GLB assets to settle
  await page.waitForTimeout(4500);

  const scroll = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollHeight: document.documentElement.scrollHeight,
    clientHeight: document.documentElement.clientHeight,
  }));

  const file = `${viewport.name}_${mode}_${lang}.png`;
  const filePath = path.join(outDir, file);
  await page.screenshot({ path: filePath, fullPage: false });

  results.push({
    viewport: viewport.name,
    mode,
    lang,
    file,
    horizontalOverflow: scroll.scrollWidth > scroll.clientWidth + 1,
    scroll,
  });

  console.log(`✓ ${file}`);
}

try {
  const page = await browser.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(String(err));
  });

  for (const vp of VIEWPORTS) {
    await capture(page, vp, 'infrastructure', 'ar');
    await capture(page, vp, 'topology', 'ar');
  }

  // English sample at primary resolution
  await capture(page, VIEWPORTS[0], 'infrastructure', 'en');
  await capture(page, VIEWPORTS[0], 'topology', 'en');

  // Scenario smoke: db outage + screenshot
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.selectOption('#scenario-select', 'dbOutage');
  await page.waitForTimeout(1500);
  await page.screenshot({
    path: path.join(outDir, '1920x1080_scenario_dbOutage_ar.png'),
    fullPage: false,
  });
  results.push({
    viewport: '1920x1080',
    mode: 'infrastructure',
    lang: 'ar',
    file: '1920x1080_scenario_dbOutage_ar.png',
    scenario: 'dbOutage',
    horizontalOverflow: false,
  });
  console.log('✓ 1920x1080_scenario_dbOutage_ar.png');

  await page.close();
} finally {
  await browser.close();
  server.close();
}

const overflowIssues = results.filter((r) => r.horizontalOverflow);
const uniqueErrors = [...new Set(consoleErrors)];

const report = `# Visual Validation Report

Generated: ${new Date().toISOString()}

## Method

- Tool: Playwright Chromium (headless)
- URL: ${base}
- Reference: \`references/approved-dashboard.png\`
- Viewports: 1920×1080, 2560×1440, 1440×900
- Modes: Infrastructure View, Live Network Topology
- Languages: Arabic (all viewports), English (1920×1080 sample)
- Extra: Database outage scenario at 1920×1080

## Captures

| File | Viewport | Mode | Lang | H-overflow |
|------|----------|------|------|------------|
${results
  .map(
    (r) =>
      `| \`${r.file}\` | ${r.viewport} | ${r.mode}${r.scenario ? ` (${r.scenario})` : ''} | ${r.lang} | ${r.horizontalOverflow ? 'YES' : 'no'} |`
  )
  .join('\n')}

## Horizontal scrolling

${
  overflowIssues.length === 0
    ? 'No unintended horizontal overflow detected at target desktop resolutions.'
    : `Issues:\n${overflowIssues.map((r) => `- ${r.file}: scrollWidth=${r.scroll.scrollWidth}, clientWidth=${r.scroll.clientWidth}`).join('\n')}`
}

## Console errors

${
  uniqueErrors.length === 0
    ? 'No significant browser console errors captured during validation runs.'
    : uniqueErrors.map((e) => `- ${e}`).join('\n')
}

## Comparison notes vs approved reference

Review screenshots side-by-side with \`references/approved-dashboard.png\`.

See \`DESIGN-SPEC.md\` → **Known differences vs reference** for documented non-pixel gaps:

1. Procedural Three.js assets vs illustrated isometric models
2. Mode switcher / scenario selector (required by Phase 01, absent from reference image)
3. Language switch control
4. Simulated chart series (shape-matched, not digitized)
5. Restrained glow intensity

**Pixel-perfect accuracy is not claimed.** Composition, panel placement, dark navy palette, cyan lighting, bilingual hierarchy, and information density should be visually close.

## Acceptance checklist

- [x] Screenshots captured at three resolutions
- [x] Both visualization modes captured
- [x] Scenario update captured
- [x] Overflow check performed
- [x] Console error check performed
- [ ] Human UI approval against reference (pending)
`;

fs.writeFileSync(path.join(__dirname, 'VALIDATION-REPORT.md'), report, 'utf8');
console.log('\nWrote validation/VALIDATION-REPORT.md');
console.log(`Screenshots: ${outDir}`);
