import { chromium, defineConfig } from '@playwright/test';

const baseURL = process.env['MB4_BASE_URL'];
const artifacts = process.env['MB4_RUN_DIR'];
if (
  !['http://web:8080', 'http://web-dev:5173'].includes(baseURL ?? '') ||
  !artifacts?.startsWith('.cache/messagebox-v4/MB4-')
) {
  throw new Error('Explicit synthetic web origin and project run directory required');
}

export default defineConfig({
  testDir: './test/browser',
  testMatch: [
    'media-delivery.spec.ts',
    'messagebox-harness.spec.ts',
    'ui-foundation.spec.ts',
    'contacts-json.spec.ts',
    'local-auth-navigation.spec.ts',
  ],
  outputDir: '../../' + artifacts + '/browser',
  retries: 0,
  workers: 1,
  forbidOnly: true,
  use: {
    baseURL,
    headless: true,
    launchOptions: { executablePath: chromium.executablePath(), chromiumSandbox: true },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
