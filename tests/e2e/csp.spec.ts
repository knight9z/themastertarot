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

  // Review toàn nhánh #103: script của AuditLog nằm dưới src/components/admin/ nên đi qua bộ biến đổi
  // JSX của Preact; generic TypeScript (`querySelectorAll<…>(…)`) thành phép so sánh, script ném lỗi
  // và nút "Chép lại nội dung cũ" không bao giờ hiện. Kiểm trên bản build: nút hiện, bấm thì chép
  // đúng nội dung cũ và Snackbar báo.
  test('Nhật ký thay đổi: nút "Chép lại nội dung cũ" hiện và chép nội dung cũ', async ({
    browserName,
    context,
    page,
  }) => {
    await context.setExtraHTTPHeaders({ 'Cf-Access-Jwt-Assertion': accessJwt() });
    // Playwright chỉ cấp quyền clipboard cho Chromium; WebKit báo "Unknown permission". Trên WebKit
    // ghi lại chữ được chép qua navigator.clipboard.writeText (hàm mà copyText gọi) để đọc lại.
    if (browserName === 'chromium') {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    } else {
      await context.addInitScript(() => {
        const store = window as unknown as { __copied?: string };
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (text: string) => {
              store.__copied = text;
            },
            readText: async () => store.__copied ?? '',
          },
        });
      });
    }
    const errors = collectErrors(page);

    await page.goto('/admin/readers/meo');
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
    const bio = page.locator('#f-short_bio-vi');
    const old = await bio.inputValue();
    await bio.fill(unique('Kiểm chép nội dung cũ.'));
    await page.locator('#form-save').click();
    await expect(page.getByText('Đã lưu. Nội dung đã lên website.')).toBeVisible();

    await page.goto('/admin/history');
    const row = page.locator('li.log').first();
    await row.locator('summary').click();
    const copy = row.getByRole('button', { name: /^Chép lại nội dung cũ của Mô tả ngắn \(Mèo, / });
    await expect(copy).toBeVisible();
    await copy.click();
    await expect(page.getByText('Đã chép nội dung cũ của Mô tả ngắn.')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(old);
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
