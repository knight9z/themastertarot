// Phần dùng chung của E2E: media giả cho https://media.test, gọi API quản trị từ test.
import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const MEDIA_DIR = new URL('./fixtures/media/', import.meta.url);
export const SAMPLE_JPEG = readFileSync(new URL('sample.jpg', MEDIA_DIR));
const SAMPLE_MP3 = readFileSync(new URL('sample.mp3', MEDIA_DIR));

/**
 * Mọi trang của context: URL dưới `https://media.test/` (MEDIA_BASE_URL của E2E) nhận file mẫu theo
 * tiền tố khoá R2: `images/` → JPEG, `audio/` → MP3. Không request nào ra mạng thật.
 */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route('https://media.test/**', (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname.startsWith('/images/')) {
        return route.fulfill({ contentType: 'image/jpeg', body: SAMPLE_JPEG });
      }
      if (pathname.startsWith('/audio/')) {
        return route.fulfill({ contentType: 'audio/mpeg', body: SAMPLE_MP3 });
      }
      return route.fulfill({ status: 404 });
    });
    await use(context);
  },
});

export { expect };

/** Chữ không trùng giữa các lần chạy và giữa hai project. */
export function unique(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Gọi API quản trị như trình duyệt (dev bỏ JWT nhờ DEV_ADMIN_EMAIL): POST/PUT/DELETE cần `Origin`
 * cùng origin (api-specification.md mục 3.6).
 */
export async function adminApi(
  request: APIRequestContext,
  baseURL: string,
  method: 'POST' | 'PUT' | 'DELETE',
  path: string,
  data: unknown,
): Promise<unknown> {
  const response = await request.fetch(path, {
    method,
    data,
    headers: { Origin: new URL(baseURL).origin },
  });
  expect(response.ok(), `${method} ${path} → ${response.status()}`).toBe(true);
  return response.status() === 204 ? null : response.json();
}

/**
 * Mở trang quản trị và chờ mọi island hydrate xong (Astro bỏ thuộc tính `ssr` của `<astro-island>`
 * sau khi hydrate; mọi island quản trị là `client:load`). Bấm trước lúc đó thì nút chưa có handler.
 */
export async function openAdmin(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(page.locator('astro-island')).not.toHaveCount(0);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

/** Lỗi console và lỗi trang (vd. CSP chặn script) của `page`, gom từ lúc gọi. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}
