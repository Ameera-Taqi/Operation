/**
 * Operations & Security Monitoring Center — Phase 01 application shell.
 */

import { SimulationEngine, SCENARIOS } from './simulation-engine.js';
import { healthPercentage, DEPENDENCIES, STATUS } from './mock-data.js';
import { t, getLang, getLocale, setLang, applyI18n } from './translations.js';
import { InfrastructureView } from './infrastructure-view.js';
import { NetworkTopologyView } from './network-topology.js';

const engine = new SimulationEngine();
let vizMode = 'infrastructure';
let infraView = null;
let topoView = null;

const els = {};

function $(id) {
  return document.getElementById(id);
}

function cacheEls() {
  els.app = $('app');
  els.datetime = $('nav-datetime');
  els.healthCard = $('health-card');
  els.statsCard = $('stats-card');
  els.distCard = $('dist-card');
  els.alertsList = $('alert-list');
  els.actionsList = $('action-list');
  els.trafficCanvas = $('traffic-chart');
  els.attackNumber = $('attack-number');
  els.attackDelta = $('attack-delta');
  els.attackBars = $('attack-bars');
  els.availList = $('avail-list');
  els.kpiGrid = $('kpi-grid');
  els.donutCanvas = $('donut-chart');
  els.donutPct = $('donut-pct');
  els.distLegend = $('dist-legend');
  els.vizHost = $('viz-canvas-host');
  els.detailsPanel = $('details-panel');
  els.tooltip = $('tooltip');
  els.scenarioSelect = $('scenario-select');
  els.modeInfra = $('mode-infra');
  els.modeTopo = $('mode-topo');
}

/* —— i18n —— */
function applyStaticI18n() {
  applyI18n();

  // Scenario options
  if (els.scenarioSelect) {
    const current = els.scenarioSelect.value;
    els.scenarioSelect.innerHTML = SCENARIOS.map(
      (s) => `<option value="${s.id}">${t(s.labelKey)}</option>`
    ).join('');
    els.scenarioSelect.value = current || engine.getScenarioId();
  }
}

/** Text direction follows the language; the shell grid is locked so panels never move. */
function setLanguage(lang) {
  setLang(lang);
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    const active = btn.dataset.lang === getLang();
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  applyStaticI18n();
  updateClock();
  renderAll(engine.getState());
}

