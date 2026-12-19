import { EnvironmentProviders, Provider, inject, provideAppInitializer } from '@angular/core';
import {
  TranslateLoader,
  TranslationObject,
  provideTranslateLoader,
  provideTranslateService,
} from '@ngx-translate/core';
import { Observable, of } from 'rxjs';

import { LANGUAGE_STORAGE, LanguageStorage } from './language';
import { LanguageService } from './language.service';

/** In-memory `Storage` stand-in for tests. */
export class MemoryLanguageStorage implements LanguageStorage {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

class StaticTranslateLoader implements TranslateLoader {
  constructor(private readonly tables: Readonly<Record<string, TranslationObject>>) {}

  getTranslation(lang: string): Observable<TranslationObject> {
    return of(this.tables[lang] ?? {});
  }
}

/** I18n providers for unit tests: synchronous in-memory translations and storage. */
export function provideI18nTesting(
  tables: Readonly<Record<string, TranslationObject>>,
  storage: LanguageStorage | null = new MemoryLanguageStorage(),
  { initialize = true }: { initialize?: boolean } = {},
): (Provider | EnvironmentProviders)[] {
  return [
    provideTranslateService({
      loader: provideTranslateLoader(() => new StaticTranslateLoader(tables)),
    }),
    { provide: LANGUAGE_STORAGE, useValue: storage },
    ...(initialize ? [provideAppInitializer(() => inject(LanguageService).initialize())] : []),
  ];
}
