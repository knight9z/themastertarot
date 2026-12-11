// E2E trên trình duyệt thật, khung hình điện thoại (T6.2, D-02; system-architecture.md mục 10).
// `npm run test:e2e`. Hai máy chủ, khởi động lần lượt theo thứ tự trong `webServer`:
// - tests/e2e/start-build-server.mjs: build rồi chạy Worker đã build bằng `wrangler dev` (D1 local
//   riêng, Access giả trên máy), chỉ cho csp.spec.ts (header CSP production). Chạy trước: `astro build`
//   ghi lại `.astro/` làm `astro dev` đang chạy tối ưu lại phụ thuộc và khởi động lại giữa chừng.
// - tests/e2e/start-server.mjs: dựng lại D1 local, nạp seed-e2e.sql, chạy `astro dev` với biến E2E
//   rồi làm nóng (Vite tối ưu phụ thuộc ở lần mở trang đầu).
// Một worker, chạy tuần tự: hai project dùng chung dữ liệu, test đổi dữ liệu dùng chữ duy nhất hoặc
// so số lượng tương đối.
import { defineConfig, devices } from '@playwright/test';
import { BUILD_PORT, BUILD_URL, DEV_PORT, DEV_URL, JWKS_PORT } from './tests/e2e/servers';

/** Khung hình điện thoại 390 × 844 (mobile-first). */
const viewport = { width: 390, height: 844 };
const ports = {
  E2E_PORT: String(DEV_PORT),
  E2E_BUILD_PORT: String(BUILD_PORT),
  E2E_JWKS_PORT: String(JWKS_PORT),
};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // Trên CI thêm reporter `github`: test lỗi thành annotation của job, đọc được mà không cần tải log.
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: DEV_URL,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'], viewport } },
    { name: 'mobile-webkit', use: { ...devices['iPhone 13'], viewport } },
  ],
  webServer: [
    {
      command: 'node tests/e2e/start-build-server.mjs',
      url: `${BUILD_URL}/api/health`,
      env: ports,
      reuseExistingServer: false,
      timeout: 180_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
    {
      command: 'node tests/e2e/start-server.mjs',
      // Script in dòng này sau khi đã làm nóng `astro dev` (xem tests/e2e/start-server.mjs).
      wait: { stdout: /E2E: astro dev sẵn sàng/ },
      env: ports,
      reuseExistingServer: false,
      timeout: 180_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
  ],
});
