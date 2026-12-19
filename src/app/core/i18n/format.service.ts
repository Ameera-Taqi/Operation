import { Injectable, inject } from '@angular/core';

import { LanguageService } from './language.service';
import { minutesAgoForm } from './plural';

const SECONDS_PER_MINUTE = 60;

/**
 * Locale-aware formatting in the active language, as in the legacy `app.js` helpers. Reactive:
 * results recompute when read inside templates or `computed` and the language changes.
 */
@Injectable({ providedIn: 'root' })
export class FormatService {
  private readonly language = inject(LanguageService);

  number(value: number | string, options?: Intl.NumberFormatOptions): string {
    return Number(value).toLocaleString(this.language.locale(), options);
  }

  /** Value already in percent, up to two decimals. */
  percent(value: number | string): string {
    return `${this.number(value, { maximumFractionDigits: 2 })}%`;
  }

  /** Clock date, e.g. "Sat, 19 Dec 2026". */
  date(value: Date | number): string {
    return new Date(value).toLocaleDateString(this.language.locale(), {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  /** Clock and detection time, e.g. "23:00:00". */
  time(value: Date | number): string {
    return new Date(value).toLocaleTimeString(this.language.locale(), {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  /** Short localized name of the local time zone, e.g. "GMT+3". */
  timeZoneName(value: Date | number): string {
    const parts = new Intl.DateTimeFormat(this.language.locale(), {
      timeZoneName: 'short',
    }).formatToParts(new Date(value));
    return parts.find((part) => part.type === 'timeZoneName')?.value ?? '';
  }

  minutesAgo(minutes: number): string {
    const form = minutesAgoForm(this.language.language(), minutes);
    return this.language.translate(`time.minutesAgo.${form}`, { n: String(minutes) });
  }

  /** Below one minute in seconds, otherwise rounded to minutes. */
  secondsAgo(seconds: number): string {
    return seconds < SECONDS_PER_MINUTE
      ? this.language.translate('time.secondsAgo', { n: String(seconds) })
      : this.minutesAgo(Math.round(seconds / SECONDS_PER_MINUTE));
  }

  minutes(value: number | string): string {
    return this.language.translate('unit.minutes', { n: String(value) });
  }

  seconds(value: number | string): string {
    return this.language.translate('unit.seconds', { n: String(value) });
  }
}
