import { ApplicationRef, DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { InterpolationParameters, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';

import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  LANGUAGE_STORAGE,
  LANGUAGE_STORAGE_KEY,
  LanguageCode,
  isLanguageCode,
} from './language';

/**
 * The single active display language. The language signal changes only after the translations
 * of the new language are loaded, so the interface never shows a mix of languages, and the
 * document `lang`, `dir` and title change in the same step.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translations = inject(TranslateService);
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly storage = inject(LANGUAGE_STORAGE);
  private readonly appRef = inject(ApplicationRef);
  private readonly current = signal<LanguageCode>(DEFAULT_LANGUAGE);
  private request = 0;

  readonly language = this.current.asReadonly();
  readonly direction = computed(() => LANGUAGES[this.current()].dir);
  readonly locale = computed(() => LANGUAGES[this.current()].locale);

  /** Restores the persisted language (default Arabic). Runs as an app initializer. */
  initialize(): Promise<LanguageCode> {
    return this.activate(this.readStored() ?? DEFAULT_LANGUAGE, false);
  }

  /** Switches language; unknown codes fall back to Arabic. The choice is persisted. */
  setLanguage(lang: string): Promise<LanguageCode> {
    const next = isLanguageCode(lang) ? lang : DEFAULT_LANGUAGE;
    this.persist(next);
    return this.activate(next, true);
  }

  /** Text in the active language; reactive when read inside templates or `computed`. */
  translate(key: string, params?: InterpolationParameters): string {
    return this.translations.instant(key, params, this.current()) as string;
  }

  /**
   * When switching at run time, the views are re-rendered synchronously before `lang`/`dir`
   * change, so the browser never paints the new direction with the old text (or vice versa).
   */
  private async activate(lang: LanguageCode, rendered: boolean): Promise<LanguageCode> {
    const request = ++this.request;
    await firstValueFrom(this.translations.use(lang));
    if (request !== this.request) return this.current();
    this.current.set(lang);
    if (rendered) this.appRef.tick();
    this.applyToDocument(lang);
    return lang;
  }

  private applyToDocument(lang: LanguageCode): void {
    const root = this.document.documentElement;
    root.lang = lang;
    root.dir = LANGUAGES[lang].dir;
    this.title.setTitle(this.translate('app.title'));
  }

  private readStored(): LanguageCode | null {
    try {
      const value = this.storage?.getItem(LANGUAGE_STORAGE_KEY);
      return isLanguageCode(value) ? value : null;
    } catch {
      return null;
    }
  }

  private persist(lang: LanguageCode): void {
    try {
      this.storage?.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      /* storage unavailable (private mode): the language still applies for this session */
    }
  }
}
