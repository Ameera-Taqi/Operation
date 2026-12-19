import { TestBed } from '@angular/core/testing';

import ar from '../../../../public/assets/i18n/ar.json';
import en from '../../../../public/assets/i18n/en.json';
import { FormatService } from './format.service';
import { LanguageCode } from './language';
import { LanguageService } from './language.service';
import golden from './parity/legacy-i18n-golden.json';
import { provideI18nTesting } from './testing';

type KeyInfo =
  | { kind: 'string' }
  | { kind: 'template'; params: string[] }
  | { kind: 'plural'; params: string[]; forms: Record<LanguageCode, string[]> }
  | { kind: 'seconds'; params: string[] };
type Sample = [unknown[], string];

const TABLES: Record<LanguageCode, Record<string, string>> = { ar, en };
const LANGS: LanguageCode[] = ['ar', 'en'];
const KEY_MAP = golden.keyMap as Record<string, KeyInfo>;
const STRINGS = golden.strings as Record<LanguageCode, Record<string, string>>;
const SAMPLES = golden.samples as unknown as Record<LanguageCode, Record<string, Sample[]>>;
const SUPPLEMENTARY = golden.supplementaryKeys;
const LEGACY_KEYS = Object.keys(KEY_MAP);

const placeholders = (text: string) =>
  [...new Set([...text.matchAll(/{{\s?([^{}\s]*)\s?}}/g)].map((m) => m[1]))].sort();

/** JSON keys a legacy key is expected to produce in one language. */
function expectedJsonKeys(lang: LanguageCode, key: string): string[] {
  const info = KEY_MAP[key]!;
  return info.kind === 'plural' ? info.forms[lang].map((form) => `${key}.${form}`) : [key];
}

describe('translation key parity', () => {
  it('covers the complete legacy key set (328 keys, identical in both languages)', () => {
    expect(LEGACY_KEYS).toHaveLength(328);
    for (const lang of LANGS) {
      expect(Object.keys(STRINGS[lang]).length + Object.keys(SAMPLES[lang]).length).toBe(328);
    }
  });

  it.each(LANGS)('%s.json holds exactly the legacy keys plus the documented additions', (lang) => {
    const expected = [...LEGACY_KEYS.flatMap((k) => expectedJsonKeys(lang, k)), ...SUPPLEMENTARY];
    expect(Object.keys(TABLES[lang]).sort()).toEqual(expected.sort());
  });

  it('has the same keys in ar.json and en.json apart from language-specific plural forms', () => {
    const withoutPlurals = (lang: LanguageCode) =>
      Object.keys(TABLES[lang]).filter((k) => !k.startsWith('time.minutesAgo.'));
    expect(withoutPlurals('ar').sort()).toEqual(withoutPlurals('en').sort());
    expect(
      Object.keys(TABLES.ar)
        .filter((k) => k.startsWith('time.minutesAgo.'))
        .sort(),
    ).toEqual([
      'time.minutesAgo.few',
      'time.minutesAgo.many',
      'time.minutesAgo.one',
      'time.minutesAgo.two',
      'time.minutesAgo.zero',
    ]);
    expect(
      Object.keys(TABLES.en)
        .filter((k) => k.startsWith('time.minutesAgo.'))
        .sort(),
    ).toEqual(['time.minutesAgo.one', 'time.minutesAgo.other', 'time.minutesAgo.zero']);
  });

  it.each(LANGS)('%s.json keeps every legacy string verbatim', (lang) => {
    for (const [key, text] of Object.entries(STRINGS[lang])) expect(TABLES[lang][key]).toBe(text);
  });

  it('uses the same placeholders in both languages', () => {
    for (const [key, info] of Object.entries(KEY_MAP)) {
      if (info.kind !== 'template' && info.kind !== 'seconds') continue;
      expect(placeholders(TABLES.ar[key]!)).toEqual(placeholders(TABLES.en[key]!));
      expect(placeholders(TABLES.en[key]!)).toEqual([...info.params].sort());
    }
  });

  it('has no empty values', () => {
    for (const lang of LANGS) {
      for (const value of Object.values(TABLES[lang])) expect(value.trim()).not.toBe('');
    }
  });

  it('keeps English free of Arabic script', () => {
    for (const [key, value] of Object.entries(TABLES.en)) {
      expect(/[\u0600-\u06FF]/.test(value), key).toBe(false);
    }
  });
});

describe.each(LANGS)('legacy function-valued keys (%s)', (lang) => {
  let i18n: LanguageService;
  let format: FormatService;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: provideI18nTesting(TABLES) });
    i18n = TestBed.inject(LanguageService);
    format = TestBed.inject(FormatService);
    await i18n.setLanguage(lang);
  });

  it('time.minutesAgo matches the legacy plural rules', () => {
    for (const [[n], text] of SAMPLES[lang]['time.minutesAgo']!) {
      expect(format.minutesAgo(n as number)).toBe(text);
    }
  });

  it('time.secondsAgo matches the legacy output, including the switch to minutes', () => {
    for (const [[n], text] of SAMPLES[lang]['time.secondsAgo']!) {
      expect(format.secondsAgo(n as number)).toBe(text);
    }
  });

  it('parameterised keys match the legacy output', () => {
    for (const [key, info] of Object.entries(KEY_MAP)) {
      if (info.kind !== 'template') continue;
      for (const [args, text] of SAMPLES[lang][key]!) {
        const params = Object.fromEntries(info.params.map((name, i) => [name, String(args[i])]));
        expect(i18n.translate(key, params), key).toBe(text);
      }
    }
  });

  it('unit helpers match the legacy output', () => {
    for (const [[n], text] of SAMPLES[lang]['unit.minutes']!) {
      expect(format.minutes(n as number)).toBe(text);
    }
    for (const [[n], text] of SAMPLES[lang]['unit.seconds']!) {
      expect(format.seconds(n as number)).toBe(text);
    }
  });

  it('translates every legacy string key to the legacy text', () => {
    for (const [key, text] of Object.entries(STRINGS[lang])) expect(i18n.translate(key)).toBe(text);
  });
});
