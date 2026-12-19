/**
 * Phase 03 validation — final dashboard refinements.
 *   node validation/validate-phase03.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.env.OMC_URL || 'http://localhost:4173/';
const OUT = path.resolve('validation/screenshots/phase03');
fs.mkdirSync(OUT, { recursive: true });
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];
const SCENARIOS = ['normal', 'dbOutage', 'serverFailure', 'networkDisconnect', 'highLatency', 'appOutage', 'cyberThreat', 'serviceDegradation', 'threatBlocked', 'recovery'];

const results = { checks: [], errors: [], performance: {}, alertsVisible: {}, screenshots: [] };
const check = (name, pass, detail = '') => {
  results.checks.push({ name, pass: !!pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function openPage(size, lang) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1 });
  await ctx.addInitScript((l) => localStorage.setItem('omc.lang', l), lang);
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && results.errors.push(`[${size.width} ${lang}] ${m.text()}`));
  page.on('pageerror', (e) => results.errors.push(`[${size.width} ${lang}] pageerror ${e.message}`));
  await page.goto(`${URL}?v=${Date.now()}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__omc && window.__infraView?.assetMeshes.size >= 11, null, { timeout: 20000 });
  await page.waitForTimeout(4500);
  return { ctx, page };
}

const shot = async (page, name) => {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file });
  results.screenshots.push(path.relative(process.cwd(), file));
};
const settle = (page, ms = 900) => page.waitForTimeout(ms);
const setScenario = async (page, id) => {
  await page.selectOption('#scenario-select', id);
  await settle(page, 700);
};
const mode = async (page, m) => {
  await page.click(m === 'topology' ? '#mode-topo' : '#mode-infra');
  await settle(page, 1500);
};

/* —— Navigation —— */
async function navigation(page, tag) {
  await page.click('.nav-tab[data-nav="cybersecurity"]', { force: true });
  await page.click('.nav-tab[data-nav="alerts"]', { force: true });
  const r = await page.evaluate(() => ({
    active: [...document.querySelectorAll('.nav-tab.active')].map((e) => e.dataset.nav),
    current: [...document.querySelectorAll('.nav-tab[aria-current="page"]')].map((e) => e.dataset.nav),
  }));
  check(`navigation: only Dashboard active (${tag})`, r.active.join() === 'dashboard' && r.current.join() === 'dashboard', JSON.stringify(r));
}

/* —— KPI thresholds, alerts density, data integrity per scenario —— */
async function perScenario(page, tag) {
  const visible = {};
  for (const id of SCENARIOS) {
    await setScenario(page, id);
    const r = await page.evaluate(async () => {
      const { kpiStatus } = await import('/scripts/kpi-thresholds.js');
      const s = window.__omc.engine.getState();
      const kpiBad = [...document.querySelectorAll('.kpi-item')].filter((el) => {
        const kind = el.dataset.kpi;
        const value = kind === 'availability' ? s.kpis.availability : kind === 'responseMs' ? s.kpis.responseMs : s.kpis.utilization;
        const st = kpiStatus(kind, value);
        return el.dataset.status !== st || !el.querySelector(`.kpi-gauge-value.${st}`) || !el.querySelector(`.kpi-state.${st}`) || !el.title.includes(el.querySelector('.kpi-state').textContent.trim());
      }).map((e) => e.dataset.kpi);
      const svcBad = [...document.querySelectorAll('.avail-row')].filter((el, i) => el.dataset.status !== kpiStatus('availability', s.services[i].availability)).length;
      const list = document.querySelector('#alert-list').getBoundingClientRect();
      const items = [...document.querySelectorAll('.alert-item')];
      const complete = items.filter((e) => e.getBoundingClientRect().bottom <= list.bottom + 1).length;
      const clippedText = items.flatMap((e) => [...e.querySelectorAll('.alert-title, .alert-desc, .tag, .alert-time')]).filter((x) => { const cs = getComputedStyle(x); const clips = cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || cs.webkitLineClamp !== 'none'; return clips && (x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1); }).length;
      const scrollable = getComputedStyle(document.querySelector('#alert-list')).overflowY;
      // Group health shown in the 3D labels equals the data
      const labelMismatch = [...window.__infraView.assetMeshes.entries()].filter(([aid, e]) => {
        const st = s.assets.find((a) => a.id === aid).status;
        return !e.label.element.firstElementChild.classList.contains(`status-${st}`);
      }).map(([aid]) => aid);
      // Area health follows its member devices (critical child → at least warning)
      const rank = { healthy: 0, warning: 1, critical: 2, unavailable: 2 };
      const groupBad = s.assets.filter((a) => {
        const kids = s.devices.filter((d) => d.parent === a.id);
        return kids.some((d) => d.status === 'critical') && rank[a.status] < 1;
      }).map((a) => a.id);
      return { kpiBad, svcBad, complete, total: items.length, clippedText, scrollable, labelMismatch, groupBad, kpis: s.kpis };
    });
    visible[id] = `${r.complete}/${r.total}`;
    const ok = !r.kpiBad.length && !r.svcBad && r.clippedText === 0 && r.complete >= Math.min(4, r.total) && r.scrollable === 'auto' && !r.labelMismatch.length && !r.groupBad.length;
    check(`scenario ${id} (${tag})`, ok, `alerts ${r.complete}/${r.total} complete, clipped ${r.clippedText}, KPI ${JSON.stringify(r.kpis)} mismatches ${r.kpiBad.join(',') || 'none'}, labels ${r.labelMismatch.join(',') || 'ok'}, groups ${r.groupBad.join(',') || 'ok'}`);
  }
  results.alertsVisible[tag] = visible;
  await setScenario(page, 'normal');
}

