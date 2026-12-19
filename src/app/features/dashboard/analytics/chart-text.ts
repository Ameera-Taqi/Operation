import { computed, inject } from '@angular/core';

import { FormatService, LanguageService } from '../../../core/i18n';
import { UiScale } from '../../../shared/charts/ui-scale';
import type { ChartText } from './chart-options';

/** Chart text for the active language and UI scale; recomputes when either changes. Injection context only. */
export function injectChartText() {
  const i18n = inject(LanguageService);
  const format = inject(FormatService);
  const ui = inject(UiScale);
  return computed<ChartText>(() => {
    const language = i18n.language();
    return {
      locale: { language, rtl: i18n.direction() === 'rtl', scale: ui.scale() },
      t: (key, params) => i18n.translate(key, params),
      number: (value) => format.number(value),
      minutesAgo: (minutes) => format.minutesAgo(minutes),
    };
  });
}
