import { defineConfig, devices } from '@playwright/test';

/**
 * E2E + screenshot regression cho trang công khai/chưa đăng nhập (không cần backend).
 * Chạy: npm run build && npx playwright install chromium && npm run test:e2e
 * Cập nhật baseline: npx playwright test --update-snapshots
 * Máy đã có sẵn Chromium hệ thống thì trỏ PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
 * tới binary đó để khỏi tải browser của Playwright.
 */
const chromiumExecutablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Baseline PNG ổn định theo platform/project, không phụ thuộc tên file test.
  snapshotPathTemplate: 'e2e/__screenshots__/{platform}/{projectName}/{arg}{ext}',
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      // Dung sai nhỏ cho khác biệt render font/AA giữa các lần chạy cùng máy.
      maxDiffPixelRatio: 0.01,
    },
  },
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3200',
    trace: 'on-first-retry',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    launchOptions: chromiumExecutablePath
      ? { executablePath: chromiumExecutablePath }
      : undefined,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: 'npm run start',
        url: 'http://localhost:3200',
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
