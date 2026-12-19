/**
 * Operations & Security Monitoring Center — application shell.
 * Every panel and both visualization modes read the same derived monitoring state.
 */

import { createMonitoringProvider, SCENARIOS } from './data-provider.js';
import { STATUS } from './mock-data.js';
import { getEntity, connectedIds, alertsFor, resolveFocus, getAreaOf, dependentsOf } from './monitoring-state.js';
import { t, getLang, getLocale, setLang, applyI18n } from './translations.js';
import { InfrastructureView } from './infrastructure-view.js';
import { NetworkTopologyView } from './network-topology.js';
import { KPI_THRESHOLDS, KPI_STATUS_COLOR, kpiStatus } from './kpi-thresholds.js';
import { icon, iconNameFor, STATUS_ICON } from './icons.js';

const engine = createMonitoringProvider();
let vizMode = 'infrastructure';
let infraView = null;
let topoView = null;
/** Which panel the details area shows: 'incident' | 'asset' | null */
let panelMode = null;
/** State object + language each view was last built for (skip redundant rebuilds). */
const builtFor = { infrastructure: null, topology: null };

const els = {};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function cacheEls() {
  els.datetime = $('nav-datetime');
  els.alertsList = $('alert-list');
  els.actionsList = $('action-list');
  els.trafficCanvas = $('traffic-chart');
  els.attackNumber = $('attack-number');
  els.attackDelta = $('attack-delta');
  els.attackPeriod = $('attack-period');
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
  els.focusChip = $('focus-chip');
  els.resetView = $('viz-reset');
  els.simBadge = $('sim-badge');
  els.assetRail = $('asset-rail');
}

/* —— Formatting —— */

const num = (v, opts) => Number(v).toLocaleString(getLocale(), opts);
const fmtPct = (v) => `${num(v, { maximumFractionDigits: 2 })}%`;

function evidenceValue(v) {
  if (typeof v !== 'string' || !v.startsWith('@')) return esc(v);
  if (v.startsWith('@min:')) return esc(t('unit.minutes', v.slice(5)));
  if (v.startsWith('@sec:')) return esc(t('unit.seconds', v.slice(5)));
  return esc(t(v.slice(1)));
}

function entityName(state, id) {
  const e = getEntity(state, id);
  if (!e) return id;
  return e.kind === 'asset' ? t(e.item.labelKey) : e.item.label;
}

function entityType(e) {
  return e.kind === 'asset' ? t(`type.${e.item.type}`) : t(`device.${e.item.kind}`);
}

function statusBadge(status) {
  return `<span class="status-badge ${status}"><span class="glyph ${status}" aria-hidden="true"></span>${t(`health.${status}`)}</span>`;
}

function severityChip(sev) {
  const cls = sev === STATUS.HEALTHY ? 'info' : sev;
  return `<span class="tag severity ${cls}"><span class="glyph ${sev}" aria-hidden="true"></span>${t(`severity.${sev}`)}</span>`;
}

/* —— i18n —— */
function applyStaticI18n() {
  applyI18n();
  const current = els.scenarioSelect.value || engine.getScenarioId();
  els.scenarioSelect.innerHTML = SCENARIOS.map((s) => `<option value="${s.id}">${t(s.labelKey)}</option>`).join('');
  els.scenarioSelect.value = current;
}

function setLanguage(lang) {
  setLang(lang);
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    const active = btn.dataset.lang === getLang();
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  applyStaticI18n();
  syncNav();
  updateClock();
  builtFor.infrastructure = builtFor.topology = null;
  renderAll(engine.getState(), 'language');
}