/* —— Clock —— */
function updateClock() {
  const now = new Date();
  const locale = getLocale();
  const date = now.toLocaleDateString(locale, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const time = now.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  if (els.datetime) {
    els.datetime.innerHTML = `<span class="time">${time}</span><span>${date}</span>`;
  }
}

/* —— Left panel —— */
function renderHealth(state) {
  const status = state.overallHealth;
  const icon = $('health-icon');
  const label = $('health-label');
  if (!icon || !label) return;
  icon.className = `health-icon ${status}`;
  label.className = `health-label ${status}`;
  label.textContent = t(`health.${status}`);
  const svg =
    status === STATUS.HEALTHY
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 13l4 4L19 7"/></svg>'
      : status === STATUS.WARNING
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4l9 16H3L12 4z"/><path d="M12 10v4M12 17h.01"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/></svg>';
  icon.innerHTML = svg;
}

function renderStats(state) {
  $('stat-total').textContent = state.systemCounts.totalSystems;
  $('stat-network').textContent = state.systemCounts.networkDevices;
  $('stat-security').textContent = state.systemCounts.securityDevices;
}

function renderDistribution(state) {
  const dist = state.distribution;
  const pct = healthPercentage(dist);
  els.donutPct.textContent = `${pct}%`;

  const entries = [
    { key: 'healthy', count: dist.healthy },
    { key: 'warning', count: dist.warning },
    { key: 'critical', count: dist.critical },
    { key: 'unavailable', count: dist.unavailable },
  ];

  els.distLegend.innerHTML = entries
    .map(
      (e) => `
    <div class="dist-item">
      <span class="dist-dot ${e.key}"></span>
      <span class="dist-label">${t(`health.${e.key}`)}</span>
      <span class="dist-count">${e.count}</span>
    </div>`
    )
    .join('');

  drawDonut(els.donutCanvas, dist);
}

function drawDonut(canvas, dist) {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const size = 100;
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const total = dist.healthy + dist.warning + dist.critical + dist.unavailable || 1;
  const colors = {
    healthy: '#35db65',
    warning: '#ffad32',
    critical: '#ff414d',
    unavailable: '#6d8096',
  };
  const cx = 50;
  const cy = 50;
  const r = 40;
  const rw = 10;
  let angle = -Math.PI / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = rw;
  ctx.stroke();

  for (const key of ['healthy', 'warning', 'critical', 'unavailable']) {
    const slice = (dist[key] / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, angle, angle + slice);
    ctx.strokeStyle = colors[key];
    ctx.lineWidth = rw;
    ctx.lineCap = 'butt';
    ctx.stroke();
    angle += slice;
  }
}

/* —— Right panel —— */
function renderAlerts(state) {
  els.alertsList.innerHTML = state.alerts
    .map((a) => {
      const sev = a.severity === STATUS.HEALTHY ? 'healthy' : a.severity;
      return `
      <div class="alert-item" data-alert-id="${a.id}" data-assets="${(a.assetIds || []).join(',')}">
        <div class="alert-stripe ${sev}"></div>
        <div class="alert-body">
          <div class="alert-title-row">
            <div class="alert-title">${t(a.titleKey)}</div>
            <div class="alert-time">${t('time.minutesAgo', a.minutesAgo)}</div>
          </div>
          <div class="alert-desc">${t(a.descKey)}</div>
          <div class="alert-tags">
            <span class="tag severity ${sev}">${t(`health.${sev}`)}</span>
            <span class="tag ${a.confirmed ? 'confirmed' : 'suspected'}">
              ${a.confirmed ? t('alerts.confirmed') : t('alerts.suspected')}
            </span>
            <span class="tag">${t(`category.${a.category}`)}</span>
          </div>
        </div>
      </div>`;
    })
    .join('');

  els.alertsList.querySelectorAll('.alert-item').forEach((item) => {
    item.addEventListener('click', () => {
      const assets = (item.dataset.assets || '').split(',').filter(Boolean);
      if (assets[0]) {
        engine.selectAsset(assets[0]);
        openDetails(assets[0]);
      }
    });
  });
}

function renderActions(state) {
  els.actionsList.innerHTML = state.actions
    .slice(0, 6)
    .map(
      (a) => `
    <div class="action-item">
      <div class="action-check">
        <svg viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="currentColor" stroke-width="1.5"/></svg>
      </div>
      <div class="action-text">${t(a.textKey)}</div>
      <div class="action-time">${a.time}</div>
    </div>`
    )
    .join('');
}

/* —— Bottom analytics —— */
function renderTraffic(state) {
  const canvas = els.trafficCanvas;
  if (!canvas) return;
  const wrap = canvas.parentElement;
  const w = wrap.clientWidth;
  const h = Math.max(80, wrap.clientHeight - 4);
  const dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const { inbound, outbound } = state.traffic;
  const pad = { t: 8, r: 10, b: 22, l: 10 };
  const cw = Math.max(10, w - pad.l - pad.r);
  const ch = Math.max(10, h - pad.t - pad.b);

  function drawArea(series, stroke, fill) {
    ctx.beginPath();
    series.forEach((v, i) => {
      const x = pad.l + (i / (series.length - 1)) * cw;
      const y = pad.t + ch - v * ch;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineTo(pad.l + cw, pad.t + ch);
    ctx.lineTo(pad.l, pad.t + ch);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.beginPath();
    series.forEach((v, i) => {
      const x = pad.l + (i / (series.length - 1)) * cw;
      const y = pad.t + ch - v * ch;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Relative-volume gridlines (no absolute unit in the simulated feed)
  ctx.strokeStyle = 'rgba(163, 184, 204, 0.1)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  for (const f of [0.25, 0.5, 0.75, 1]) {
    const y = Math.round(pad.t + ch - f * ch) + 0.5;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + cw, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  drawArea(inbound, '#8b6cff', 'rgba(139, 108, 255, 0.28)');
  drawArea(outbound, '#27c5ff', 'rgba(39, 197, 255, 0.22)');

  // Baseline + 15-minute time ticks, kept inside the canvas bounds
  const baseY = Math.round(pad.t + ch) + 0.5;
  ctx.strokeStyle = 'rgba(163, 184, 204, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad.l, baseY);
  ctx.lineTo(pad.l + cw, baseY);
  ctx.stroke();

  const ticks = ['22:00', '22:15', '22:30', '22:45'];
  ctx.fillStyle = '#b7c9db';
  ctx.font = '500 12px Inter, Cairo, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ticks.forEach((label, i) => {
    const x = pad.l + (i / (ticks.length - 1)) * cw;
    ctx.beginPath();
    ctx.moveTo(Math.round(x) + 0.5, baseY);
    ctx.lineTo(Math.round(x) + 0.5, baseY + 4);
    ctx.stroke();
    ctx.textAlign = i === 0 ? 'left' : i === ticks.length - 1 ? 'right' : 'center';
    ctx.fillText(label, x, h - 3);
  });
  ctx.textAlign = 'left';
}

function renderAttacks(state) {
  els.attackNumber.textContent = state.attackStats.total24h.toLocaleString(getLocale());
  const delta = state.attackStats.deltaPct;
  const arrow = delta < 0 ? '▼' : '▲';
  const abs = Math.abs(delta);
  // LTR embedding avoids RTL reordering of the percent/sign cluster
  els.attackDelta.textContent = `${arrow} ${delta < 0 ? '-' : '+'}${abs}%`;
  els.attackDelta.setAttribute('dir', 'ltr');
  els.attackDelta.className = `attack-delta ${delta < 0 ? 'down' : 'up'}`;

  els.attackBars.innerHTML = state.attackBars
    .map((v) => `<div class="attack-bar" style="height:${Math.round(v * 100)}%"></div>`)
    .join('');
}

function renderAvailability(state) {
  els.availList.innerHTML = state.services
    .map((s) => {
      let cls = '';
      if (s.availability < 90) cls = 'critical';
      else if (s.availability < 98) cls = 'warning';
      return `
      <div class="avail-row">
        <div class="avail-meta">
          <span class="avail-name">${t(s.nameKey)}</span>
          <span class="avail-pct">${s.availability}%</span>
        </div>
        <div class="avail-track">
          <div class="avail-fill ${cls}" style="width:${Math.min(100, s.availability)}%"></div>
        </div>
      </div>`;
    })
    .join('');
}

function renderKpis(state) {
  const kpis = [
    {
      id: 'kpi-avail',
      value: state.kpis.availability,
      max: 100,
      label: t('kpi.availability'),
      format: (v) => `${v}%`,
      color: '#35db65',
    },
    {
      id: 'kpi-resp',
      value: Math.min(100, (300 - Math.min(state.kpis.responseMs, 300)) / 3),
      display: state.kpis.responseMs,
      max: 100,
      label: t('kpi.response'),
      format: () => `${state.kpis.responseMs} ${t('unit.ms')}`,
      color: '#087fd8',
    },
    {
      id: 'kpi-util',
      value: state.kpis.utilization,
      max: 100,
      label: t('kpi.utilization'),
      format: (v) => `${v}%`,
      color: '#27c5ff',
    },
  ];

  els.kpiGrid.innerHTML = kpis
    .map(
      (k, i) => `
    <div class="kpi-item">
      <div class="kpi-gauge">
        <canvas id="kpi-canvas-${i}"></canvas>
        <div class="kpi-gauge-value">${k.format(k.value)}</div>
      </div>
      <div class="kpi-label">${k.label}</div>
    </div>`
    )
    .join('');

  kpis.forEach((k, i) => {
    const canvas = $(`kpi-canvas-${i}`);
    drawGauge(canvas, k.value / k.max, k.color);
  });
}

function drawGauge(canvas, ratio, color) {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const size = 64;
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cx = 32;
  const cy = 32;
  const r = 24;
  const start = Math.PI * 0.75;
  const end = Math.PI * 2.25;
  ctx.beginPath();
  ctx.arc(cx, cy, r, start, end);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, start, start + (end - start) * Math.max(0, Math.min(1, ratio)));
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.stroke();
}

/* —— Details panel —— */
function openDetails(assetId) {
  const state = engine.getState();
  const asset = state.assets.find((a) => a.id === assetId);
  if (!asset) {
    // Topology synthetic node
    els.detailsPanel.classList.add('open');
    els.detailsPanel.innerHTML = `
      <div class="details-panel-header">
        <div>
          <div class="details-title">${assetId}</div>
          <div class="details-subtitle">${t('type.node')}</div>
        </div>
        <button class="details-panel-close" type="button" aria-label="${t('details.close')}">×</button>
      </div>
      <div class="details-row"><span class="label">${t('details.id')}</span><span class="value">${assetId}</span></div>
      <div class="details-row"><span class="label">${t('details.type')}</span><span class="value">${t('type.node')}</span></div>
      <p class="details-note">${t('details.readonly')}</p>`;
    els.detailsPanel.querySelector('.details-panel-close').onclick = closeDetails;
    return;
  }

  const deps = DEPENDENCIES[assetId] || [];
  const incident = state.activeIncident;
  const isConfirmed = incident?.confirmedAssetId === assetId;
  const isSuspected = incident?.suspectedCause === assetId;
  const isDependent = incident?.dependentIds?.includes(assetId);

  let incidentHtml = '';
  if (incident && (isConfirmed || isSuspected || isDependent)) {
    incidentHtml = `
      <div class="details-section-title">${t('details.incident')}</div>
      <div class="details-row">
        <span class="label">${t(incident.titleKey)}</span>
        <span class="value">
          <span class="status-badge ${incident.confirmed ? 'critical' : 'warning'}">
            ${incident.confirmed ? t('details.confirmed') : t('details.suspected')}
          </span>
        </span>
      </div>
      ${
        isSuspected && !isConfirmed
          ? `<div class="details-row"><span class="label">${t('details.rootCause')}</span><span class="value">${t('details.suspected')}</span></div>`
          : ''
      }
      ${
        isConfirmed
          ? `<div class="details-row"><span class="label">${t('details.rootCause')}</span><span class="value">${t('details.confirmed')}</span></div>`
          : ''
      }
    `;
  }

  const depLabels = deps
    .map((id) => {
      const a = state.assets.find((x) => x.id === id);
      return a ? t(a.labelKey) : id;
    })
    .join(t('list.separator')) || t('details.none');

  els.detailsPanel.classList.add('open');
  els.detailsPanel.innerHTML = `
    <div class="details-panel-header">
      <div>
        <div class="details-title">${t(asset.labelKey)}</div>
        <div class="details-subtitle">${t(`type.${asset.type}`)}</div>
      </div>
      <button class="details-panel-close" type="button" aria-label="${t('details.close')}">×</button>
    </div>
    <div class="details-row"><span class="label">${t('details.status')}</span>
      <span class="value"><span class="status-badge ${asset.status}">${t(`health.${asset.status}`)}</span></span>
    </div>
    <div class="details-row"><span class="label">${t('details.type')}</span><span class="value">${t(`type.${asset.type}`)}</span></div>
    <div class="details-row"><span class="label">${t('details.id')}</span><span class="value">${asset.id}</span></div>
    <div class="details-section-title">${t('details.dependents')}</div>
    <div class="details-deps">${depLabels}</div>
    ${incidentHtml}
    <p class="details-note">${t('details.readonly')}</p>
    ${
      asset.adminTool
        ? `<a class="admin-link" href="${asset.adminTool}" target="_blank" rel="noopener">${t('details.adminLink')}</a>`
        : ''
    }
  `;
  els.detailsPanel.querySelector('.details-panel-close').onclick = closeDetails;
}

function closeDetails() {
  els.detailsPanel.classList.remove('open');
}

/* —— Tooltip —— */
function showTooltip(asset, x, y) {
  if (!asset) {
    els.tooltip.classList.remove('visible');
    return;
  }
  const name = asset.labelKey ? t(asset.labelKey) : asset.label || asset.id;
  const status = asset.status ? t(`health.${asset.status}`) : '';
  els.tooltip.innerHTML = `
    <div class="tooltip-title">${name}</div>
    <div class="tooltip-meta">${status}${asset.type ? ' · ' + t(`type.${asset.type}`) : ''}</div>`;
  els.tooltip.classList.add('visible');
  const pad = 12;
  let left = x + pad;
  let top = y + pad;
  const tw = els.tooltip.offsetWidth || 160;
  const th = els.tooltip.offsetHeight || 48;
  if (left + tw > window.innerWidth) left = x - tw - pad;
  if (top + th > window.innerHeight) top = y - th - pad;
  els.tooltip.style.left = `${left}px`;
  els.tooltip.style.top = `${top}px`;
}

/* —— Visualization mode —— */
function setVizMode(mode) {
  vizMode = mode;
  showTooltip(null);
  els.modeInfra.classList.toggle('active', mode === 'infrastructure');
  els.modeTopo.classList.toggle('active', mode === 'topology');

  const state = engine.getState();
  if (mode === 'infrastructure') {
    topoView.deactivate();
    infraView.activate();
    infraView.update(state);
    if (state.selectedAssetId) infraView.setSelected(state.selectedAssetId);
  } else {
    infraView.deactivate();
    topoView.activate();
    topoView.update(state);
    if (state.selectedAssetId) topoView.setSelected(state.selectedAssetId);
  }
}

async function initViz() {
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      /* ignore font load failures — labels fall back to system fonts */
    }
  }
  infraView = new InfrastructureView(els.vizHost, {
    onSelect: (id) => {
      engine.selectAsset(id);
      openDetails(id);
    },
    onHover: (asset, x, y) => showTooltip(asset, x, y),
  });
  topoView = new NetworkTopologyView(els.vizHost, {
    onSelect: (id) => {
      engine.selectAsset(id);
      openDetails(id);
    },
    onHover: (node, x, y) => showTooltip(node, x, y),
  });
  topoView.deactivate();
  infraView.activate();
  infraView.update(engine.getState());
}

/* —— Render all —— */
function renderAll(state) {
  renderHealth(state);
  renderStats(state);
  renderDistribution(state);
  renderAlerts(state);
  renderActions(state);
  renderTraffic(state);
  renderAttacks(state);
  renderAvailability(state);
  renderKpis(state);

  if (vizMode === 'infrastructure' && infraView) {
    infraView.update(state);
  } else if (vizMode === 'topology' && topoView) {
    topoView.update(state);
  }

  if (state.selectedAssetId && els.detailsPanel.classList.contains('open')) {
    openDetails(state.selectedAssetId);
  }
}

/* —— Events —— */
function bindEvents() {
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => setLanguage(btn.dataset.lang));
  });

  els.modeInfra.addEventListener('click', () => setVizMode('infrastructure'));
  els.modeTopo.addEventListener('click', () => setVizMode('topology'));

  els.scenarioSelect.addEventListener('change', () => {
    engine.applyScenario(els.scenarioSelect.value);
  });

  document.querySelectorAll('.nav-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.nav-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
    });
  });

  window.addEventListener('resize', () => {
    renderTraffic(engine.getState());
    if (infraView) infraView.resize();
    if (topoView) topoView.resize();
  });
}

/* —— Boot —— */
async function boot() {
  cacheEls();
  setLanguage(getLang());
  updateClock();
  setInterval(updateClock, 1000);

  await initViz();
  bindEvents();

  engine.subscribe((state) => renderAll(state));
  engine.applyScenario('normal');
}

boot();