/* —— Topology: stable positions, data-driven links only —— */
async function topologyIntegrity(page, tag) {
  await mode(page, 'topology');
  const snap = () => page.evaluate(() => [...window.__topoView._positions.entries()].map(([k, v]) => `${k}:${v.x.toFixed(3)},${v.z.toFixed(3)}`).join('|'));
  const base = await snap();
  let stable = true;
  for (const id of SCENARIOS) {
    await setScenario(page, id);
    if ((await snap()) !== base) stable = false;
  }
  check(`topology node positions stable across scenarios (${tag})`, stable);
  const links = await page.evaluate(() => {
    const v = window.__topoView;
    const s = window.__omc.engine.getState();
    const ids = new Set(s.links.map((l) => l.id));
    return { drawn: v._links.length, data: s.links.length, foreign: v._links.filter((e) => !ids.has(e.link.id)).length };
  });
  check(`topology draws only data relationships (${tag})`, links.foreign === 0 && links.drawn === links.data, JSON.stringify(links));
  await setScenario(page, 'normal');
  await mode(page, 'infrastructure');
}

/* —— Details panel framing —— */
async function overlapPanel(page, ids, view) {
  return page.evaluate(
    ({ ids, view }) => {
      const panel = document.querySelector('#details-panel').getBoundingClientRect();
      const v = view === 'infra' ? window.__infraView : window.__topoView;
      return ids
        .map((id) => [id, v.screenPointOf(id)])
        .filter(([, p]) => p && p.x > panel.left - 4 && p.y > panel.top && p.y < panel.bottom)
        .map(([id]) => id);
    },
    { ids, view }
  );
}

