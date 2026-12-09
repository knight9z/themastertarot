// E2E trang quản trị trên khung hình điện thoại (T6.2): island Preact trên trình duyệt thật (lưu,
// đụng độ 409 giữa hai tab, tải ảnh, focus). `astro dev` bỏ đăng nhập Access nhờ DEV_ADMIN_EMAIL
// (chủ dự án e2e-owner@example.test trong seed-e2e.sql); vai trò reader đã kiểm ở T5.17, T6.1.
import type { Page } from '@playwright/test';
import { expect, openAdmin, SAMPLE_JPEG, test, unique } from './support';

const saveButton = (page: Page) => page.locator('#form-save');
/** Ô "Mô tả ngắn" của form (id theo `fieldId`); thông báo 409 có thêm một ô chỉ đọc cùng nhãn. */
const shortBio = (page: Page) => page.locator('#f-short_bio-vi');

test.describe('Hồ sơ Reader (PG-12)', () => {
  test('UF-08, UF-09: sửa mô tả ngắn của Mèo → Lưu → "Đã lưu" → /ve-chung-toi hiện mô tả mới', async ({
    page,
  }) => {
    const bio = unique('Mèo trải bài bằng cả trái tim.');
    await openAdmin(page, '/admin/readers/meo');
    await shortBio(page).fill(bio);
    await expect(page.getByText('Có thay đổi chưa lưu')).toBeVisible();
    await saveButton(page).click();
    await expect(page.getByText('Đã lưu. Nội dung đã lên website.')).toBeVisible();
    await expect(page.getByText(/^Đã lưu lúc /)).toBeVisible();

    await page.goto('/ve-chung-toi');
    await expect(page.locator('#reader-meo .rcard-bio')).toHaveText(bio);
  });

  // Tìm thấy ở T6.2: nút Lưu từng là `disabled` thật nên lưu xong (form sạch) trình duyệt bỏ focus về
  // <body>. Nay SaveBar khoá bằng aria-disabled: focus ở lại nút, Enter/bấm lại không gửi gì.
  test('Bấm Lưu: lưu xong focus ở lại nút Lưu (aria-disabled, không disabled), bấm lại không gửi PUT', async ({
    page,
  }) => {
    await openAdmin(page, '/admin/readers/meo');
    await shortBio(page).fill(unique('Mèo trải bài chậm rãi.'));
    await saveButton(page).click();
    await expect(page.getByText('Đã lưu. Nội dung đã lên website.')).toBeVisible();
    await expect(saveButton(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(saveButton(page)).not.toHaveAttribute('disabled');
    await expect(saveButton(page)).toBeFocused();
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);

    // Điểm chờ của khẳng định "không có PUT": chờ tối đa 1 giây một request PUT; hết giờ mà không
    // có thì đạt (không khẳng định ngay sau cú bấm, lúc request có thể chưa kịp đi).
    const sentPut = page
      .waitForRequest((r) => r.method() === 'PUT', { timeout: 1_000 })
      .then(
        () => true,
        () => false,
      );
    await saveButton(page).press('Enter');
    // Playwright coi aria-disabled là "không bật" nên chờ mãi; force để bấm thật vào nút đang khoá.
    await saveButton(page).click({ force: true });
    await expect(saveButton(page)).toBeFocused();
    await expect(page.locator('.save-status')).toHaveText(/^Đã lưu lúc /);
    expect(await sentPut).toBe(false);
  });

  test('Enter trong ô nhập: lưu xong focus trở lại đúng ô đó (fieldset tắt lúc lưu)', async ({
    page,
  }) => {
    await openAdmin(page, '/admin/readers/meo');
    await shortBio(page).fill(unique('Mèo lắng nghe trước khi trải bài.'));
    const name = page.getByRole('textbox', { name: 'Tên hiển thị' });
    await name.focus();
    await name.press('Enter');
    await expect(page.getByText('Đã lưu. Nội dung đã lên website.')).toBeVisible();
    await expect(name).toBeFocused();
  });

  test('Review Focus 1: lưu ở hai tab → tab 2 báo 409, phần đã sửa ở ô chỉ đọc, Lưu tắt tới khi tải lại', async ({
    context,
  }) => {
    const first = await context.newPage();
    const second = await context.newPage();
    await openAdmin(first, '/admin/readers/meo');
    await openAdmin(second, '/admin/readers/meo');

    const savedFirst = unique('Bản lưu ở tab 1.');
    await shortBio(first).fill(savedFirst);
    await saveButton(first).click();
    await expect(first.getByText('Đã lưu. Nội dung đã lên website.')).toBeVisible();

    const draft = unique('Bản sửa ở tab 2.');
    await shortBio(second).fill(draft);
    await saveButton(second).click();
    const conflict = second.locator('.notice', { hasText: 'Nội dung này vừa được lưu ở nơi khác' });
    await expect(conflict).toBeVisible();
    await expect(conflict).toBeFocused();
    await expect(second.getByText('Chưa lưu: có bản mới hơn')).toBeVisible();
    const kept = conflict.getByRole('textbox');
    await expect(kept).toHaveValue(draft);
    await expect(kept).toHaveAttribute('readonly', '');
    await expect(saveButton(second)).toHaveAttribute('aria-disabled', 'true');
    // Sửa tiếp vẫn không lưu được: chỉ có đường "Tải lại bản mới nhất" (D-19).
    await shortBio(second).fill(unique('Sửa thêm sau đụng độ.'));
    await expect(saveButton(second)).toHaveAttribute('aria-disabled', 'true');

    await conflict.getByRole('button', { name: 'Tải lại bản mới nhất' }).click();
    await expect(shortBio(second)).toHaveValue(savedFirst);
    await expect(conflict).toBeHidden();
    await expect(second.getByText('Chưa có thay đổi')).toBeVisible();
  });

  test('Tải ảnh JPEG nhỏ: thanh tiến độ → ảnh mới hiện kèm lời nhắc bấm Lưu', async ({ page }) => {
    await openAdmin(page, '/admin/readers/meo');
    const picker = page.getByRole('group', { name: 'ảnh đại diện' });
    const filename = `${unique('anh-moi').replace(/\s+/g, '-')}.jpg`;

    // Giữ response tải lên cho tới khi đã thấy thanh tiến độ, để thanh không biến mất quá nhanh.
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/admin/media', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      await released;
      await route.continue();
    });

    const chooser = page.waitForEvent('filechooser');
    await picker.getByRole('button', { name: 'Tải file khác cho ảnh đại diện' }).click();
    await (await chooser).setFiles({ name: filename, mimeType: 'image/jpeg', buffer: SAMPLE_JPEG });

    const progress = picker.getByRole('progressbar', { name: new RegExp(filename) });
    await expect(progress).toBeVisible();
    release();
    await expect(progress).toBeHidden();
    await expect(picker.getByText(filename, { exact: true })).toBeVisible();
    await expect(picker.getByText('Ảnh mới sẽ lên website khi bạn bấm Lưu.')).toBeVisible();
    await expect(picker.locator('img')).toHaveAttribute('src', /^https:\/\/media\.test\/images\//);
    await expect(page.getByText('Có thay đổi chưa lưu')).toBeVisible();
  });
});

