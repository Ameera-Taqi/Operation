import { LanguageCode } from './language';

export type MinutesAgoForm = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

/**
 * Plural form of "N minutes ago" (`time.minutesAgo.<form>`), exactly as the legacy functions
 * chose it. Arabic: الآن / منذ دقيقة / منذ دقيقتين / 3–10 دقائق / 11+ دقيقة.
 */
export function minutesAgoForm(lang: LanguageCode, n: number): MinutesAgoForm {
  if (n <= 0) return 'zero';
  if (n === 1) return 'one';
  if (lang === 'en') return 'other';
  if (n === 2) return 'two';
  return n <= 10 ? 'few' : 'many';
}
