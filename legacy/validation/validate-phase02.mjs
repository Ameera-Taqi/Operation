/**
 * Phase 02 validation — data consistency, incident focus flow, selection,
 * mode switching, language purity, console errors, rendering performance
 * and deliverable screenshots at 1440×900 and 1920×1080.
 *
 *   node validation/validate-phase02.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.env.OMC_URL || 'http://localhost:4173/';
const OUT = path.resolve('validation/screenshots/phase02');
fs.mkdirSync(OUT, { recursive: true });
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];
const SCENARIO_IDS = ['normal', 'dbOutage', 'serverFailure', 'networkDisconnect', 'highLatency', 'appOutage', 'cyberThreat', 'serviceDegradation', 'threatBlocked', 'recovery'];

const results = { consistency: [], checks: [], performance: {}, language: {}, errors: [], screenshots: [] };
const check = (name, pass, detail = '') => {
  results.checks.push({ name, pass: !!pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function openPage(size, lang) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1 });
  await ctx.addInitScript((l) => localStorage.setItem('omc.lang', l), lang);
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') results.errors.push(`[${size.width} ${lang}] ${m.text()}`);
  });
  page.on('pageerror', (e) => results.errors.push(`[${size.width} ${lang}] pageerror ${e.message}`));
  await page.goto(`${URL}?v=${Date.now()}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__omc && window.__infraView && window.__topoView, null, { timeout: 20000 });
  await page.waitForTimeout(4500); // GLB library + camera refit settle
  return { ctx, page };
}

const shot = async (page, name) => {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file });
  results.screenshots.push(path.relative(process.cwd(), file));
};

async function setScenario(page, id) {
  await page.selectOption('#scenario-select', id);
  await page.waitForTimeout(600);
}

async function focusFirstAlert(page, predicate = null) {
  const id = await page.evaluate((pred) => {
    const s = window.__omc.engine.getState();
    const a = pred ? s.alerts.find((x) => x.id === pred) : s.alerts[0];
    return a?.id;
  }, predicate);
  await page.click(`.alert-item[data-alert-id="${id}"]`);
  await page.waitForTimeout(1100);
  return id;
}

/* —— 1. Data consistency across every scenario (state + rendered DOM) —— */
async function consistency(page) {
  for (const id of SCENARIO_IDS) {
    await setScenario(page, id);
    const r = await page.evaluate(() => {
      const s = window.__omc.engine.getState();
      const d = s.distribution;
      const distSum = d.healthy + d.warning + d.critical + d.unavailable;
      const pctSum = Object.values(s.distributionPct).reduce((a, b) => a + b, 0);
      const catSum = s.systemCounts.networkDevices + s.systemCounts.securityDevices + s.systemCounts.servers;
      const svcMean = s.services.reduce((a, x) => a + x.availability, 0) / s.services.length;
      const { total24h, previous24h, deltaPct } = s.attackStats;
      const expectDelta = Math.round(((total24h - previous24h) / previous24h) * 100);
      const domNum = (sel) => Number(document.querySelector(sel).textContent.replace(/[^\d]/g, ''));
      const domCounts = [...document.querySelectorAll('.dist-item:not(.dist-total) .dist-count')].map((e) => Number(e.textContent.replace(/[^\d]/g, '')));
      const linkIds = new Set(s.links.map((l) => l.id));
      const entityIds = new Set([...s.assets.map((a) => a.id), ...s.devices.map((x) => x.id)]);
      const badRefs = s.alerts.flatMap((a) => [...a.assetIds.filter((x) => !entityIds.has(x)), ...a.pathConnIds.filter((x) => !linkIds.has(x))]);
      const pctFromCounts = Math.round((d.healthy / distSum) * 100);
      return {
        total: s.systemCounts.totalSystems,
        distSum,
        catSum,
        pctSum,
        healthPct: s.healthPct,
        pctFromCounts,
        dist: d,
        overall: s.overallHealth,
        kpiAvail: s.kpis.availability,
        svcMean: Math.round(svcMean * 10) / 10,
        deltaPct,
        expectDelta,
        alerts: s.alerts.length,
        domAlerts: document.querySelectorAll('.alert-item').length,
        domTotal: domNum('#stat-total'),
        domDistSum: domCounts.reduce((a, b) => a + b, 0),
        domDonut: domNum('#donut-pct'),
        domHealth: document.querySelector('#health-label').className.split(' ').pop(),
        badRefs,
        suspectedButConfirmedPath: s.alerts.filter((a) => !a.confirmed && a.pathKind === 'failed').map((a) => a.id),
      };
    });
    const ok =
      r.distSum === r.total &&
      r.catSum === r.total &&
      r.pctSum === 100 &&
      r.domTotal === r.total &&
      r.domDistSum === r.total &&
      r.domDonut === r.healthPct &&
      Math.abs(r.kpiAvail - r.svcMean) <= 0.1 &&
      r.deltaPct === r.expectDelta &&
      r.alerts === r.domAlerts &&
      r.domHealth === r.overall &&
      r.badRefs.length === 0 &&
      r.suspectedButConfirmedPath.length === 0;
    results.consistency.push({ scenario: id, ok, ...r });
    check(`consistency ${id}`, ok, `total ${r.total}, dist ${r.distSum}, pct ${r.pctSum}, health ${r.healthPct}%, overall ${r.overall}, KPI ${r.kpiAvail}/${r.svcMean}, attacks Δ${r.deltaPct}%`);
  }
  await setScenario(page, 'normal');
}

