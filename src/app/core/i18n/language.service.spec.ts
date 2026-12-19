import { ApplicationInitStatus, DOCUMENT, computed } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import {
  TranslateLoader,
  TranslationObject,
  provideTranslateLoader,
  provideTranslateService,
} from '@ngx-translate/core';
import { Observable, Subject } from 'rxjs';

import ar from '../../../../public/assets/i18n/ar.json';
import en from '../../../../public/assets/i18n/en.json';
import { LANGUAGE_STORAGE, LANGUAGE_STORAGE_KEY, LanguageStorage } from './language';
import { LanguageService } from './language.service';
import { MemoryLanguageStorage, provideI18nTesting } from './testing';

const TABLES = { ar, en };

async function start(storage: LanguageStorage | null = new MemoryLanguageStorage()) {
  TestBed.configureTestingModule({ providers: provideI18nTesting(TABLES, storage) });
  await TestBed.inject(ApplicationInitStatus).donePromise;
  return {
    i18n: TestBed.inject(LanguageService),
    root: TestBed.inject(DOCUMENT).documentElement,
    title: TestBed.inject(Title),
  };
}

const stored = (value: string) => {
  const storage = new MemoryLanguageStorage();
  storage.setItem(LANGUAGE_STORAGE_KEY, value);
  return storage;
};

describe('LanguageService startup', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('lang');
    document.documentElement.removeAttribute('dir');
  });

  it('defaults to Arabic, right-to-left', async () => {
    const { i18n, root, title } = await start();
    expect(i18n.language()).toBe('ar');
    expect(i18n.direction()).toBe('rtl');
    expect(i18n.locale()).toBe('ar-SA-u-nu-latn');
    expect([root.lang, root.dir]).toEqual(['ar', 'rtl']);
    expect(title.getTitle()).toBe('مركز مراقبة العمليات');
  });

  it('restores the persisted language before the app renders', async () => {
    const { i18n, root, title } = await start(stored('en'));
    expect(i18n.language()).toBe('en');
    expect([root.lang, root.dir]).toEqual(['en', 'ltr']);
    expect(title.getTitle()).toBe('Operations Monitoring Center');
    expect(i18n.translate('nav.dashboard')).toBe('Dashboard');
  });

  it.each(['fr', 'toString', '', 'EN'])('ignores an invalid stored value (%j)', async (value) => {
    const { i18n } = await start(stored(value));
    expect(i18n.language()).toBe('ar');
  });

  it('works when storage is unavailable or throws', async () => {
    const throwing: LanguageStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const { i18n, root } = await start(throwing);
    expect(i18n.language()).toBe('ar');
    await expect(i18n.setLanguage('en')).resolves.toBe('en');
    expect(root.dir).toBe('ltr');

    TestBed.resetTestingModule();
    const none = await start(null);
    expect(none.i18n.language()).toBe('ar');
  });
});

describe('LanguageService switching', () => {
  it('switches language, direction and document attributes together, and persists the choice', async () => {
    const storage = new MemoryLanguageStorage();
    const { i18n, root } = await start(storage);
    const heading = computed(() => i18n.translate('app.title'));
    expect(heading()).toBe('مركز مراقبة العمليات');

    await i18n.setLanguage('en');
    expect([i18n.language(), i18n.direction(), root.lang, root.dir]).toEqual([
      'en',
      'ltr',
      'en',
      'ltr',
    ]);
    expect(heading()).toBe('Operations Monitoring Center');
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');

    await i18n.setLanguage('ar');
    expect([root.lang, root.dir]).toEqual(['ar', 'rtl']);
    expect(heading()).toBe('مركز مراقبة العمليات');
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe('ar');
  });

  it('falls back to Arabic for unknown codes and persists it, like legacy setLang', async () => {
    const storage = stored('en');
    const { i18n } = await start(storage);
    await expect(i18n.setLanguage('de')).resolves.toBe('ar');
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe('ar');
  });

  it('only shows the selected language: unknown keys stay keys, never the other language', async () => {
    const { i18n } = await start(stored('en'));
    expect(i18n.translate('no.such.key')).toBe('no.such.key');
  });
});

describe('LanguageService with asynchronous loading', () => {
  class DeferredLoader implements TranslateLoader {
    readonly pending = new Map<string, Subject<TranslationObject>>();
    getTranslation(lang: string): Observable<TranslationObject> {
      const subject = new Subject<TranslationObject>();
      this.pending.set(lang, subject);
      return subject;
    }
    resolve(lang: 'ar' | 'en'): void {
      const subject = this.pending.get(lang)!;
      subject.next(TABLES[lang]);
      subject.complete();
    }
  }

  function setup() {
    const loader = new DeferredLoader();
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({ loader: provideTranslateLoader(() => loader) }),
        { provide: LANGUAGE_STORAGE, useValue: new MemoryLanguageStorage() },
      ],
    });
    return { loader, i18n: TestBed.inject(LanguageService), root: document.documentElement };
  }

  it('keeps the previous language until the new translations have loaded', async () => {
    const { loader, i18n, root } = setup();
    const init = i18n.initialize();
    loader.resolve('ar');
    await init;

    const switching = i18n.setLanguage('en');
    expect(i18n.language()).toBe('ar');
    expect(root.dir).toBe('rtl');
    expect(i18n.translate('app.title')).toBe('مركز مراقبة العمليات');

    loader.resolve('en');
    await switching;
    expect(i18n.language()).toBe('en');
    expect(root.dir).toBe('ltr');
  });

  it('applies only the last requested language when switches overlap', async () => {
    const { loader, i18n, root } = setup();
    const init = i18n.initialize();
    loader.resolve('ar');
    await init;

    const toEnglish = i18n.setLanguage('en');
    const backToArabic = i18n.setLanguage('ar');
    await backToArabic;
    loader.resolve('en');
    await toEnglish;

    expect(i18n.language()).toBe('ar');
    expect(root.dir).toBe('rtl');
    expect(i18n.translate('app.title')).toBe('مركز مراقبة العمليات');
  });
});
