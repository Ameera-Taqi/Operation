import { EnvironmentProviders, Provider, inject, provideAppInitializer } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';

import { LanguageService } from './language.service';

/**
 * Translations are loaded per language from `public/assets/i18n/<lang>.json` (only the active
 * language is fetched). The app initializer restores the persisted language before the first
 * render. There is no cross-language fallback: both files carry every key, so a missing key
 * shows the key rather than text in the other language. Requires `provideHttpClient()`.
 */
export function provideI18n(): (Provider | EnvironmentProviders)[] {
  return [
    provideTranslateService({
      loader: provideTranslateHttpLoader({ prefix: 'assets/i18n/', suffix: '.json' }),
    }),
    provideAppInitializer(() => inject(LanguageService).initialize()),
  ];
}
