import { defineConfig, devices } from '@playwright/test';

// fixtureビルドと凍結モックを別originで配信し、試験データの混入を防ぐ。
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 30000,
  fullyParallel: false,
  workers: 2,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:4173/profile-terawataru/', trace: 'retain-on-failure', screenshot: 'only-on-failure', deviceScaleFactor: 1 },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], deviceScaleFactor: 1 } }],
  webServer: [
    { command: 'npm run preview:fixture', url: 'http://127.0.0.1:4173/profile-terawataru/', reuseExistingServer: false },
    { command: 'node scripts/serve-baseline.mjs', url: 'http://127.0.0.1:4174/baseline/atelier-04c6.html', reuseExistingServer: false },
  ],
});
