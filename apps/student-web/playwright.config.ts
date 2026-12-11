import { defineConfig, devices } from '@playwright/test';

/**
 * E2E cơ bản cho trang công khai (không cần backend).
 * Chạy: npm run build && npx playwright install chromium && npm run test:e2e
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3200',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: 'npm run start',
        url: 'http://localhost:3200',
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
