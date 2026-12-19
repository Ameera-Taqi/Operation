import { DOCUMENT, InjectionToken, inject } from '@angular/core';

export type LanguageCode = 'ar' | 'en';
export type TextDirection = 'rtl' | 'ltr';

export interface LanguageDefinition {
  readonly dir: TextDirection;
  readonly locale: string;
}

/** Arabic uses Latin digits to match the dashboard's numeric typography. */
export const LANGUAGES: Readonly<Record<LanguageCode, LanguageDefinition>> = Object.freeze({
  ar: { dir: 'rtl', locale: 'ar-SA-u-nu-latn' },
  en: { dir: 'ltr', locale: 'en-GB' },
});

export const DEFAULT_LANGUAGE: LanguageCode = 'ar';

/** Shared with the pre-bootstrap script in `src/index.html` and the legacy app. */
export const LANGUAGE_STORAGE_KEY = 'omc.lang';

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && Object.hasOwn(LANGUAGES, value);
}

export type LanguageStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Persistent storage for the language choice; `null` when the browser denies storage. */
export const LANGUAGE_STORAGE = new InjectionToken<LanguageStorage | null>('LANGUAGE_STORAGE', {
  providedIn: 'root',
  factory: () => {
    try {
      return inject(DOCUMENT).defaultView?.localStorage ?? null;
    } catch {
      return null;
    }
  },
});
