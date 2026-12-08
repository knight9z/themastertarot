// Header CSP production trên trình duyệt thật (T6.2; T5.7, F24): Worker đã build chạy bằng `wrangler dev`
// (tests/e2e/start-build-server.mjs). `astro dev` nới `script-src` nên không thấy lỗi CSP; ở đây
// `script-src` chỉ có 'self' và hash của Astro. Đăng nhập quản trị bằng JWT Access ký trên máy.
import { readFileSync } from 'node:fs';
import { BUILD_URL } from './servers';
import { collectErrors, expect, test, unique } from './support';

const ADMIN_PAGES = [
  '/admin',
  '/admin/readers/meo',
  '/admin/packages/tarot-basic',
  '/admin/blessings',
  '/admin/topics',
  '/admin/catalog',
  '/admin/media',
  '/admin/settings',
];
const PUBLIC_PAGES = ['/', '/ve-chung-toi', '/huong-dan-trai-bai', '/thong-diep-vu-tru'];

const accessJwt = () =>
  readFileSync(new URL('../../.wrangler/e2e-build/access-jwt', import.meta.url), 'utf8');

test.describe('CSP production (bản build)', () => {
  test.use({ baseURL: BUILD_URL });

  test('island quản trị hydrate, console không có lỗi', async ({ context, page }) => {
    await context.setExtraHTTPHeaders({ 'Cf-Access-Jwt-Assertion': accessJwt() });
    const errors = collectErrors(page);

    for (const path of ADMIN_PAGES) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      const scriptSrc = /(?:^|;)\s*script-src ([^;]*)/.exec(
        response?.headers()['content-security-policy'] ?? '',
      )?.[1];
      expect(scriptSrc, path).toMatch(/'sha256-/);
      expect(scriptSrc, path).not.toContain("'unsafe-inline'");
      await expect(page.locator('astro-island')).not.toHaveCount(0);
      await expect(page.locator('astro-island[ssr]'), path).toHaveCount(0);
    }

    // Island chạy thật: gõ vào form thì thanh lưu đổi trạng thái.
    await page.goto('/admin/readers/meo');
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
    await page.locator('#f-short_bio-vi').fill(unique('Kiểm hydrate dưới CSP.'));
    await expect(page.getByText('Có thay đổi chưa lưu')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('trang công khai: script chạy, console không có lỗi', async ({ page }) => {
    const errors = collectErrors(page);
    for (const path of PUBLIC_PAGES) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await page.waitForLoadState('networkidle');
    }
    // Script thông điệp vũ trụ đã chạy (gọi API, hiện thông điệp).
    await expect(page.locator('.bcard')).toHaveAttribute('data-state', 'ready');
    expect(errors).toEqual([]);
  });
});
