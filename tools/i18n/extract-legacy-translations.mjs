#!/usr/bin/env node
/**
 * Generates the Angular translation files from the legacy string tables (M3). Read-only: the
 * legacy module is imported in place; its SHA-256 is recorded and re-checked after extraction.
 *
 * - String values are copied verbatim under the same key.
 * - Parameterised functions, e.g. `(g, w) => \`Green ≥ ${g}%…\``, become ngx-translate templates
 *   (`Green ≥ {{g}}%…`) using the legacy parameter names.
 * - `time.minutesAgo` becomes plural forms `time.minutesAgo.<form>`; the form is chosen at run time
 *   by `minutesAgoForm()` (src/app/core/i18n/plural.ts), which mirrors PLURAL_FORM below.
 * - `time.secondsAgo` becomes the template for values below 60 s; larger values are formatted as
 *   minutes by FormatService, as the legacy function did.
 * Every conversion is verified against the legacy function before anything is written.
 *
 * Outputs: public/assets/i18n/{ar,en}.json and src/app/core/i18n/parity/legacy-i18n-golden.json
 * (legacy outputs of every function-valued key for the parity tests).
 *
 * Usage: node tools/i18n/extract-legacy-translations.mjs
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const LEGACY = path.join(ROOT, 'legacy', 'scripts', 'translations.js');
const SUPPLEMENTARY = path.join(ROOT, 'tools', 'i18n', 'supplementary-translations.json');
const I18N_OUT = path.join(ROOT, 'public', 'assets', 'i18n');
const GOLDEN_OUT = path.join(
  ROOT,
  'src',
  'app',
  'core',
  'i18n',
  'parity',
  'legacy-i18n-golden.json',
);

const PLURAL_FORM = {
  ar: (n) => (n <= 0 ? 'zero' : n === 1 ? 'one' : n === 2 ? 'two' : n <= 10 ? 'few' : 'many'),
  en: (n) => (n <= 0 ? 'zero' : n === 1 ? 'one' : 'other'),
};
const PLURAL_KEY = 'time.minutesAgo';
const SECONDS_KEY = 'time.secondsAgo';
const SECONDS_LIMIT = 60;

const PLURAL_SAMPLES = [
  ...Array.from({ length: 133 }, (_, i) => i - 2),
  1.5,
  2.5,
  10.5,
  11.5,
  600,
  1440,
  10000,
];
const SECONDS_SAMPLES = [
  ...Array.from({ length: 131 }, (_, i) => i),
  149,
  150,
  151,
  599,
  600,
  3599,
  3600,
  7199,
  7200,
  86400,
];
const TEMPLATE_SAMPLES = [
  [0, 0],
  [1, 2],
  [7, 11],
  [99, 95],
  [150, 300],
  [70, 85],
  [12.5, 100],
  ['3', '14'],
];

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const interpolate = (template, params) =>
  template.replace(/{{\s?([^{}\s]*)\s?}}/g, (m, k) => (k in params ? String(params[k]) : m));

function paramNames(fn) {
  const match = /^\s*\(?\s*([\w\s,]*?)\s*\)?\s*=>/.exec(fn.toString());
  if (!match) throw new Error(`Cannot read parameters of ${fn}`);
  return match[1]
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

const hashBefore = sha256(LEGACY);
const { translations } = await import(pathToFileURL(LEGACY).href);
const supplementary = JSON.parse(fs.readFileSync(SUPPLEMENTARY, 'utf8'));

const languages = Object.keys(translations);
const keyMap = {};
const output = {};
const samples = {};

for (const lang of languages) {
  const table = translations[lang];
  const out = {};
  const langSamples = {};

  for (const [key, value] of Object.entries(table)) {
    if (typeof value === 'string') {
      out[key] = value;
      keyMap[key] ??= { kind: 'string' };
      continue;
    }
    if (typeof value !== 'function') fail(`${lang}:${key} has unsupported type ${typeof value}`);

    if (key === PLURAL_KEY) {
      const rule = PLURAL_FORM[lang];
      const forms = {};
      for (const n of PLURAL_SAMPLES) {
        const form = rule(n);
        if (form in forms) continue;
        const text = value(n);
        forms[form] = text.includes(String(n)) ? text.split(String(n)).join('{{n}}') : text;
      }
      for (const n of [...PLURAL_SAMPLES, NaN]) {
        const expected = value(n);
        const actual = interpolate(forms[rule(n)], { n });
        if (actual !== expected) fail(`${lang}:${key}(${n}) → "${actual}", legacy "${expected}"`);
      }
      for (const [form, template] of Object.entries(forms)) out[`${key}.${form}`] = template;
      keyMap[key] = {
        kind: 'plural',
        params: ['n'],
        forms: { ...keyMap[key]?.forms, [lang]: Object.keys(forms) },
      };
      langSamples[key] = PLURAL_SAMPLES.map((n) => [[n], value(n)]);
      continue;
    }

    if (key === SECONDS_KEY) {
      const template = value(7).split('7').join('{{n}}');
      for (const n of SECONDS_SAMPLES) {
        const expected = value(n);
        const actual =
          n < SECONDS_LIMIT
            ? interpolate(template, { n })
            : table[PLURAL_KEY](Math.round(n / SECONDS_LIMIT));
        if (actual !== expected) fail(`${lang}:${key}(${n}) → "${actual}", legacy "${expected}"`);
      }
      out[key] = template;
      keyMap[key] = { kind: 'seconds', params: ['n'], limit: SECONDS_LIMIT, above: PLURAL_KEY };
      langSamples[key] = SECONDS_SAMPLES.map((n) => [[n], value(n)]);
      continue;
    }

    const names = paramNames(value);
    if (names.length !== value.length) fail(`${lang}:${key}: parameter list not understood`);
    const template = value(...names.map((name) => `{{${name}}}`));
    const cases = TEMPLATE_SAMPLES.map((args) => args.slice(0, names.length));
    for (const args of cases) {
      const params = Object.fromEntries(names.map((name, i) => [name, args[i]]));
      const expected = value(...args);
      const actual = interpolate(template, params);
      if (actual !== expected) fail(`${lang}:${key}(${args}) → "${actual}", legacy "${expected}"`);
    }
    out[key] = template;
    const previous = keyMap[key]?.params;
    if (previous && previous.join() !== names.join())
      fail(`${key}: parameter names differ between languages`);
    keyMap[key] = { kind: 'template', params: names };
    langSamples[key] = cases.map((args) => [args, value(...args)]);
  }

  for (const [key, value] of Object.entries(supplementary[lang] ?? {})) {
    if (key in table) fail(`Supplementary key ${key} already exists in the legacy table`);
    out[key] = value;
  }
  output[lang] = out;
  samples[lang] = langSamples;
}

const hashAfter = sha256(LEGACY);
if (hashBefore !== hashAfter) fail('legacy/scripts/translations.js changed during extraction');

fs.mkdirSync(I18N_OUT, { recursive: true });
fs.mkdirSync(path.dirname(GOLDEN_OUT), { recursive: true });
for (const lang of languages) {
  fs.writeFileSync(
    path.join(I18N_OUT, `${lang}.json`),
    `${JSON.stringify(output[lang], null, 2)}\n`,
  );
}
const golden = {
  description:
    'Legacy translation tables and function outputs, reference for the M3 i18n parity tests.',
  generator: 'tools/i18n/extract-legacy-translations.mjs',
  legacySource: { 'legacy/scripts/translations.js': hashBefore },
  languages,
  supplementaryKeys: Object.keys(supplementary.en ?? {}),
  keyMap,
  strings: Object.fromEntries(
    languages.map((lang) => [
      lang,
      Object.fromEntries(
        Object.entries(translations[lang]).filter(([, v]) => typeof v === 'string'),
      ),
    ]),
  ),
  samples,
};
fs.writeFileSync(GOLDEN_OUT, `${JSON.stringify(golden, null, 1)}\n`);

const counts = languages.map(
  (l) =>
    `${l}: ${Object.keys(translations[l]).length} legacy keys → ${Object.keys(output[l]).length} JSON keys`,
);
console.log(`Translations written to ${path.relative(ROOT, I18N_OUT)} (${counts.join('; ')}).`);
console.log(`Golden written to ${path.relative(ROOT, GOLDEN_OUT)}.`);
