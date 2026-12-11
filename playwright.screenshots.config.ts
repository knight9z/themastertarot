// Ảnh chụp điện thoại cho hướng dẫn sử dụng trang quản trị (T7.5): `npm run docs:screenshots`.
// Không chạy trong `npm run test:e2e` (playwright.config.ts chỉ đọc tests/e2e/).
// Dùng lại máy chủ `astro dev` của E2E (tests/e2e/start-server.mjs): **xoá D1 local**
// (`.wrangler/state/v3/d1`) rồi dựng lại từ migration và tests/e2e/fixtures/seed-e2e.sql (dữ liệu
// giả), đọc `.dev.vars.e2e`, không đụng `.dev.vars`. Không cần bản build. Không lệnh nào có `--remote`.
import { defineConfig, devices } from '@playwright/test';
import { DEV_PORT, DEV_URL } from './tests/e2e/servers';

export default defineConfig({
  testDir: 'tests/screenshots',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: DEV_URL,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
  },
  // Khung hình điện thoại như E2E (390 × 844). Chụp ở tỉ lệ CSS (1x) để ảnh nhỏ.
  projects: [
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: {
    command: 'node tests/e2e/start-server.mjs',
    wait: { stdout: /E2E: astro dev sẵn sàng/ },
    env: { E2E_PORT: String(DEV_PORT) },
    reuseExistingServer: false,
    timeout: 180_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
  },
});
