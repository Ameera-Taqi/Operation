import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import ar from '../../public/assets/i18n/ar.json';
import en from '../../public/assets/i18n/en.json';
import { App } from './app';
import { LANGUAGE_STORAGE_KEY } from './core/i18n';
import { MemoryLanguageStorage, provideI18nTesting } from './core/i18n/testing';
import { provideMonitoring } from './core/providers';
import { stubCanvasContext } from './shared/charts/testing';

describe('App', () => {
  let restoreCanvas: () => void;
  beforeAll(() => (restoreCanvas = stubCanvasContext()));
  afterAll(() => restoreCanvas());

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

  it('should render the dashboard', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Operations Monitoring Center');
    expect(compiled.querySelector('omc-dashboard-page')).not.toBeNull();
    expect(compiled.querySelector('[data-testid="viz-stage"]')).not.toBeNull();
    fixture.destroy();
  });

  it('should run without zone.js', () => {
    expect((globalThis as { Zone?: unknown }).Zone).toBeUndefined();
  });
});
