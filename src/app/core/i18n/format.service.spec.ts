import { computed } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import ar from '../../../../public/assets/i18n/ar.json';
import en from '../../../../public/assets/i18n/en.json';
import { FormatService } from './format.service';
import { LanguageService } from './language.service';
import { minutesAgoForm } from './plural';
import { provideI18nTesting } from './testing';

const LOCAL_TIME = new Date(2026, 11, 19, 23, 0, 5);
const ARABIC_INDIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/;

async function setup(lang: 'ar' | 'en') {
  TestBed.configureTestingModule({ providers: provideI18nTesting({ ar, en }) });
  const i18n = TestBed.inject(LanguageService);
  await i18n.setLanguage(lang);
  return { i18n, format: TestBed.inject(FormatService) };
}

describe('FormatService (Arabic)', () => {
  it('formats numbers and percentages with Latin digits', async () => {
    const { format } = await setup('ar');
    expect(format.number(1234567.891)).toBe('1,234,567.891');
    expect(format.number('890')).toBe('890');
    expect(format.percent(64.5)).toBe('64.5%');
    expect(format.percent(99.126)).toBe('99.13%');
    for (const text of [
      format.number(1234567.891),
      format.percent(64.5),
      format.time(LOCAL_TIME),
    ]) {
      expect(ARABIC_INDIC_DIGITS.test(text)).toBe(false);
    }
  });

  it('formats the clock date and time', async () => {
    const { format } = await setup('ar');
    expect(format.date(LOCAL_TIME)).toBe('السبت، 19 ديسمبر 2026');
    expect(format.time(LOCAL_TIME)).toBe('11:00:05 م');
  });

  it('formats relative time with Arabic plural forms', async () => {
    const { format } = await setup('ar');
    expect([0, 1, 2, 3, 10, 11, 100].map((n) => format.minutesAgo(n))).toEqual([
      'الآن',
      'منذ دقيقة',
      'منذ دقيقتين',
      'منذ 3 دقائق',
      'منذ 10 دقائق',
      'منذ 11 دقيقة',
      'منذ 100 دقيقة',
    ]);
    expect([5, 59, 60, 150].map((n) => format.secondsAgo(n))).toEqual([
      'منذ 5 ث',
      'منذ 59 ث',
      'منذ دقيقة',
      'منذ 3 دقائق',
    ]);
    expect([format.minutes(4), format.seconds('30')]).toEqual(['4 د', '30 ث']);
  });
});

describe('FormatService (English)', () => {
  it('formats numbers, percentages, date and time in en-GB', async () => {
    const { format } = await setup('en');
    expect(format.number(1234567.891)).toBe('1,234,567.891');
    expect(format.percent(64.5)).toBe('64.5%');
    expect(format.date(LOCAL_TIME)).toBe('Sat, 19 Dec 2026');
    expect(format.time(LOCAL_TIME)).toBe('23:00:05');
  });

  it('formats relative time', async () => {
    const { format } = await setup('en');
    expect([0, 1, 2, 45].map((n) => format.minutesAgo(n))).toEqual([
      'just now',
      '1 min ago',
      '2 min ago',
      '45 min ago',
    ]);
    expect([5, 90].map((n) => format.secondsAgo(n))).toEqual(['5 s ago', '2 min ago']);
  });
});

describe('FormatService time zone name', () => {
  it('returns the short local time-zone name in the active locale', async () => {
    const { format, i18n } = await setup('en');
    const expected = (locale: string) =>
      new Intl.DateTimeFormat(locale, { timeZoneName: 'short' })
        .formatToParts(LOCAL_TIME)
        .find((p) => p.type === 'timeZoneName')!.value;
    expect(format.timeZoneName(LOCAL_TIME)).toBe(expected('en-GB'));
    await i18n.setLanguage('ar');
    expect(format.timeZoneName(LOCAL_TIME)).toBe(expected('ar-SA-u-nu-latn'));
    expect(ARABIC_INDIC_DIGITS.test(format.timeZoneName(LOCAL_TIME))).toBe(false);
  });
});

describe('FormatService reactivity', () => {
  it('recomputes formatted values when the language changes', async () => {
    const { i18n, format } = await setup('ar');
    const label = computed(() => `${format.minutesAgo(5)} · ${format.date(LOCAL_TIME)}`);
    expect(label()).toBe('منذ 5 دقائق · السبت، 19 ديسمبر 2026');
    await i18n.setLanguage('en');
    expect(label()).toBe('5 min ago · Sat, 19 Dec 2026');
  });
});

describe('minutesAgoForm', () => {
  it('follows the legacy branches, including fractional and non-finite values', () => {
    expect([-1, 0, 1, 1.5, 2, 2.5, 10, 10.5, NaN].map((n) => minutesAgoForm('ar', n))).toEqual([
      'zero',
      'zero',
      'one',
      'few',
      'two',
      'few',
      'few',
      'many',
      'many',
    ]);
    expect([0, 1, 2, NaN].map((n) => minutesAgoForm('en', n))).toEqual([
      'zero',
      'one',
      'other',
      'other',
    ]);
  });
});