/* —— Clock —— */
function updateClock() {
  const now = new Date();
  const locale = getLocale();
  const date = now.toLocaleDateString(locale, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
  const time = now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  els.datetime.innerHTML = `<span class="time">${time}</span><span>${date}</span>`;
}

/* —— Left panel —— */
function renderHealth(state) {
  const status = state.overallHealth;
  const iconEl = $('health-icon');
  const label = $('health-label');
  iconEl.className = `health-icon ${status}`;
  label.className = `health-label ${status}`;
  label.textContent = t(`health.${status}`);
  iconEl.innerHTML = icon(STATUS_ICON[status] || STATUS_ICON.unavailable, { solid: true });
}

function renderStats(state) {
  $('stat-total').textContent = num(state.systemCounts.totalSystems);
  $('stat-network').textContent = num(state.systemCounts.networkDevices);
  $('stat-security').textContent = num(state.systemCounts.securityDevices);
}

function renderDistribution(state) {
  const dist = state.distribution;
  els.donutPct.textContent = `${state.healthPct}%`;
  const rows = ['healthy', 'warning', 'critical', 'unavailable']
    .map(
      (k) => `
    <div class="dist-item">
      <span class="dist-dot ${k}"></span>
      <span class="dist-label">${t(`health.${k}`)}</span>
      <span class="dist-count">${num(dist[k])}</span>
      <span class="dist-pct">${state.distributionPct[k]}%</span>
    </div>`
    )
    .join('');
  els.distLegend.innerHTML = `${rows}
    <div class="dist-item dist-total">
      <span class="dist-dot total" aria-hidden="true"></span>
      <span class="dist-label">${t('dist.total')}</span>
      <span class="dist-count">${num(state.systemCounts.totalSystems)}</span>
      <span class="dist-pct">100%</span>
    </div>`;
  drawDonut(els.donutCanvas, dist);
}

function drawDonut(canvas, dist) {
  const dpr = window.devicePixelRatio || 1;
  const size = 100;
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const total = dist.healthy + dist.warning + dist.critical + dist.unavailable || 1;
  const colors = { healthy: '#35db65', warning: '#ffad32', critical: '#ff414d', unavailable: '#6d8096' };
  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(50, 50, 40, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 10;
  ctx.stroke();
  let angle = -Math.PI / 2;
  for (const key of ['healthy', 'warning', 'critical', 'unavailable']) {
    const slice = (dist[key] / total) * Math.PI * 2;
    if (!slice) continue;
    ctx.beginPath();
    ctx.arc(50, 50, 40, angle, angle + slice);
    ctx.strokeStyle = colors[key];
    ctx.lineWidth = 10;
    ctx.stroke();
    angle += slice;
  }
}

/* —— Right panel —— */
function renderAlerts(state) {
  els.alertsList.innerHTML = state.alerts
    .map((a) => {
      const sev = a.severity === STATUS.HEALTHY ? 'info' : a.severity;
      return `
      <button type="button" class="alert-item" data-alert-id="${a.id}" aria-pressed="false"
        aria-label="${esc(`${t(a.titleKey)} — ${t(`severity.${a.severity}`)}, ${t(`alertStatus.${a.status}`)}. ${t('incident.show')}`)}">
        <span class="alert-stripe ${sev}"></span>
        <span class="alert-body">
          <span class="alert-title-row">
            <span class="alert-title">${t(a.titleKey)}</span>
            <span class="alert-time">${t('time.minutesAgo', a.minutesAgo)}</span>
          </span>
          <span class="alert-desc">${t(a.descKey)}</span>
          <span class="alert-tags">
            ${severityChip(a.severity)}
            <span class="tag status-${a.status}">${t(`alertStatus.${a.status}`)}</span>
            <span class="tag ${a.confirmed ? 'confirmed' : 'suspected'}">${t(`confidence.${a.confidence}`)}</span>
          </span>
        </span>
      </button>`;
    })
    .join('');
  els.alertsList.querySelectorAll('.alert-item').forEach((item) => {
    item.addEventListener('click', () => {
      const id = item.dataset.alertId;
      if (engine.getState().focusAlertId === id) exitFocus();
      else {
        panelMode = 'incident';
        engine.focusAlert(id);
      }
    });
  });
  syncAlertSelection(state);
}

function syncAlertSelection(state) {
  els.alertsList.querySelectorAll('.alert-item').forEach((item) => {
    const on = item.dataset.alertId === state.focusAlertId;
    item.classList.toggle('is-focused', on);
    item.setAttribute('aria-pressed', String(on));
  });
}

function renderActions(state) {
  els.actionsList.innerHTML = state.actions
    .slice(0, 6)
    .map(
      (a) => `
    <div class="action-item">
      <div class="action-check">${icon('check', { solid: true })}</div>
      <div class="action-text">${t(a.textKey)}</div>
      <div class="action-time">${a.time}</div>
    </div>`
    )
    .join('');
}

/* —— Bottom analytics —— */
function niceMax(v) {
  const step = v > 1000 ? 500 : 250;
  return Math.max(step, Math.ceil(v / step) * step);
}

function renderTraffic(state) {
  const canvas = els.trafficCanvas;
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
  const max = niceMax(Math.max(...inbound, ...outbound));
  const ticks = [0, max / 2, max];
  ctx.font = '500 12px Inter, Cairo, sans-serif';
  const axisW = Math.ceil(Math.max(...ticks.map((v) => ctx.measureText(num(v)).width))) + 8;
  const pad = { t: 18, r: 8, b: 22, l: axisW };
  const cw = Math.max(10, w - pad.l - pad.r);
  const ch = Math.max(10, h - pad.t - pad.b);
  const yOf = (v) => pad.t + ch - (v / max) * ch;

  // Vertical axis: unit title, labelled gridlines
  ctx.fillStyle = '#8fa6bd';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(t('traffic.axis'), 0, 11);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  for (const v of ticks) {
    const y = Math.round(yOf(v)) + 0.5;
    ctx.fillStyle = '#b7c9db';
    ctx.fillText(num(v), pad.l - 6, y);
    ctx.strokeStyle = v === 0 ? 'rgba(163, 184, 204, 0.3)' : 'rgba(163, 184, 204, 0.12)';
    ctx.setLineDash(v === 0 ? [] : [3, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + cw, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  function drawArea(series, stroke, fill) {
    const pts = series.map((v, i) => [pad.l + (i / (series.length - 1)) * cw, yOf(v)]);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineTo(pad.l + cw, pad.t + ch);
    ctx.lineTo(pad.l, pad.t + ch);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  drawArea(inbound, '#8b6cff', 'rgba(139, 108, 255, 0.26)');
  drawArea(outbound, '#27c5ff', 'rgba(39, 197, 255, 0.2)');

  const times = ['22:00', '22:15', '22:30', '22:45'];
  ctx.fillStyle = '#b7c9db';
  ctx.textBaseline = 'alphabetic';
  times.forEach((label, i) => {
    const x = pad.l + (i / (times.length - 1)) * cw;
    ctx.textAlign = i === 0 ? 'left' : i === times.length - 1 ? 'right' : 'center';
    ctx.fillText(label, x, h - 3);
  });
  canvas.setAttribute(
    'aria-label',
    `${t('traffic.title')} (${t('unit.mbps')}): ${t('traffic.inbound')} ${num(inbound.at(-1))}, ${t('traffic.outbound')} ${num(outbound.at(-1))}`
  );
}

function renderAttacks(state) {
  const { total24h, previous24h, deltaPct } = state.attackStats;
  els.attackNumber.textContent = num(total24h);
  els.attackDelta.textContent = `${deltaPct < 0 ? '▼' : '▲'} ${deltaPct < 0 ? '-' : '+'}${Math.abs(deltaPct)}%`;
  els.attackDelta.setAttribute('dir', 'ltr');
  els.attackDelta.className = `attack-delta ${deltaPct < 0 ? 'down' : 'up'}`;
  els.attackPeriod.innerHTML = `${t('attacks.subtitle')}<br>${t('attacks.compare')} (${num(previous24h)})`;
  els.attackBars.innerHTML = state.attackBars
    .map((v) => `<div class="attack-bar" style="height:${Math.round(v * 100)}%"></div>`)
    .join('');
}

function renderAvailability(state) {
  els.availList.innerHTML = state.services
    .map((s) => {
      const st = kpiStatus('availability', s.availability);
      const cls = st === STATUS.HEALTHY ? '' : st;
      return `
      <div class="avail-row" data-status="${st}">
        <div class="avail-meta">
          <span class="avail-name">${t(s.nameKey)}</span>
          <span class="avail-pct">${fmtPct(s.availability)}</span>
        </div>
        <div class="avail-track"><div class="avail-fill ${cls}" style="width:${Math.min(100, s.availability)}%"></div></div>
      </div>`;
    })
    .join('');
}

function renderKpis(state) {
  const { availability, responseMs, utilization } = state.kpis;
  const rt = KPI_THRESHOLDS.responseMs;
  const kpis = [
    { kind: 'availability', value: availability, ratio: availability / 100, label: t('kpi.availability'), text: fmtPct(availability) },
    { kind: 'responseMs', value: responseMs, ratio: Math.min(responseMs, rt.warn * 1.5) / (rt.warn * 1.5), label: t('kpi.response'), text: `${num(responseMs)} ${t('unit.ms')}` },
    { kind: 'utilization', value: utilization, ratio: (utilization ?? 0) / 100, label: t('kpi.utilization'), text: utilization == null ? '—' : `${utilization}%` },
  ];
  els.kpiGrid.innerHTML = kpis
    .map((k, i) => {
      const st = kpiStatus(k.kind, k.value);
      const th = KPI_THRESHOLDS[k.kind];
      const tip = `${k.label}: ${k.text} — ${t(`kpi.state.${st}`)}. ${t(`kpi.tip.${k.kind}`, th.good, th.warn)}`;
      return `
    <div class="kpi-item" data-kpi="${k.kind}" data-status="${st}" title="${esc(tip)}">
      <div class="kpi-gauge"><canvas id="kpi-canvas-${i}" aria-hidden="true"></canvas><div class="kpi-gauge-value ${st}${k.text.length > 7 ? ' long' : ''}" dir="ltr">${k.text}</div></div>
      <div class="kpi-label">${k.label}</div>
      <div class="kpi-state ${st}"><span class="glyph ${st}" aria-hidden="true"></span>${t(`kpi.state.${st}`)}</div>
    </div>`;
    })
    .join('');
  kpis.forEach((k, i) => drawGauge($(`kpi-canvas-${i}`), k.ratio, KPI_STATUS_COLOR[kpiStatus(k.kind, k.value)]));
}

function drawGauge(canvas, ratio, color) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = 64 * dpr;
  canvas.height = 64 * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const start = Math.PI * 0.75;
  const end = Math.PI * 2.25;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(32, 32, 24, start, end);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(32, 32, 24, start, start + (end - start) * Math.max(0, Math.min(1, ratio)));
  ctx.strokeStyle = color;
  ctx.stroke();
}

/* —— Details panel: asset / device —— */

function metricValue(key, v, freshness) {
  if (v === undefined) return `<span class="data-flag missing">${t('data.missing')}</span>`;
  if (v === null) return `<span class="data-flag unavailable">${t('data.unavailable')}</span>`;
  let text;
  if (key === 'availability' || key === 'cpu' || key === 'mem') text = fmtPct(v);
  else if (key === 'responseMs') text = `${num(v)} ${t('unit.ms')}`;
  else text = `${num(v)} ${t('unit.mbps')}`;
  return `<span dir="ltr" class="${freshness === 'stale' ? 'is-stale' : ''}">${text}</span>`;
}

function chipList(state, ids, limit = 8) {
  if (!ids.length) return `<span class="details-empty">${t('details.none')}</span>`;
  const shown = ids.slice(0, limit).map((id) => {
    const e = getEntity(state, id);
    const st = e?.item.status || STATUS.HEALTHY;
    return `<button type="button" class="entity-chip" data-entity="${esc(id)}"><span class="glyph ${st}" aria-hidden="true"></span>${esc(entityName(state, id))}</button>`;
  });
  if (ids.length > limit) shown.push(`<span class="details-empty">${t('details.more', ids.length - limit)}</span>`);
  return `<div class="entity-chips">${shown.join('')}</div>`;
}

function panelHeader(title, subtitle, iconName, status) {
  return `
    <div class="details-panel-header">
      <span class="details-icon ${status || ''}">${icon(iconName, { solid: true })}</span>
      <div class="details-heading">
        <div class="details-title">${title}</div>
        ${subtitle && subtitle !== title ? `<div class="details-subtitle">${subtitle}</div>` : ''}
      </div>
      <button class="details-panel-close" type="button" aria-label="${t('details.close')}">${icon('cross-small')}</button>
    </div>`;
}

function sectionTitle(text, iconName) {
  return `<div class="details-section-title">${icon(iconName)}<span>${text}</span></div>`;
}

function openAssetDetails(id) {
  const state = engine.getState();
  const e = getEntity(state, id);
  if (!e) return;
  panelMode = 'asset';
  const item = e.item;
  const m = state.metrics[id];
  const area = e.kind === 'device' ? item.parent : null;
  const related = alertsFor(state, id);
  const connected = connectedIds(state, id).filter((x) => getEntity(state, x));
  const tool = e.kind === 'asset' ? item.adminTool : state.assets.find((a) => a.id === area)?.adminTool;
  const category = e.kind === 'asset' ? t(`type.${item.type}`) : t(`category.${item.category}`);

  const rows = [
    [t('details.id'), `<span class="mono">${esc(e.kind === 'asset' ? item.id.toUpperCase() : item.label)}</span>`],
    ...(category !== entityType(e) ? [[t('details.category'), category]] : []),
    ...(area ? [[t('details.area'), esc(entityName(state, area))]] : []),
    [t('details.health'), statusBadge(item.status)],
  ];
  let metricsHtml = '';
  if (m) {
    if (m.members) rows.push([t('details.members'), t('details.membersOf', m.members.reporting, m.members.total)]);
    metricsHtml = `
      ${sectionTitle(t('details.metrics'), 'chart-line-up')}
      ${m.keys.map((k) => `<div class="details-row"><span class="label">${t(`metric.${k}`)}</span><span class="value">${metricValue(k, m.values[k], m.freshness)}</span></div>`).join('')}
      <div class="details-row"><span class="label">${t('details.lastCheck')}</span><span class="value">${m.lastCheckSec == null ? `<span class="data-flag unavailable">${t('data.unavailable')}</span>` : t('time.secondsAgo', m.lastCheckSec)}</span></div>
      <div class="details-row"><span class="label">${t('details.freshness')}</span><span class="value"><span class="data-flag ${m.freshness}">${t(`freshness.${m.freshness}`)}</span> <span class="data-flag simulated">${t('data.simulated')}</span></span></div>`;
  }

  els.detailsPanel.classList.add('open');
  els.detailsPanel.dataset.mode = 'asset';
  els.detailsPanel.innerHTML = `
    ${panelHeader(esc(entityName(state, id)), entityType(e), iconNameFor(item), item.status)}
    ${rows.map(([l, v]) => `<div class="details-row"><span class="label">${l}</span><span class="value">${v}</span></div>`).join('')}
    ${metricsHtml}
    ${sectionTitle(t('details.connected'), 'link-alt')}
    ${chipList(state, connected)}
    ${e.kind === 'asset' && dependentsOf(id).length ? `${sectionTitle(t('details.dependents'), 'sitemap')}${chipList(state, dependentsOf(id))}` : ''}
    ${sectionTitle(t('details.related'), 'bell')}
    ${
      related.length
        ? `<div class="related-alerts">${related.map((a) => `<button type="button" class="related-alert" data-alert="${a.id}">${severityChip(a.severity)}<span>${t(a.titleKey)}</span></button>`).join('')}</div>`
        : `<span class="details-empty">${t('details.none')}</span>`
    }
    <p class="details-note">${t('details.readonly')}</p>
    ${tool ? `<a class="admin-link" href="${tool}" target="_blank" rel="noopener">${icon('arrow-up-right-from-square')}${t('details.adminLink')}</a>` : ''}`;
  bindPanel();
  syncPanelInset();
}

/* —— Details panel: incident —— */

function openIncidentDetails(alertId) {
  const state = engine.getState();
  const focus = resolveFocus(state, alertId);
  if (!focus) return;
  panelMode = 'incident';
  const a = focus.alert;
  const detected = new Date(a.detectedAt).toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const toolAsset = state.assets.find((x) => x.id === getAreaOf(state, a.tool));
  const pathNote = { observed: 'incident.pathObserved', failed: 'incident.pathFailed', degraded: 'incident.pathDegraded' }[focus.pathKind];
  const pathRows = a.pathConnIds
    .map((id) => state.links.find((l) => l.id === id))
    .filter(Boolean)
    .map((l) => `<li><span dir="auto">${esc(entityName(state, l.from))}</span> <span class="path-arrow" aria-hidden="true">→</span> <span dir="auto">${esc(entityName(state, l.to))}</span></li>`)
    .join('');

  els.detailsPanel.classList.add('open');
  els.detailsPanel.dataset.mode = 'incident';
  els.detailsPanel.innerHTML = `
    ${panelHeader(t(a.titleKey), '', STATUS_ICON[a.severity] || 'bell', a.severity)}
    <div class="details-row"><span class="label">${t('incident.severity')}</span><span class="value">${severityChip(a.severity)}</span></div>
    <div class="details-row"><span class="label">${t('incident.status')}</span><span class="value"><span class="tag status-${a.status}">${t(`alertStatus.${a.status}`)}</span></span></div>
    <div class="details-row"><span class="label">${t('incident.confidence')}</span><span class="value"><span class="tag ${a.confirmed ? 'confirmed' : 'suspected'}">${t(`confidence.${a.confidence}`)}</span></span></div>
    <div class="details-row"><span class="label">${t('incident.source')}</span><span class="value">${t(a.sourceKey)}</span></div>
    <div class="details-row"><span class="label">${t('incident.detected')}</span><span class="value"><span dir="ltr">${detected}</span> · ${t('time.minutesAgo', a.minutesAgo)}</span></div>
    ${sectionTitle(t('incident.assets'), 'cubes')}
    ${chipList(state, a.assetIds, 10)}
    ${sectionTitle(t('incident.description'), 'info')}
    <p class="details-text">${t(a.descKey)}</p>
    ${sectionTitle(t('incident.impact'), 'triangle-warning')}
    <p class="details-text">${t(a.impactKey)}</p>
    ${sectionTitle(t('incident.path'), 'route')}
    ${pathRows ? `<ul class="path-list">${pathRows}</ul><p class="details-note tight">${t(pathNote)}</p>` : `<p class="details-note tight">${t('incident.noPath')}</p>`}
    ${sectionTitle(t('incident.evidence'), 'search-alt')}
    ${a.evidence.map(([k, v]) => `<div class="details-row"><span class="label">${t(k)}</span><span class="value mono">${evidenceValue(v)}</span></div>`).join('')}
    ${sectionTitle(t('incident.steps'), 'list-check')}
    <ol class="steps-list">${a.stepKeys.map((k) => `<li>${t(k)}</li>`).join('')}</ol>
    ${sectionTitle(t('incident.external'), 'arrow-up-right-from-square')}
    ${toolAsset?.adminTool ? `<a class="admin-link" href="${toolAsset.adminTool}" target="_blank" rel="noopener">${icon('arrow-up-right-from-square')}${t('incident.open')}</a>` : `<span class="details-empty">${t('incident.notConfigured')}</span>`}
    <p class="details-note">${t('incident.healthNote')} ${t('details.readonly')}</p>
    <button type="button" class="exit-focus-btn">${icon('cross-circle')}${t('incident.exit')}</button>`;
  bindPanel();
  syncPanelInset();
}

function bindPanel() {
  const p = els.detailsPanel;
  p.querySelector('.details-panel-close').onclick = closePanel;
  p.querySelector('.exit-focus-btn')?.addEventListener('click', exitFocus);
  p.querySelectorAll('[data-entity]').forEach((b) =>
    b.addEventListener('click', () => {
      engine.selectAsset(b.dataset.entity);
      openAssetDetails(b.dataset.entity);
    })
  );
  p.querySelectorAll('[data-alert]').forEach((b) =>
    b.addEventListener('click', () => {
      panelMode = 'incident';
      engine.focusAlert(b.dataset.alert);
    })
  );
}

function closePanel() {
  els.detailsPanel.classList.remove('open');
  syncPanelInset();
  if (panelMode === 'incident' && engine.getState().focusAlertId) {
    panelMode = null;
    engine.focusAlert(null);
    return;
  }
  panelMode = null;
}

function exitFocus() {
  els.detailsPanel.classList.remove('open');
  syncPanelInset();
  panelMode = null;
  engine.focusAlert(null);
}

function refreshPanel(state) {
  if (panelMode === 'incident' && state.focusAlertId) openIncidentDetails(state.focusAlertId);
  else if (panelMode === 'asset' && state.selectedAssetId && getEntity(state, state.selectedAssetId)) openAssetDetails(state.selectedAssetId);
  else {
    const wasOpen = els.detailsPanel.classList.contains('open');
    els.detailsPanel.classList.remove('open');
    if (wasOpen) syncPanelInset();
    panelMode = null;
  }
}

function renderFocusChip(state) {
  const focus = resolveFocus(state);
  els.focusChip.hidden = !focus;
  if (!focus) return;
  els.focusChip.innerHTML = `
    <button type="button" class="focus-chip-title">${icon('bullseye', { cls: 'focus-chip-icon' })}${severityChip(focus.alert.severity)}<span class="focus-chip-label">${t('incident.focus')}:</span> <span class="focus-chip-name">${t(focus.alert.titleKey)}</span></button>
    <button type="button" class="focus-chip-exit">${t('incident.exit')}${icon('cross-small')}</button>`;
  els.focusChip.querySelector('.focus-chip-title').onclick = () => openIncidentDetails(focus.alert.id);
  els.focusChip.querySelector('.focus-chip-exit').onclick = exitFocus;
}

/* —— Infrastructure asset rail: quick access to every area, same selection path as the 3D scene —— */
function renderAssetRail(state) {
  const areas = state.assets.filter((a) => !a.parent);
  const focus = resolveFocus(state);
  const selectedArea = state.selectedAssetId ? getAreaOf(state, state.selectedAssetId) || state.selectedAssetId : null;
  const healthy = areas.filter((a) => a.status === STATUS.HEALTHY).length;
  els.assetRail.innerHTML = `
    <div class="rail-title" title="${esc(t('viz.assetNav'))}">${icon('layers')}</div>
    <div class="rail-list">
      ${areas
        .map((a) => {
          const name = t(a.labelKey);
          const cls = [
            `status-${a.status}`,
            a.id === selectedArea ? 'is-selected' : '',
            focus ? (focus.areaIds.has(a.id) || focus.ids.has(a.id) ? 'is-focus' : 'is-dimmed') : '',
          ].join(' ');
          return `<button type="button" class="rail-btn ${cls}" data-asset="${a.id}" aria-pressed="${a.id === selectedArea}" aria-label="${esc(`${name} — ${t(`health.${a.status}`)}`)}">${icon(iconNameFor(a), { solid: true })}<span class="glyph ${a.status}" aria-hidden="true"></span></button>`;
        })
        .join('')}
    </div>
    <div class="rail-summary" title="${esc(t('viz.railSummary', num(healthy), num(areas.length)))}">${icon('check-circle', { solid: true })}<span dir="ltr">${num(healthy)}/${num(areas.length)}</span></div>`;
  els.assetRail.querySelectorAll('.rail-btn').forEach((b) => {
    const asset = areas.find((a) => a.id === b.dataset.asset);
    b.addEventListener('click', () => {
      showTooltip(null);
      engine.selectAsset(asset.id);
      openAssetDetails(asset.id);
    });
    b.addEventListener('mouseenter', () => {
      const r = b.getBoundingClientRect();
      showTooltip(asset, r.right - 4, r.top - 8);
    });
    b.addEventListener('mouseleave', () => showTooltip(null));
  });
}

function syncAssetRail() {
  const show = vizMode === 'infrastructure';
  els.assetRail.hidden = !show;
  els.vizHost.closest('.viz-container').classList.toggle('has-rail', show);
}

/* —— Tooltip —— */
function showTooltip(entity, x, y) {
  if (!entity) {
    els.tooltip.classList.remove('visible');
    return;
  }
  const name = entity.labelKey && entity.type ? t(entity.labelKey) : entity.label || entity.id;
  const type = entity.kind ? t(`device.${entity.kind}`) : entity.type ? t(`type.${entity.type}`) : '';
  els.tooltip.innerHTML = `
    <div class="tooltip-title"><span class="tooltip-icon">${icon(iconNameFor(entity), { solid: true })}</span>${esc(name)}</div>
    <div class="tooltip-meta">${statusBadge(entity.status)} <span>${type}</span></div>`;
  els.tooltip.classList.add('visible');
  const tw = els.tooltip.offsetWidth || 160;
  const th = els.tooltip.offsetHeight || 48;
  let left = x + 12;
  let top = y + 12;
  const panel = els.detailsPanel.classList.contains('open') ? els.detailsPanel.getBoundingClientRect() : null;
  if (left + tw > window.innerWidth || (panel && left + tw > panel.left && left < panel.right && top < panel.bottom && top + th > panel.top)) left = x - tw - 12;
  if (top + th > window.innerHeight) top = y - th - 12;
  els.tooltip.style.left = `${left}px`;
  els.tooltip.style.top = `${top}px`;
}

/* —— Visualization —— */
function currentView() {
  return vizMode === 'infrastructure' ? infraView : topoView;
}

function syncView(state, reason) {
  const view = currentView();
  if (!view) return;
  const key = `${getLang()}`;
  const stale = builtFor[vizMode]?.state !== state || builtFor[vizMode]?.key !== key;
  if (stale || reason === 'scenario' || reason === 'language') {
    builtFor[vizMode] = { state, key };
    view.update(state, 'scenario');
  } else {
    view.update(state, reason);
  }
}

function setVizMode(mode) {
  if (mode === vizMode) return;
  vizMode = mode;
  showTooltip(null);
  els.modeInfra.classList.toggle('active', mode === 'infrastructure');
  els.modeTopo.classList.toggle('active', mode === 'topology');
  els.modeInfra.setAttribute('aria-selected', String(mode === 'infrastructure'));
  els.modeTopo.setAttribute('aria-selected', String(mode === 'topology'));
  syncAssetRail();
  const [on, off] = mode === 'infrastructure' ? [infraView, topoView] : [topoView, infraView];
  off.deactivate();
  on.activate();
  syncView(engine.getState(), 'activate');
  syncPanelInset();
}

async function initViz() {
  try {
    await document.fonts?.ready;
  } catch {
    /* labels fall back to system fonts */
  }
  const onSelect = (id) => {
    engine.selectAsset(id);
    openAssetDetails(id);
  };
  const getOccludedRight = panelInset;
  const getInsetLeft = () => (els.assetRail.hidden ? 0 : els.assetRail.offsetLeft + els.assetRail.offsetWidth + 10);
  infraView = new InfrastructureView(els.vizHost, { onSelect, onHover: showTooltip, getOccludedRight, getInsetLeft });
  topoView = new NetworkTopologyView(els.vizHost, { onSelect, onHover: showTooltip, getOccludedRight });
  topoView.deactivate();
  infraView.activate();
}

/* —— Render —— */
function renderAll(state, reason = 'scenario') {
  if (reason === 'selection' || reason === 'focus') {
    syncAlertSelection(state);
    renderFocusChip(state);
    renderAssetRail(state);
    if (reason === 'focus') {
      if (state.focusAlertId) openIncidentDetails(state.focusAlertId);
      else if (panelMode === 'incident') refreshPanel(state);
    }
    syncView(state, reason);
    return;
  }
  renderHealth(state);
  renderStats(state);
  renderDistribution(state);
  renderAlerts(state);
  renderActions(state);
  renderTraffic(state);
  renderAttacks(state);
  renderAvailability(state);
  renderKpis(state);
  renderFocusChip(state);
  renderAssetRail(state);
  syncView(state, reason);
  refreshPanel(state);
}

/* —— Navigation: only the dashboard page exists in this phase —— */
function syncNav() {
  document.querySelectorAll('.nav-tab').forEach((tab) => {
    const isCurrent = tab.dataset.nav === 'dashboard';
    tab.classList.toggle('active', isCurrent);
    if (isCurrent) {
      tab.setAttribute('aria-current', 'page');
      tab.removeAttribute('aria-disabled');
      tab.removeAttribute('title');
    } else {
      tab.removeAttribute('aria-current');
      tab.setAttribute('aria-disabled', 'true');
      tab.title = t('nav.soon');
    }
  });
}

/* —— Details panel ↔ scene framing —— */
function panelInset() {
  return els.detailsPanel.classList.contains('open') ? els.detailsPanel.offsetWidth + 24 : 0;
}

function syncPanelInset() {
  const px = panelInset();
  if (px) showTooltip(null);
  currentView()?.setPanelInset?.(px, px ? panelMode : null);
}

/* —— Events —— */
function bindEvents() {
  document.querySelectorAll('.lang-btn').forEach((btn) => btn.addEventListener('click', () => setLanguage(btn.dataset.lang)));
  els.modeInfra.addEventListener('click', () => setVizMode('infrastructure'));
  els.modeTopo.addEventListener('click', () => setVizMode('topology'));
  els.resetView.addEventListener('click', () => currentView()?.resetView());
  els.scenarioSelect.addEventListener('change', () => {
    panelMode = null;
    engine.applyScenario(els.scenarioSelect.value);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && engine.getState().focusAlertId) exitFocus();
  });
  syncNav();
  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      renderTraffic(engine.getState());
      infraView?.resize();
      topoView?.resize();
    });
  });
}

/* —— Boot —— */
async function boot() {
  cacheEls();
  els.simBadge.hidden = !engine.isSimulated;
  syncAssetRail();
  await initViz();
  setLanguage(getLang());
  updateClock();
  setInterval(updateClock, 1000);
  bindEvents();
  engine.subscribe((state, reason) => renderAll(state, reason));
  window.__omc = { engine, getMode: () => vizMode };
}

boot();
