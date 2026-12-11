// Chụp ảnh điện thoại cho docs/operations/admin-guide.md (T7.5): `npm run docs:screenshots`.
// Chạy trên `astro dev` của E2E với dữ liệu giả tests/e2e/fixtures/seed-e2e.sql (người dùng
// e2e-owner@example.test, không email hay dữ liệu thật). `astro dev` bỏ đăng nhập Access nhờ
// DEV_ADMIN_EMAIL, nên màn hình đăng nhập Access không chụp được ở đây (bổ sung sau T7.1a).
// Đường dẫn ghi ảnh và thư mục chạy wrangler tính từ vị trí file này, không phụ thuộc thư mục hiện tại.
// Đổi vai trò người dùng giữa các ảnh bằng `wrangler d1 execute --local` lên chính D1 local mà
// máy chủ đang đọc. Các bước chạy tuần tự, theo thứ tự của hướng dẫn.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { Locator, Page } from '@playwright/test';
import { expect, openAdmin, SAMPLE_JPEG, test } from '../e2e/support';
import { SHOTS } from './shots';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = fileURLToPath(new URL('../../docs/operations/images/', import.meta.url));
const EMAIL = 'e2e-owner@example.test';

test.describe.configure({ mode: 'serial' });

/** Chạy một câu SQL trên D1 local (cùng chỗ `npm run db:migrate:local` ghi). */
function sqlLocal(sql: string): void {
  const result = spawnSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'DB', '--local', '--command', sql],
    {
      cwd: ROOT,
      env: { ...process.env, WRANGLER_LOG: 'error' },
      stdio: ['ignore', 'ignore', 'inherit'],
    },
  );
  if (result.status !== 0) throw new Error(`wrangler d1 execute thất bại: ${sql}`);
}

/** Tài khoản e2e thành Reader gắn với hồ sơ Mèo (như Reader thật), hoặc trở lại chủ dự án. */
function actAs(role: 'reader' | 'owner'): void {
  sqlLocal(
    role === 'reader'
      ? `UPDATE admin_users SET role = 'reader', reader_id = 'meo', display_name = 'Mèo', is_active = 1 WHERE email = '${EMAIL}'`
      : `UPDATE admin_users SET role = 'owner', reader_id = NULL, display_name = 'Chủ dự án E2E', is_active = 1 WHERE email = '${EMAIL}'`,
  );
}

const shotOptions = { scale: 'css', animations: 'disabled', caret: 'hide' } as const;

/**
 * Tắt lớp tô sáng khi chạm của trình duyệt điện thoại ngay từ lúc tải trang: tô sáng vẽ lúc chạm
 * (vd. chạm công tắc làm hộp thoại hiện ra đúng chỗ đó), thêm CSS sau khi chạm không xoá được.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent =
        '*, *::before, *::after { -webkit-tap-highlight-color: transparent !important; }';
      document.head.appendChild(style);
    });
  });
});

/** Trước mỗi ảnh: bỏ vùng chữ đang chọn và bỏ focus (viền focus của nút vừa bấm). */
async function settle(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.getSelection()?.removeAllRanges();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
}

/** Ảnh cả khung hình điện thoại. */
async function shootPage(page: Page, name: string): Promise<void> {
  await settle(page);
  await page.screenshot({ ...shotOptions, path: `${OUT}${name}` });
}

/**
 * Ảnh cả khung hình, cuộn để `locator` nằm ngay dưới thanh đầu trang (dùng cho khối cao hơn màn hình:
 * ảnh của riêng phần tử sẽ dính thanh đầu trang và thanh Lưu đè lên).
 */
async function shootFrom(page: Page, locator: Locator, name: string): Promise<void> {
  await locator.evaluate((el) => {
    el.scrollIntoView({ block: 'start', behavior: 'instant' });
    window.scrollBy({ top: -72, behavior: 'instant' });
  });
  await shootPage(page, name);
}

/** Ảnh một phần tử vừa một màn hình (một khối của form). */
async function shootElement(page: Page, locator: Locator, name: string): Promise<void> {
  await locator.scrollIntoViewIfNeeded();
  await settle(page);
  await locator.screenshot({ ...shotOptions, path: `${OUT}${name}` });
}

const panel = (page: Page, title: string) =>
  page
    .locator('section.panel')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) });

test.afterAll(() => actAs('owner'));

test('Chủ dự án: Cài đặt chung, link Google Form', async ({ page }) => {
  actAs('owner');
  await openAdmin(page, '/admin/settings');
  await shootElement(page, panel(page, 'Đặt lịch'), SHOTS.settings);
});

test('Reader: trang đầu và menu', async ({ page }) => {
  actAs('reader');
  await openAdmin(page, '/admin');
  await expect(page.getByRole('heading', { name: 'Chào Mèo' })).toBeVisible();
  await shootPage(page, SHOTS.home);

  await page.getByRole('button', { name: 'Menu' }).tap();
  await expect(page.getByRole('button', { name: 'Đóng' })).toBeVisible();
  await shootPage(page, SHOTS.menu);
});

test('Reader: sửa hồ sơ, đổi ảnh đại diện, lưu', async ({ page }) => {
  actAs('reader');
  await openAdmin(page, '/admin/readers/meo');
  await shootElement(page, panel(page, 'Hiển thị trên website'), SHOTS.visible);

  const thumbnail = panel(page, 'Ảnh đại diện');
  await shootElement(page, thumbnail, SHOTS.thumbnail);

  const chooser = page.waitForEvent('filechooser');
  await thumbnail.getByRole('button', { name: 'Tải file khác cho ảnh đại diện' }).tap();
  await (
    await chooser
  ).setFiles({ name: 'anh-moi.jpg', mimeType: 'image/jpeg', buffer: SAMPLE_JPEG });
  await expect(thumbnail.getByText('Ảnh mới sẽ lên website khi bạn bấm Lưu.')).toBeVisible();
  await expect(page.getByText('Có thay đổi chưa lưu')).toBeVisible();
  await shootFrom(page, thumbnail, SHOTS.uploaded);

  await page.locator('#form-save').tap();
  await expect(page.getByText('Đã lưu. Nội dung đã lên website.')).toBeVisible();
  await page.getByText('Đã lưu. Nội dung đã lên website.').scrollIntoViewIfNeeded();
  await shootPage(page, SHOTS.saved);

  await shootFrom(page, panel(page, 'Audio'), SHOTS.audio);
});

test('Reader: tắt Hiện trên website hỏi lại, nhắc Google Form', async ({ page }) => {
  actAs('reader');
  await openAdmin(page, '/admin/readers/meo');
  await page.getByRole('switch', { name: 'Hiện trên website' }).tap();
  const dialog = page.getByRole('dialog', { name: 'Ẩn Mèo khỏi website?' });
  await expect(dialog).toBeVisible();
  await shootPage(page, SHOTS.hide);
  await dialog.getByRole('button', { name: 'Giữ hiển thị' }).click();
});

test('Email chưa được cấp quyền hoặc đã bị tắt: trang chặn', async ({ page }) => {
  sqlLocal(`UPDATE admin_users SET is_active = 0 WHERE email = '${EMAIL}'`);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Tài khoản chưa được cấp quyền' })).toBeVisible();
  await shootPage(page, SHOTS.notAllowed);
});
