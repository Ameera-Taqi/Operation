import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import ar from '../../public/assets/i18n/ar.json';
import en from '../../public/assets/i18n/en.json';
import { App } from './app';
import { LANGUAGE_STORAGE_KEY } from './core/i18n';
import { MemoryLanguageStorage, provideI18nTesting } from './core/i18n/testing';
import { provideMonitoring } from './core/providers';

describe('App', () => {
  beforeEach(async () => {
    const storage = new MemoryLanguageStorage();
    storage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideI18nTesting({ ar, en }, storage), provideMonitoring()],
    }).compileComponents();
    await TestBed.inject(ApplicationInitStatus).donePromise;
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the neutral foundation placeholder', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Operations Monitoring Center');
    expect(compiled.querySelector('[data-testid="foundation-notice"]')?.textContent).toContain(
      'not the approved dashboard design',
    );
  });

  it('should run without zone.js', () => {
    expect((globalThis as { Zone?: unknown }).Zone).toBeUndefined();
  });
});