test('Thêm 3 thông điệp bằng "Thêm nhiều thông điệp một lúc" → danh sách tăng 3', async ({
  page,
}) => {
  await openAdmin(page, '/admin/blessings');
  const list = page.getByRole('list', { name: 'Danh sách thông điệp' });
  const before = await list.getByRole('listitem').count();

  const texts = [1, 2, 3].map((n) => unique(`Thông điệp hàng loạt ${n}.`));
  await page.getByText('Thêm nhiều thông điệp một lúc').click();
  await page.getByRole('textbox', { name: 'Dán các thông điệp' }).fill(texts.join('\n\n'));
  await expect(page.getByText('Sẽ thêm 3 thông điệp.')).toBeVisible();
  await page.getByRole('button', { name: 'Lưu 3 thông điệp' }).click();

  await expect(
    page.getByText('Đã lưu 3 thông điệp. Nội dung đã lên website.').first(),
  ).toBeVisible();
  await expect(list.getByRole('listitem')).toHaveCount(before + 3);
  for (const text of texts) await expect(list.getByText(text)).toBeVisible();
});

test('Chủ đề "Hẹn hò" không lưu được', async ({ page, request, baseURL }) => {
  await openAdmin(page, '/admin/topics');
  const list = page.getByRole('list', { name: 'Danh sách chủ đề' });
  const before = await list.getByRole('listitem').count();

  await page.getByRole('button', { name: 'Thêm chủ đề' }).click();
  const form = page.getByRole('form', { name: 'Thêm chủ đề' });
  const name = form.getByRole('textbox', { name: 'Tên chủ đề' });
  await name.fill('Hẹn hò');
  await expect(form.locator('.rule-title')).toHaveText('Nhóm không nhận xem về tình cảm');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(form.getByRole('button', { name: 'Thêm', exact: true })).toBeDisabled();

  // Gửi thẳng API (bỏ qua giao diện) cũng bị từ chối.
  const response = await request.post('/api/admin/topics', {
    data: { id: 'hen-ho', name: { vi: 'Hẹn hò' } },
    headers: { Origin: new URL(baseURL!).origin },
  });
  expect(response.status()).toBe(400);
  expect(JSON.stringify(await response.json())).toContain('romance_topic');

  await page.reload();
  await expect(list.getByRole('listitem')).toHaveCount(before);
  await expect(list.getByText('Hẹn hò')).toHaveCount(0);
});

