import { ApplicationInitStatus } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import ar from '../../../public/assets/i18n/ar.json';
import en from '../../../public/assets/i18n/en.json';
import { ASSETS } from '../core/domain';
import { LANGUAGE_STORAGE_KEY } from '../core/i18n';
import { MemoryLanguageStorage, provideI18nTesting } from '../core/i18n/testing';
import { provideMonitoring } from '../core/providers';
import { SeededSimulation } from '../core/providers/testing';
import { IntegrationHarness } from './integration-harness';

describe('IntegrationHarness (temporary M3 integration check)', () => {
  let fixture: ComponentFixture<IntegrationHarness>;
  let storage: MemoryLanguageStorage;
  const el = (testId: string) =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-testid="${testId}"]`)!;
  const all = (testId: string) => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
      `[data-testid="${testId}"]`,
    ),
  ];
  const text = (testId: string) => el(testId).textContent!.trim();

  beforeEach(async () => {
    storage = new MemoryLanguageStorage();
    TestBed.configureTestingModule({
      imports: [IntegrationHarness],
      providers: [
        provideI18nTesting({ ar, en }, storage),
        provideMonitoring(),
        new SeededSimulation(1, Date.UTC(2026, 11, 19, 20)).provide(),
      ],
    });
    await TestBed.inject(ApplicationInitStatus).donePromise;
    fixture = TestBed.createComponent(IntegrationHarness);
    await fixture.whenStable();
  });

  afterEach(() => {
    document.documentElement.removeAttribute('lang');
    document.documentElement.removeAttribute('dir');
  });

  it('renders the initial monitoring state in Arabic', () => {
    expect(text('total-systems')).toBe('142');
    expect(text('sim-badge')).toBe(ar['sim.badge']);
    expect(all('alert')).toHaveLength(4);
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('updates derived state when the scenario changes', async () => {
    const select = el('scenario-select') as HTMLSelectElement;
    select.value = 'dbOutage';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(text('kpi-response')).toContain('890');
    expect(el('kpi-response').dataset['status']).toBe('critical');
    expect(all('alert')[0]!.dataset['alertId']).toBe('scn-db');
  });

  it('selects assets and focuses incidents', async () => {
    all('asset')[0]!.click();
    await fixture.whenStable();
    expect(el('selection').dataset['selected']).toBe(ASSETS[0]!.id);
    expect(text('selection')).toBe(ar[ASSETS[0]!.labelKey as keyof typeof ar]);
    expect(el('panel').dataset['panel']).toBe('asset');

    const alert = all('alert')[0]!;
    alert.click();
    await fixture.whenStable();
    expect(alert.getAttribute('aria-pressed')).toBe('true');
    expect(el('focus').dataset['alertId']).toBe(alert.dataset['alertId']);
    expect(el('panel').dataset['panel']).toBe('incident');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(el('focus')).toBeNull();
    expect(el('panel').dataset['panel']).toBeUndefined();
  });

  it('switches language and direction, persisting the choice', async () => {
    el('lang-en').click();
    await fixture.whenStable();
    expect(text('sim-badge')).toBe(en['sim.badge']);
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    expect(/[\u0600-\u06FF]/.test(el('scenario-select').textContent!)).toBe(false);
  });
});