/* —— 2. Incident focus, mode switching, selection, reset —— */
async function interaction(page) {
  await setScenario(page, 'cyberThreat');
  const alertId = await focusFirstAlert(page, 'scn-cyber');
  let s = await page.evaluate(() => {
    const st = window.__omc.engine.getState();
    return {
      focus: st.focusAlertId,
      panel: document.querySelector('#details-panel').dataset.mode,
      open: document.querySelector('#details-panel').classList.contains('open'),
      chip: !document.querySelector('#focus-chip').hidden,
      pressed: document.querySelector('.alert-item.is-focused')?.getAttribute('aria-pressed'),
      infraDim: document.querySelectorAll('.viz-asset-label.is-dimmed').length,
      infraFocus: [...document.querySelectorAll('.viz-asset-label.is-focus')].length,
      panelText: document.querySelector('#details-panel').innerText,
    };
  });
  check('alert selection focuses incident', s.focus === alertId && s.open && s.panel === 'incident' && s.chip && s.pressed === 'true', JSON.stringify({ focus: s.focus, panel: s.panel, chip: s.chip }));
  check('unrelated infrastructure dimmed, not hidden', s.infraDim > 0 && s.infraFocus > 0, `dimmed ${s.infraDim}, focused ${s.infraFocus}`);
  check('suspected incident not presented as confirmed', !/Confirmed|مؤكد/.test(s.panelText.split('\n').slice(0, 6).join(' ')) || /Suspected|مشتبه/.test(s.panelText), 'confidence chip shows suspected');

  await page.click('#mode-topo');
  await page.waitForTimeout(1600);
  s = await page.evaluate(() => ({
    focus: window.__omc.engine.getState().focusAlertId,
    mode: window.__omc.getMode(),
    chip: !document.querySelector('#focus-chip').hidden,
    topoFocus: window.__topoView._focusId,
    dimmed: [...document.querySelectorAll('.topo-label.is-dimmed')].length,
  }));
  check('incident preserved across mode switch (topology)', s.focus === alertId && s.mode === 'topology' && s.chip && s.topoFocus === alertId && s.dimmed > 0, JSON.stringify(s));

  await page.click('#mode-infra');
  await page.waitForTimeout(1400);
  s = await page.evaluate(() => ({ focus: window.__omc.engine.getState().focusAlertId, dimmed: [...document.querySelectorAll('.viz-asset-label.is-dimmed')].filter((e) => e.getClientRects().length).length }));
  check('incident preserved switching back (infrastructure)', s.focus === alertId && s.dimmed > 0, JSON.stringify(s));

  await page.click('.focus-chip-exit');
  await page.waitForTimeout(1000);
  s = await page.evaluate(() => ({
    focus: window.__omc.engine.getState().focusAlertId,
    chip: !document.querySelector('#focus-chip').hidden,
    dimmed: [...document.querySelectorAll('.viz-asset-label.is-dimmed')].filter((e) => e.closest('div[style*="display: none"]') === null && e.getClientRects().length).length,
    open: document.querySelector('#details-panel').classList.contains('open'),
  }));
  check('exit focus clears highlighting', !s.focus && !s.chip && s.dimmed === 0 && !s.open, JSON.stringify(s));

  // Keyboard: alert reachable and activatable with Enter, Escape exits
  await page.focus('.alert-item');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  const kb1 = await page.evaluate(() => window.__omc.engine.getState().focusAlertId);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  const kb2 = await page.evaluate(() => window.__omc.engine.getState().focusAlertId);
  check('keyboard: Enter focuses alert, Escape exits', !!kb1 && !kb2, `${kb1} → ${kb2}`);

  // Asset selection (infrastructure)
  await setScenario(page, 'normal');
  const pt = await page.evaluate(() => window.__infraView.screenPointOf('databases'));
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(700);
  s = await page.evaluate(() => ({
    sel: window.__omc.engine.getState().selectedAssetId,
    panel: document.querySelector('#details-panel').dataset.mode,
    text: document.querySelector('#details-panel').innerText,
  }));
  check('asset selection (infrastructure) opens details', s.sel === 'databases' && s.panel === 'asset', s.text.split('\n').slice(0, 2).join(' | '));
  results.assetPanelSample = s.text;

  // Device selection (topology) incl. stale/missing data labelling
  await page.click('#mode-topo');
  await page.waitForTimeout(1500);
  for (const dev of ['DB-01', 'BS-09', 'SVC-04']) {
    await page.click('.details-panel-close').catch(() => {});
    const p = await page.evaluate((d) => window.__topoView.screenPointOf(d), dev);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => ({
      sel: window.__omc.engine.getState().selectedAssetId,
      flags: [...document.querySelectorAll('#details-panel .data-flag')].map((e) => e.className.replace('data-flag ', '')),
    }));
    const expect = dev === 'BS-09' ? r.flags.includes('stale') : dev === 'SVC-04' ? r.flags.includes('missing') : r.flags.includes('live');
    check(`device selection (topology) ${dev}`, r.sel === dev && expect && r.flags.includes('simulated'), `selected ${r.sel}, flags ${r.flags.join(',')}`);
  }

  // Reset view restores the default camera (baseline taken after the panel framing pan settles)
  await page.waitForTimeout(700);
  const before = await page.evaluate(() => window.__topoView.camera.position.toArray().map((v) => +v.toFixed(2)));
  await page.mouse.move(700, 400);
  await page.mouse.wheel(0, -600);
  await page.waitForTimeout(500);
  const moved = await page.evaluate(() => window.__topoView.camera.position.toArray().map((v) => +v.toFixed(2)));
  await page.click('#viz-reset');
  await page.waitForTimeout(1100);
  const after = await page.evaluate(() => window.__topoView.camera.position.toArray().map((v) => +v.toFixed(2)));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  check('reset view restores default camera', dist(before, moved) > 0.5 && dist(before, after) < 0.2, `moved ${dist(before, moved).toFixed(2)}, after reset ${dist(before, after).toFixed(2)} [${before}] [${after}]`);
  await page.click('.details-panel-close').catch(() => {});
  await page.click('#mode-infra');
  await page.waitForTimeout(1200);
}