async function panelFraming(page, tag) {
  // Infrastructure: asset near the right edge
  await setScenario(page, 'normal');
  const pose = () => page.evaluate(() => {
    const v = window.__omc.getMode() === 'infrastructure' ? window.__infraView : window.__topoView;
    return [...v.camera.position.toArray(), v.camera.zoom].map((x) => +x.toFixed(3));
  });
  const p0 = await pose();
  let pt = await page.evaluate(() => window.__infraView.screenPointOf('vpn'));
  await page.mouse.click(pt.x, pt.y);
  await settle(page, 900);
  let hidden = await overlapPanel(page, ['vpn'], 'infra');
  const panel = await page.evaluate(() => {
    const p = document.querySelector('#details-panel');
    const r = p.getBoundingClientRect();
    return { open: p.classList.contains('open'), mode: p.dataset.mode, width: Math.round(r.width), overflow: getComputedStyle(p).overflowY };
  });
  check(`infra asset panel does not obscure selection (${tag})`, panel.open && panel.mode === 'asset' && hidden.length === 0, JSON.stringify({ ...panel, hidden }));
  check(`details panel responsive + independently scrollable (${tag})`, panel.width >= 272 && panel.width <= 340 && panel.overflow === 'auto', JSON.stringify(panel));
  await shot(page, `${tag}-asset-panel-infrastructure`);
  await page.click('.details-panel-close');
  await settle(page, 900);
  let p1 = await pose();
  const d = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
  check(`infra framing restored on panel close (${tag})`, d(p0, p1) < 0.05, `Δ ${d(p0, p1).toFixed(3)}`);

  // Topology: node near the right edge
  await mode(page, 'topology');
  const t0 = await pose();
  pt = await page.evaluate(() => window.__topoView.screenPointOf('branches'));
  await page.mouse.click(pt.x, pt.y);
  await settle(page, 900);
  hidden = await overlapPanel(page, ['branches'], 'topo');
  check(`topology asset panel does not obscure selection (${tag})`, hidden.length === 0, `hidden ${hidden.join(',') || 'none'}`);
  await shot(page, `${tag}-asset-panel-topology`);
  await page.click('.details-panel-close');
  await settle(page, 900);
  const t1 = await pose();
  check(`topology framing restored on panel close (${tag})`, d(t0, t1) < 0.05, `Δ ${d(t0, t1).toFixed(3)}`);

  // A click that selects the next node right after closing must not freeze the restore half-way
  for (const dev of ['branches', 'BS-09', 'DB-01']) {
    await page.click('.details-panel-close').catch(() => {});
    pt = await page.evaluate((id) => window.__topoView.screenPointOf(id), dev);
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(120);
  }
  await page.click('.details-panel-close');
  await settle(page, 900);
  const t2 = await pose();
  check(`topology framing does not drift across quick re-selections (${tag})`, d(t0, t2) < 0.05, `Δ ${d(t0, t2).toFixed(3)}`);

  // Incident focus in both modes: affected assets visible, path kept, zoom bounded, no duplicate headings
  for (const [scenario, alertId] of [['dbOutage', 'scn-db'], ['cyberThreat', 'scn-cyber']]) {
    await setScenario(page, scenario);
    await page.click(`.alert-item[data-alert-id="${alertId}"]`);
    await settle(page, 1300);
    for (const m of ['topology', 'infrastructure']) {
      if (m === 'infrastructure') await mode(page, 'infrastructure');
      const r = await page.evaluate(({ m }) => {
        const s = window.__omc.engine.getState();
        const a = s.alerts.find((x) => x.id === s.focusAlertId);
        const v = m === 'infrastructure' ? window.__infraView : window.__topoView;
        const ids = m === 'infrastructure' ? [...new Set(a.assetIds.map((id) => v._areaOf(id)))] : a.assetIds;
        const panel = document.querySelector('#details-panel');
        const pr = panel.getBoundingClientRect();
        const vr = document.querySelector('#viz-container').getBoundingClientRect();
        const pts = ids.map((id) => [id, v.screenPointOf(id)]).filter(([, p]) => p);
        const covered = pts.filter(([, p]) => p.x > pr.left - 4 && p.y > pr.top && p.y < pr.bottom).map(([id]) => id);
        const outside = pts.filter(([, p]) => p.x < vr.left || p.x > vr.right || p.y < vr.top || p.y > vr.bottom).map(([id]) => id);
        const overlay = v._pathOverlay.group.children.length;
        const zoomOk = m === 'infrastructure' ? v.camera.zoom <= 1.26 : v.camera.position.distanceTo(v.controls.target) >= v._default.dist * 0.6;
        const headings = [...panel.querySelectorAll('.details-section-title')].map((e) => e.textContent.trim());
        const dupHeadings = headings.length !== new Set(headings).size;
        const redundant = !!panel.querySelector('.details-subtitle, .incident-chips');
        // Sticky header remains visible after scrolling the panel
        panel.scrollTop = panel.scrollHeight;
        const head = panel.querySelector('.details-panel-header').getBoundingClientRect();
        const stickyOk = Math.abs(head.top - panel.getBoundingClientRect().top) < 2;
        panel.scrollTop = 0;
        return { covered, outside, overlay, expectOverlay: a.pathConnIds.length > 0, zoomOk, dupHeadings, redundant, stickyOk, scrolls: panel.scrollHeight > panel.clientHeight };
      }, { m });
      const ok = !r.covered.length && !r.outside.length && (r.overlay > 0) === r.expectOverlay && r.zoomOk && !r.dupHeadings && !r.redundant && r.stickyOk;
      check(`incident focus ${alertId} in ${m} (${tag})`, ok, JSON.stringify(r));
      await shot(page, `${tag}-incident-${alertId}-${m}`);
    }
    await page.click('.focus-chip-exit');
    await settle(page, 900);
    await mode(page, 'topology');
  }
  await mode(page, 'infrastructure');
  await setScenario(page, 'normal');
}

