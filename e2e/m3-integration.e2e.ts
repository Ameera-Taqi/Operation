import { Page, expect, test } from '@playwright/test';

interface LangRecord {
  lang: string;
  dir: string;
  hasBody: boolean;
  appText: string;
  foreignScript: boolean;
  rawKey: boolean;
}

/**
 * Records the document language, direction and rendered text on every DOM mutation from the very
 * start of page load. Text inside elements that declare another language (the language switcher)
 * is excluded from the mixed-language check.
 */
async function recordLanguage(page: Page, storedLang?: 'ar' | 'en'): Promise<void> {
  await page.addInitScript((lang) => {
    if (lang && !sessionStorage.getItem('omc.e2e.seeded')) {
      localStorage.setItem('omc.lang', lang);
      sessionStorage.setItem('omc.e2e.seeded', '1');
    }
    const log: LangRecord[] = [];
    (window as unknown as { __langLog: LangRecord[] }).__langLog = log;
    const record = () => {
      const root = document.documentElement;
      if (!root) return;
      const app = document.querySelector('omc-root');
      let appText = '';
      if (app) {
        const walker = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const declared = node.parentElement?.closest('[lang]');
          if (declared && declared !== root && declared.getAttribute('lang') !== root.lang)
            continue;
          appText += `${node.textContent} `;
        }
      }
      log.push({
        lang: root.lang,
        dir: root.dir,
        hasBody: !!document.body,
        appText: appText.trim(),
        foreignScript: root.lang === 'en' && /[\u0600-\u06FF]/.test(appText),
        rawKey:
          /\b(?:app|nav|health|scenario|alert|viz|kpi|sim|harness|details|incident|stats)\.[a-zA-Z]/.test(
            appText,
          ),
      });
    };
    new MutationObserver(record).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
  }, storedLang);
}

const languageLog = (page: Page) =>
  page.evaluate(() => (window as unknown as { __langLog: LangRecord[] }).__langLog);

test.describe('M3 integration (temporary harness)', () => {
  test('starts in Arabic, right-to-left, with the simulated provider state', async ({ page }) => {
    await recordLanguage(page);
    await page.goto('/');
    await expect(page.getByTestId('total-systems')).toHaveText('142');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page).toHaveTitle('مركز مراقبة العمليات');
    await expect(page.locator('omc-root h1')).toHaveText('مركز مراقبة العمليات');

    const log = await languageLog(page);
    expect(log.filter((r) => r.hasBody).every((r) => r.lang === 'ar' && r.dir === 'rtl')).toBe(
      true,
    );
    expect(log.some((r) => r.rawKey)).toBe(false);
  });

  test('applies a stored English preference before first paint without a language flash', async ({
    page,
  }) => {
    await recordLanguage(page, 'en');
    await page.goto('/');
    await expect(page.locator('omc-root h1')).toHaveText('Operations Monitoring Center');
    await expect(page).toHaveTitle('Operations Monitoring Center');

    const log = await languageLog(page);
    const painted = log.filter((r) => r.hasBody);
    expect(painted.length).toBeGreaterThan(0);
    expect(painted.every((r) => r.lang === 'en' && r.dir === 'ltr')).toBe(true);
    expect(log.some((r) => r.foreignScript)).toBe(false);
    expect(log.some((r) => r.rawKey)).toBe(false);
  });

  test('switches language and direction, and keeps the choice after reload', async ({ page }) => {
    await recordLanguage(page);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    await page.getByTestId('lang-en').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('omc-root h1')).toHaveText('Operations Monitoring Center');
    expect(await page.evaluate(() => localStorage.getItem('omc.lang'))).toBe('en');
    expect((await languageLog(page)).some((r) => r.foreignScript || r.rawKey)).toBe(false);

    await page.reload();
    await expect(page.locator('omc-root h1')).toHaveText('Operations Monitoring Center');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    const afterReload = (await languageLog(page)).filter((r) => r.hasBody);
    expect(afterReload.every((r) => r.lang === 'en' && r.dir === 'ltr')).toBe(true);

    await page.getByTestId('lang-ar').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('omc-root h1')).toHaveText('مركز مراقبة العمليات');
  });

  test('switches scenarios, selects assets and focuses incidents', async ({ page }) => {
    await recordLanguage(page, 'en');
    await page.goto('/');
    await expect(page.getByTestId('sim-badge')).toBeVisible();

    await page.getByTestId('scenario-select').selectOption('dbOutage');
    await expect(page.getByTestId('kpi-response')).toContainText('890');
    await expect(page.getByTestId('kpi-response')).toHaveAttribute('data-status', 'critical');
    await expect(page.getByTestId('alert').first()).toHaveAttribute('data-alert-id', 'scn-db');

    await page.locator('[data-testid="asset"][data-asset-id="databases"]').click();
    await expect(page.getByTestId('selection')).toHaveAttribute('data-selected', 'databases');
    await expect(page.getByTestId('panel')).toHaveAttribute('data-panel', 'asset');

    const alert = page.getByTestId('alert').first();
    await alert.click();
    await expect(alert).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('focus')).toHaveAttribute('data-alert-id', 'scn-db');
    await expect(page.getByTestId('panel')).toHaveAttribute('data-panel', 'incident');

    await alert.click();
    await expect(page.getByTestId('focus')).toHaveCount(0);
    await alert.click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('focus')).toHaveCount(0);

    await page.getByTestId('scenario-select').selectOption('normal');
    await expect(page.getByTestId('kpi-response')).toHaveAttribute('data-status', 'healthy');
  });
});