/* —— 3. Single-language enforcement —— */
async function languagePurity(page, lang, label) {
  const r = await page.evaluate((lng) => {
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      const el = n.parentElement;
      const txt = n.textContent.trim();
      if (!txt || !el || el.closest('script,style,.lang-btn,.tooltip')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || !el.getClientRects().length) continue;
      if (el.closest('[hidden]')) continue;
      if (lng === 'ar') {
        const words = txt.match(/[A-Za-z][A-Za-z0-9/\-]*/g) || [];
        const bad = words.filter((w) => !/^([A-Z0-9][A-Z0-9/\-]*|ms|Mbps|i)$/.test(w));
        if (bad.length) out.push(txt);
      } else if (/[\u0600-\u06FF]/.test(txt)) out.push(txt);
    }
    return [...new Set(out)];
  }, lang);
  results.language[label] = r;
  check(`single language ${label}`, r.length === 0, r.slice(0, 5).join(' | '));
}

/* —— 4. Performance —— */
async function measure(page, label, ms = 4000) {
  return page.evaluate(
    async ({ ms }) => {
      const view = window.__omc.getMode() === 'infrastructure' ? window.__infraView : window.__topoView;
      const info = view.renderer.info;
      const r = view.renderer;
      const origRender = r.render.bind(r);
      let cpu = 0;
      r.render = (...args) => {
        const t = performance.now();
        origRender(...args);
        cpu += performance.now() - t;
      };
      info.autoReset = false;
      const frameCalls = [];
      const frameTris = [];
      const frameCpu = [];
      const times = [];
      let last = performance.now();
      const t0 = last;
      await new Promise((resolve) => {
        const f = (now) => {
          frameCalls.push(info.render.calls);
          frameTris.push(info.render.triangles);
          frameCpu.push(cpu);
          info.reset();
          cpu = 0;
          times.push(now - last);
          last = now;
          if (now - t0 < ms) requestAnimationFrame(f);
          else resolve();
        };
        requestAnimationFrame(f);
      });
      r.render = origRender;
      info.autoReset = true;
      times.shift();
      times.sort((a, b) => a - b);
      const mean = times.reduce((a, b) => a + b, 0) / times.length;
      const med = (arr) => [...arr.slice(2)].sort((a, b) => a - b)[Math.floor((arr.length - 2) / 2)];
      return {
        renderCpuMs: +med(frameCpu).toFixed(2),
        fps: +(1000 / mean).toFixed(1),
        p95FrameMs: +times[Math.floor(times.length * 0.95)].toFixed(1),
        maxFrameMs: +times.at(-1).toFixed(1),
        drawCalls: med(frameCalls),
        triangles: med(frameTris),
        geometries: info.memory.geometries,
        textures: info.memory.textures,
      };
    },
    { ms }
  ).then((r) => ({ label, ...r }));
}

