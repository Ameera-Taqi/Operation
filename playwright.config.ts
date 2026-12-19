import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env['OMC_E2E_PORT'] ?? 4200);
const baseURL = `http://localhost:${port}`;

/**
 * Browser resolution (no download required when one of these is available):
 * - PLAYWRIGHT_BROWSERS_PATH: standard Playwright variable pointing at an existing browser cache
 *   containing a build compatible with the pinned @playwright/test version.
 * - OMC_E2E_CHANNEL=chrome: use the locally installed Google Chrome instead of a Playwright build.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: process.env['OMC_E2E_CHANNEL'] || undefined },
    },
  ],
  webServer: {
    command: `npm run start -- --port ${port}`,
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