/* —— Affected-device and group information consistency in the panels —— */
async function panelIntegrity(page, tag) {
  await setScenario(page, 'networkDisconnect');
  await page.click('.alert-item[data-alert-id="scn-net"]');
  await settle(page, 1200);
  const r = await page.evaluate(() => {
    const s = window.__omc.engine.getState();
    const chips = [...document.querySelectorAll('#details-panel .entity-chip')].map((c) => {
      const id = c.dataset.entity;
      const ent = s.assets.find((a) => a.id === id) || s.devices.find((d) => d.id === id);
      return { id, shown: [...c.querySelector('.glyph').classList].find((x) => x !== 'glyph'), data: ent?.status };
    });
    return chips.filter((c) => c.shown !== c.data);
  });
  check(`incident affected-asset status matches data (${tag})`, r.length === 0, JSON.stringify(r));
  await page.click('.focus-chip-exit');
  await settle(page, 700);
  // Group member counts in the asset panel equal the inventory
  const pt = await page.evaluate(() => window.__infraView.screenPointOf('corporate-network'));
  await page.mouse.click(pt.x, pt.y);
  await settle(page, 800);
  const m = await page.evaluate(() => {
    const s = window.__omc.engine.getState();
    const mm = s.metrics['corporate-network'].members;
    return { members: mm, text: document.querySelector('#details-panel').innerText.includes(String(mm.total)) };
  });
  check(`group member counts shown consistently (${tag})`, m.text && m.members.reporting <= m.members.total, JSON.stringify(m.members));
  await page.click('.details-panel-close');
  await setScenario(page, 'cyberThreat');
  const sev = await page.evaluate(() => {
    const s = window.__omc.engine.getState();
    return { severity: s.alerts.find((a) => a.id === 'scn-cyber').severity, firewall: s.assets.find((a) => a.id === 'firewall').status };
  });
  check(`incident severity independent of asset health (${tag})`, sev.severity === 'critical' && sev.firewall === 'healthy', JSON.stringify(sev));
  await setScenario(page, 'normal');
}

/* —— Language purity + RTL —— */
async function language(page, lang, tag) {
  const r = await page.evaluate((lng) => {
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      const el = n.parentElement;
      const txt = n.textContent.trim();
      if (!txt || !el || el.closest('script,style,.lang-btn,.tooltip,[hidden]')) continue;
      if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
      if (lng === 'ar') {
        const words = txt.match(/[A-Za-z][A-Za-z0-9/\-]*/g) || [];
        if (words.some((w) => !/^([A-Z0-9][A-Z0-9/\-]*|ms|Mbps|i)$/.test(w))) out.push(txt);
      } else if (/[\u0600-\u06FF]/.test(txt)) out.push(txt);
    }
    const titles = [...document.querySelectorAll('[title]')].map((e) => e.title).filter((x) => (lng === 'ar' ? /\b(Green|Amber|Red|Available|later)\b/.test(x) : /[\u0600-\u06FF]/.test(x)));
    const dir = document.documentElement.dir;
    const panelsDir = ['.panel-left', '.panel-right', '.viz-overlay'].map((s) => getComputedStyle(document.querySelector(s)).direction);
    return { mixed: [...new Set(out)], titles, dir, panelsDir };
  }, lang);
  const dirOk = lang === 'ar' ? r.dir === 'rtl' && r.panelsDir.every((d) => d === 'rtl') : r.dir === 'ltr' && r.panelsDir.every((d) => d === 'ltr');
  check(`single language + direction (${tag})`, !r.mixed.length && !r.titles.length && dirOk, JSON.stringify({ mixed: r.mixed.slice(0, 4), titles: r.titles.slice(0, 3), dir: r.dir }));
}