async function performanceSuite(page, sizeLabel) {
  const perf = [];
  await setScenario(page, 'normal');
  perf.push(await measure(page, 'infrastructure idle'));
  await page.click('#mode-topo');
  await page.waitForTimeout(1500);
  perf.push(await measure(page, 'topology idle'));
  await setScenario(page, 'cyberThreat');
  await focusFirstAlert(page, 'scn-cyber');
  perf.push(await measure(page, 'topology incident focus'));

  const timings = await page.evaluate(async () => {
    const e = window.__omc.engine;
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const out = {};
    let t = performance.now();
    e.applyScenario('dbOutage');
    await frame();
    out.scenarioSwitchTopoMs = +(performance.now() - t).toFixed(1);
    const id = e.getState().alerts[0].id;
    t = performance.now();
    e.focusAlert(id);
    await frame();
    out.incidentFocusMs = +(performance.now() - t).toFixed(1);
    t = performance.now();
    e.selectAsset('DB-01');
    await frame();
    out.selectionMs = +(performance.now() - t).toFixed(1);
    e.focusAlert(null);
    return out;
  });

  // Resource stability: cycle every scenario twice in topology, geometry/texture counts must not grow
  const leak = await page.evaluate(async (ids) => {
    const e = window.__omc.engine;
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const mem = () => ({ ...window.__topoView.renderer.info.memory });
    for (const id of ids) { e.applyScenario(id); await frame(); }
    for (const id of ids) { e.applyScenario(id); await frame(); }
    const first = mem();
    for (let k = 0; k < 3; k++) for (const id of ids) { e.applyScenario(id); await frame(); }
    const second = mem();
    e.applyScenario('normal');
    return { first, second };
  }, SCENARIO_IDS);
  await page.click('.focus-chip-exit').catch(() => {});
  await page.click('#mode-infra');
  await page.waitForTimeout(1500);
  perf.push(await measure(page, 'infrastructure after mode round-trip'));
  results.performance[sizeLabel] = { frames: perf, timings, leak };
  check(`no resource growth over scenario cycles (${sizeLabel})`, leak.second.geometries <= leak.first.geometries && leak.second.textures <= leak.first.textures, JSON.stringify(leak));
  const loops = await page.evaluate(() => ({ infra: window.__infraView._raf != null, topo: window.__topoView._raf != null }));
  check(`only the visible view runs a render loop (${sizeLabel})`, loops.infra && !loops.topo, JSON.stringify(loops));
}

