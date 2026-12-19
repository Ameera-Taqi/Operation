import type { ChartOption } from './chart-types';

/**
 * Chart theme (DESIGN-SYSTEM.md §10). Values equal the SCSS palette in
 * `src/styles/tokens/_primitives.scss`; `npm run tokens:check` verifies them. Status colours come
 * from the domain's KPI_STATUS_COLOR.
 */
export const CHART_COLOR = {
  cyan: '#27c5ff',
  violet: '#8b6cff',
  textPrimary: '#eef4fb',
  textMuted: '#8ea4ba',
  border: '#1c3a57',
} as const;

export const CHART_GRID_LINE = 'rgba(163, 184, 204, 0.12)';
export const CHART_ZERO_LINE = 'rgba(163, 184, 204, 0.3)';
export const CHART_TRACK = 'rgba(255, 255, 255, 0.08)';

/** Animation durations (ms): initial draw and updates; none with reduced motion. */
export const CHART_MOTION = { initial: 400, update: 250 } as const;

const FONT = {
  ar: "Cairo, 'Segoe UI', Tahoma, sans-serif",
  en: "Inter, 'Segoe UI', system-ui, sans-serif",
  numeric: 'Inter, Cairo, sans-serif',
} as const;

export interface ChartLocale {
  language: 'ar' | 'en';
  rtl: boolean;
  /** `--omc-ui-scale` at the current viewport. */
  scale: number;
}

export const chartFont = (locale: ChartLocale) => FONT[locale.language];

/** Scaled font size with the 12 px legibility floor of the typography tokens. */
export const chartFontSize = (locale: ChartLocale, base: number) =>
  Math.max(12, Math.round(base * locale.scale));
export const CHART_NUMERIC_FONT = FONT.numeric;

/** rgba() from a #rrggbb colour. */
export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** Vertical gradient from `a` alpha at the top to transparent at the bottom. */
export function verticalFade(hex: string, top: number, bottom = 0) {
  return {
    type: 'linear' as const,
    x: 0,
    y: 0,
    x2: 0,
    y2: 1,
    colorStops: [
      { offset: 0, color: alpha(hex, top) },
      { offset: 1, color: alpha(hex, bottom) },
    ],
  };
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

/** One tooltip row: colour marker, label, value (value isolated LTR). */
export function tooltipRow(color: string, label: string, value: string): string {
  return (
    `<div class="omc-chart-tip__row"><span class="omc-chart-tip__dot" style="background:${color}"></span>` +
    `<span class="omc-chart-tip__label">${escapeHtml(label)}</span>` +
    `<bdi class="omc-chart-tip__value" dir="ltr">${escapeHtml(value)}</bdi></div>`
  );
}

export const tooltipTitle = (text: string) =>
  `<div class="omc-chart-tip__title">${escapeHtml(text)}</div>`;

/** Shared tooltip: overlay surface, localized direction and font, appended to body (no clipping). */
export function baseTooltip(locale: ChartLocale): NonNullable<ChartOption['tooltip']> {
  return {
    confine: false,
    appendTo: 'body',
    className: 'omc-chart-tip',
    backgroundColor: 'rgba(6, 16, 28, 0.94)',
    borderColor: CHART_COLOR.border,
    borderWidth: 1,
    padding: [8, 12],
    textStyle: {
      color: CHART_COLOR.textPrimary,
      fontFamily: chartFont(locale),
      fontSize: chartFontSize(locale, 13),
    },
    extraCssText: `border-radius: 8px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45); direction: ${locale.rtl ? 'rtl' : 'ltr'}; text-align: start;`,
    transitionDuration: 0.15,
  };
}

/** Axis label style: caption size (as `--omc-fs-caption`), muted, numeric font. */
export const axisLabel = (locale: ChartLocale, extra: Record<string, unknown> = {}) => ({
  color: CHART_COLOR.textMuted,
  fontFamily: CHART_NUMERIC_FONT,
  fontSize: chartFontSize(locale, 12),
  ...extra,
});
