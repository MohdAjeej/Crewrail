import { defineConfig, devices } from '@playwright/test';

/**
 * E2E runs against the Vite dev server in mock mode (MSW synthetic data).
 * Uses the locally installed Google Chrome (channel: 'chrome') so no browser download is needed.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5174',
    channel: 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome' }, testIgnore: /mobile/ },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: 'chrome' }, testMatch: /mobile/ },
  ],
  webServer: process.env.E2E_SERVER_MANAGED === 'true' ? undefined : {
    command: 'node ./node_modules/vite/bin/vite.js --configLoader runner --host 127.0.0.1 --port 5174 --strictPort --mode e2e',
    url: 'http://127.0.0.1:5174',
    reuseExistingServer: false,
    timeout: 120_000,
    env: { VITE_API_MODE: 'mock', VITE_ENABLE_DEV_LOGIN: 'true', VITE_OPTIONAL_MODULES: 'motor-coach,rail-safety,regulatory,training,workforce-groups,analytics' },
  },
});