test('Skip link quản trị cao ≥ 44 px khi nhận focus (DS-70; L-03 của test-report.md)', async ({
  page,
}) => {
  await openAdmin(page, '/admin');
  await page.keyboard.press('Tab');
  const skip = page.locator('.skip-link');
  await expect(skip).toBeFocused();
  expect((await skip.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
});

test('/admin/catalog#cong-cu mở đúng tab Công cụ (T5.12)', async ({ page }) => {
  await openAdmin(page, '/admin/catalog#cong-cu');
  const tabs = page.getByRole('navigation', { name: 'Chọn danh mục' });
  await expect(tabs.getByRole('link', { name: 'Công cụ' })).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('region', { name: 'Công cụ' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Công cụ' }).getByText('Isis Oracle')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Dòng chảy' })).toBeHidden();
});

test('Thư viện media: lọc Audio, "Xem thêm", xoá file không dùng → biến mất (T5.16)', async ({
  page,
}) => {
  await openAdmin(page, '/admin/media');
  const list = page.getByRole('list', { name: 'Các file' });
  await page.getByRole('radio', { name: 'Audio' }).check();
  await expect(page).toHaveURL(/kind=audio/);
  await expect(list.getByText(/^JPG,/)).toHaveCount(0);
  const firstPage = await list.getByRole('listitem').count();

  await page.getByRole('button', { name: 'Xem thêm' }).click();
  await expect.poll(() => list.getByRole('listitem').count()).toBeGreaterThan(firstPage);
  await expect(list.getByText(/^JPG,/)).toHaveCount(0);

  const remove = list.getByRole('button', { name: /^Xoá file khong-dung-\d+\.mp3$/ }).first();
  const label = (await remove.getAttribute('aria-label')) ?? '';
  const filename = label.replace(/^Xoá file /, '');
  await remove.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /^Xoá/ }).click();
  await expect(dialog).toBeHidden();
  await expect(list.getByText(filename, { exact: true })).toHaveCount(0);

  await page.reload();
  await expect(list.getByText(filename, { exact: true })).toHaveCount(0);
});

test('Cài đặt chung: link form http:// báo câu lỗi riêng, Mở thử tắt (T5.17)', async ({ page }) => {
  await openAdmin(page, '/admin/settings');
  const field = page.getByRole('textbox', { name: 'Link Google Form đăng ký' });
  const tryButton = page.getByRole('button', { name: /^Mở thử Link Google Form đăng ký/ });
  await expect(tryButton).toBeEnabled();

  await field.fill('http://forms.gle/e2e-booking');
  await field.blur();
  await expect(
    page.getByText('Link bắt đầu bằng http:// chưa an toàn. Dùng link bắt đầu bằng https://.'),
  ).toBeVisible();
  await expect(tryButton).toBeDisabled();
});

test('Hết phiên Access khi lưu: báo phiên đăng nhập hết hạn, không báo mất mạng', async ({
  browserName,
  page,
}) => {
  // Playwright trên WebKit không cho route.fulfill trả mã redirect ("Cannot fulfill with redirect
  // status"), nên chỉ chạy trên Chromium. Nhánh opaqueredirect của adminFetch có test unit; kiểm
  // trên Safari thật với Access thật ở launch-checklist.md (hết phiên khi lưu).
  test.skip(browserName !== 'chromium', 'WebKit của Playwright không giả được 302');
  // Cloudflare Access trả 302 về trang đăng nhập của team khi cookie phiên đã hết hạn. Trang đó
  // khác origin và không cho CORS, nên fetch theo redirect sẽ lỗi như mất mạng.
  const login = 'https://e2e-team.cloudflareaccess.com/cdn-cgi/access/login/localhost';
  await page.route('https://e2e-team.cloudflareaccess.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Đăng nhập</title>' }),
  );
  await page.route('**/api/admin/readers/meo', (route) =>
    route.request().method() === 'PUT'
      ? route.fulfill({ status: 302, headers: { Location: `${login}?redirect_url=%2Fadmin` } })
      : route.fallback(),
  );

  await openAdmin(page, '/admin/readers/meo');
  await shortBio(page).fill(unique('Lưu khi phiên đã hết hạn.'));
  await saveButton(page).click();
  await expect(page.getByText('Phiên đăng nhập đã hết hạn nên chưa lưu được')).toBeVisible();
  await expect(page.getByText('Chưa lưu được: hết phiên')).toBeVisible();
  await expect(page.getByText('Chưa lưu được vì mất kết nối mạng')).toHaveCount(0);
});

test('Xoá gói lỗi: hộp xác nhận đóng, focus chuyển tới thông báo "Chưa xoá được"', async ({
  page,
}) => {
  await page.route('**/api/admin/packages/ban-do-sao-co-ban', (route) =>
    route.request().method() === 'DELETE'
      ? route.fulfill({
          status: 500,
          contentType: 'application/json',
          headers: { 'X-Request-Id': 'e2e-delete-failed' },
          body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'Lỗi hệ thống.' } }),
        })
      : route.fallback(),
  );
  await openAdmin(page, '/admin/packages/ban-do-sao-co-ban');

  const open = page.getByRole('button', { name: 'Xoá gói Bản đồ sao cơ bản' });
  await open.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  // Nút an toàn đứng trước và nhận focus (ConfirmDialog).
  await expect(dialog.getByRole('button').first()).toBeFocused();
  await dialog.getByRole('button', { name: /^Xoá/ }).click();

  await expect(dialog).toBeHidden();
  const notice = page.getByRole('alert').filter({ hasText: 'Chưa xoá được' });
  await expect(notice).toBeVisible();
  await expect(notice).toBeFocused();
  await expect(page).toHaveURL(/\/admin\/packages\/ban-do-sao-co-ban$/);
});
