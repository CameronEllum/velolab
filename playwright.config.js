import { defineConfig } from '@playwright/test';

// On Windows the locally installed Microsoft Edge is used by default, so no
// browser download is needed for `npm run test:e2e`. Other platforms (or CI)
// can set PW_CHANNEL or run `npx playwright install chromium`.
const channel = process.env.PW_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined);

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  outputDir: 'test-results',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    channel,
    headless: true,
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: !process.env.CI,
      timeout: 60000,
    },
    {
      command: 'node scripts/serve-dist.mjs --port 4174 --base /bike-repair-app/',
      url: 'http://127.0.0.1:4174/bike-repair-app/',
      reuseExistingServer: !process.env.CI,
      timeout: 60000,
    },
  ],
});