/* —— Performance —— */
async function perf(page, label) {
  return page.evaluate(async () => {
    const view = window.__omc.getMode() === 'infrastructure' ? window.__infraView : window.__topoView;
    const r = view.renderer;
    const orig = r.render.bind(r);
    let cpu = 0;
    const cpus = [];
    const times = [];
    r.render = (...a) => {
      const t = performance.now();
      orig(...a);
      cpu += performance.now() - t;
    };
    let last = performance.now();
    const t0 = last;
    await new Promise((res) => {
      const f = (now) => {
        times.push(now - last);
        cpus.push(cpu);
        cpu = 0;
        last = now;
        if (now - t0 < 3000) requestAnimationFrame(f);
        else res();
      };
      requestAnimationFrame(f);
    });
    r.render = orig;
    times.shift();
    cpus.sort((a, b) => a - b);
    const mean = times.reduce((a, b) => a + b, 0) / times.length;
    return { fps: +(1000 / mean).toFixed(1), renderCpuMs: +cpus[Math.floor(cpus.length / 2)].toFixed(2) };
  }).then((x) => ({ label, ...x }));
}

/** Infrastructure labels hold still (no declutter oscillation) and never overlap over ~3 s. */
async function labelStability(page, tag) {
  const r = await page.evaluate(async () => {
    const positions = new Map();
    let overlaps = 0;
    for (let i = 0; i < 20; i++) {
      await new Promise((res) => setTimeout(res, 150));
      const L = [...document.querySelectorAll('.viz-asset-label')].map((e) => [e.textContent.trim(), e.getBoundingClientRect()]).filter(([, r]) => r.width);
      for (const [t, r] of L) (positions.get(t) || positions.set(t, new Set()).get(t)).add(`${Math.round(r.left)},${Math.round(r.top)}`);
      for (let a = 0; a < L.length; a++)
        for (let b = a + 1; b < L.length; b++) {
          const p = L[a][1], q = L[b][1];
          if (p.left < q.right - 2 && q.left < p.right - 2 && p.top < q.bottom - 2 && q.top < p.bottom - 2) overlaps++;
        }
    }
    const moving = [...positions].filter(([, s]) => s.size > 1).map(([t]) => t);
    return { moving, overlaps };
  });
  check(`infrastructure labels stable and non-overlapping (${tag})`, !r.moving.length && !r.overlaps, JSON.stringify(r));
}

/* —— Run —— */
for (const size of SIZES) {
  for (const lang of ['en', 'ar']) {
    const tag = `${size.width}x${size.height}-${lang}`;
    const { ctx, page } = await openPage(size, lang);
    await shot(page, `${tag}-01-infrastructure`);
    await labelStability(page, tag);
    await language(page, lang, `${tag} infrastructure`);
    await mode(page, 'topology');
    await shot(page, `${tag}-02-topology`);
    await language(page, lang, `${tag} topology`);
    await mode(page, 'infrastructure');
    await navigation(page, tag);
    await perScenario(page, tag);
    await setScenario(page, 'appOutage');
    await shot(page, `${tag}-03-kpi-application-outage`);
    await setScenario(page, 'normal');
    await panelFraming(page, tag);
    if (lang === 'en') {
      await topologyIntegrity(page, tag);
      await panelIntegrity(page, tag);
      const p = [await perf(page, 'infrastructure')];
      await mode(page, 'topology');
      p.push(await perf(page, 'topology'));
      await mode(page, 'infrastructure');
      results.performance[tag] = p;
    } else {
      await setScenario(page, 'dbOutage');
      await page.click('.alert-item[data-alert-id="scn-db"]');
      await settle(page, 1200);
      await language(page, lang, `${tag} incident panel`);
      await shot(page, `${tag}-04-incident-panel`);
    }
    await ctx.close();
  }
}
await browser.close();
check('no console errors', results.errors.length === 0, results.errors.slice(0, 5).join(' | '));
fs.writeFileSync('validation/phase03-results.json', JSON.stringify(results, null, 2));
const failed = results.checks.filter((c) => !c.pass);
console.log(`\n${results.checks.length - failed.length}/${results.checks.length} checks passed`);
console.log('alerts fully visible', JSON.stringify(results.alertsVisible));
for (const [k, v] of Object.entries(results.performance)) console.log('perf', k, JSON.stringify(v));
process.exit(failed.length ? 1 : 0);