/* —— 5. Layout sanity —— */
async function layout(page, label) {
  const r = await page.evaluate(() => {
    const clipped = [...document.querySelectorAll('.alert-item .tag, .alert-title, .stat-value, .dist-count, .dist-pct, .kpi-gauge-value')].filter((e) => {
      const p = e.getBoundingClientRect();
      const card = e.closest('.alert-item, .card')?.getBoundingClientRect();
      return card && (p.right > card.right + 1 || p.left < card.left - 1);
    }).length;
    const vc = document.querySelector('#viz-container').getBoundingClientRect();
    const outside = [...document.querySelectorAll('.viz-asset-label')].filter((e) => {
      const p = e.getBoundingClientRect();
      return p.width && (p.left < vc.left - 2 || p.right > vc.right + 2 || p.top < vc.top - 2 || p.bottom > vc.bottom + 2);
    }).length;
    const labels = [...document.querySelectorAll('.viz-asset-label')].map((e) => e.getBoundingClientRect()).filter((p) => p.width);
    let overlaps = 0;
    for (let i = 0; i < labels.length; i++)
      for (let j = i + 1; j < labels.length; j++) {
        const a = labels[i], b = labels[j];
        if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) overlaps++;
      }
    const sel = document.querySelector('#scenario-select').getBoundingClientRect().width;
    const visibleAlerts = [...document.querySelectorAll('.alert-item')].filter((e) => {
      const p = e.getBoundingClientRect();
      const l = document.querySelector('#alert-list').getBoundingClientRect();
      return p.bottom <= l.bottom + 1;
    }).length;
    return { clipped, outside, overlaps, selectWidth: Math.round(sel), visibleAlerts };
  });
  check(`layout ${label}`, r.clipped === 0 && r.outside === 0 && r.overlaps === 0 && r.selectWidth >= 220, JSON.stringify(r));
}

/* —— Run —— */
for (const size of SIZES) {
  const sizeLabel = `${size.width}x${size.height}`;
  for (const lang of ['en', 'ar']) {
    const { ctx, page } = await openPage(size, lang);
    const tag = `${sizeLabel}-${lang}`;

    await layout(page, `${tag} infrastructure`);
    await shot(page, `${tag}-01-normal-infrastructure`);
    await languagePurity(page, lang, `${tag} infrastructure`);
    await page.click('#mode-topo');
    await page.waitForTimeout(1800);
    await shot(page, `${tag}-02-normal-topology`);
    await languagePurity(page, lang, `${tag} topology`);
    await page.click('#mode-infra');
    await page.waitForTimeout(1500);

    // Cybersecurity incident, focused in infrastructure
    await setScenario(page, 'cyberThreat');
    await focusFirstAlert(page, 'scn-cyber');
    await page.waitForTimeout(600);
    await shot(page, `${tag}-03-cyber-incident-infrastructure`);
    await languagePurity(page, lang, `${tag} incident panel`);
    await page.click('#mode-topo');
    await page.waitForTimeout(1800);
    await shot(page, `${tag}-03b-cyber-incident-topology`);
    await page.click('.focus-chip-exit');
    await page.click('#mode-infra');
    await page.waitForTimeout(1500);

    // Database outage overview, then its incident details in topology
    await setScenario(page, 'dbOutage');
    await page.waitForTimeout(800);
    await shot(page, `${tag}-04-database-outage`);
    await page.click('#mode-topo');
    await page.waitForTimeout(1500);
    await focusFirstAlert(page, 'scn-db');
    await page.waitForTimeout(700);
    await shot(page, `${tag}-05-incident-details-topology`);
    await page.click('.focus-chip-exit');
    await page.click('#mode-infra');
    await page.waitForTimeout(1200);

    // Asset details with metrics (language purity incl. metric labels)
    await setScenario(page, 'normal');
    const pt = await page.evaluate(() => window.__infraView.screenPointOf('core-systems'));
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(700);
    await shot(page, `${tag}-06-asset-details`);
    await languagePurity(page, lang, `${tag} asset panel`);
    await page.click('.details-panel-close');

    if (lang === 'en') {
      await consistency(page);
      await interaction(page);
      await performanceSuite(page, sizeLabel);
    }
    await ctx.close();
  }
}

await browser.close();
check('no console errors', results.errors.length === 0, results.errors.slice(0, 5).join(' | '));
fs.writeFileSync('validation/phase02-results.json', JSON.stringify(results, null, 2));
const failed = results.checks.filter((c) => !c.pass);
console.log(`\n${results.checks.length - failed.length}/${results.checks.length} checks passed`);
for (const [k, v] of Object.entries(results.performance)) {
  console.log(`\nPerformance ${k}`);
  for (const f of v.frames) console.log(`  ${f.label}: ${f.fps} fps, p95 ${f.p95FrameMs} ms, max ${f.maxFrameMs} ms, render CPU ${f.renderCpuMs} ms/frame, ${f.drawCalls} draw calls, ${f.triangles} tris`);
  console.log(`  timings ${JSON.stringify(v.timings)}`);
}
process.exit(failed.length ? 1 : 0);
