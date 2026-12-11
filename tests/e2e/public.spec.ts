// E2E trang công khai trên khung hình điện thoại (T6.2): hành vi chỉ trình duyệt thật mới có (menu,
// `<details>`, audio, localStorage). Dữ liệu: tests/e2e/fixtures/seed-e2e.sql.
import type { Locator } from '@playwright/test';
import { adminApi, expect, test, unique } from './support';

const BOOKING_FORM_URL = 'https://forms.gle/e2e-booking';

test('UF-01: Trang chủ → thẻ Tarot basic → trang gói → nút Đặt lịch của Mèo mở link form ở tab mới', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('#goi').getByRole('link', { name: 'Tarot basic', exact: true }).click();
  await expect(page).toHaveURL(/\/dich-vu\/tarot-basic$/);

  const booking = page.getByRole('link', { name: /^Đặt lịch với Mèo, gói Tarot basic/ });
  await expect(booking).toHaveText('Đặt lịch');
  await expect(booking).toHaveAttribute('href', BOOKING_FORM_URL);
  await expect(booking).toHaveAttribute('target', '_blank');
  await expect(booking).toHaveAttribute('rel', /\bnoopener\b/);
});

test('UF-02: "Chọn Reader và đặt lịch" cuộn tới danh sách Reader; Chi tiết của Lan Uyên mở rồi thu gọn', async ({
  page,
}) => {
  await page.goto('/');
  // Nút đầu tiên (khối mở đầu); khối Quy trình ở cuối trang có nút thứ hai cùng đích.
  await page.getByRole('link', { name: 'Chọn Reader và đặt lịch' }).first().click();
  await expect(page).toHaveURL(/\/ve-chung-toi#reader$/);
  await expect(page.locator('#reader')).toBeInViewport();

  const details = page.locator('#reader-lan-uyen details.more');
  const summary = details.locator('summary');
  await expect(details).toHaveJSProperty('open', false);
  await expect(summary.locator('.more-closed')).toBeVisible();

  await summary.click();
  await expect(details).toHaveJSProperty('open', true);
  await expect(details.getByText('Lan Uyên theo dòng chảy Hy Lạp')).toBeVisible();
  await expect(summary.locator('.more-open')).toBeVisible();
  await expect(summary.locator('.more-open')).toContainText('Thu gọn');

  await summary.click();
  await expect(details).toHaveJSProperty('open', false);
  await expect(summary.locator('.more-closed')).toBeVisible();
});

test('/huong-dan-trai-bai#kinh-dich mở sẵn mục Kinh Dịch, mục khác vẫn đóng', async ({ page }) => {
  await page.goto('/huong-dan-trai-bai#kinh-dich');
  const iChing = page.locator('details#kinh-dich');
  await expect(iChing).toHaveJSProperty('open', true);
  await expect(iChing.getByText('Bạn tự gieo ba đồng xu sáu lần')).toBeVisible();
  await expect(page.locator('details#tarot')).toHaveJSProperty('open', false);
});

test('Audio: phát Mèo rồi phát Jane thì chỉ Jane đang phát', async ({ page }) => {
  // Thay play()/pause() của mọi thẻ audio bằng bản giả phát sự kiện như trình duyệt: không phụ thuộc
  // codec MP3 của từng trình duyệt, kiểm đúng phần của trang (chỉ một file phát một lúc).
  await page.addInitScript(() => {
    const playing = new WeakSet<HTMLMediaElement>();
    Object.defineProperty(HTMLMediaElement.prototype, 'paused', {
      configurable: true,
      get(this: HTMLMediaElement) {
        return !playing.has(this);
      },
    });
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      playing.add(this);
      this.dispatchEvent(new Event('play'));
      this.dispatchEvent(new Event('playing'));
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function (this: HTMLMediaElement) {
      if (!playing.delete(this)) return;
      this.dispatchEvent(new Event('pause'));
    };
  });
  await page.goto('/ve-chung-toi');

  const meo = page.locator('#reader-meo .rcard-voice .audio');
  const jane = page.locator('#reader-jane .rcard-voice .audio');
  await meo.getByRole('button', { name: /Mèo/ }).click();
  await expect(meo).toHaveAttribute('data-state', 'playing');
  await expect(meo.locator('audio')).toHaveJSProperty('paused', false);

  await jane.getByRole('button', { name: /Jane/ }).click();
  await expect(jane).toHaveAttribute('data-state', 'playing');
  await expect(jane.locator('audio')).toHaveJSProperty('paused', false);
  await expect(meo).toHaveAttribute('data-state', 'paused');
  await expect(meo.locator('audio')).toHaveJSProperty('paused', true);
  await expect(page.locator('.audio[data-state="playing"]')).toHaveCount(1);
});

test.describe('UF-06: Thông điệp vũ trụ', () => {
  const card = (page: import('@playwright/test').Page) => page.locator('.bcard');
  const text = (page: import('@playwright/test').Page) => page.locator('.bcard-text');

  test('giữ nguyên trong ngày khi tải lại và khi có thông điệp mới thêm', async ({
    page,
    request,
    baseURL,
  }) => {
    await page.goto('/thong-diep-vu-tru');
    await expect(card(page)).toHaveAttribute('data-state', 'ready');
    const first = (await text(page).textContent())?.trim() ?? '';
    expect(first).not.toBe('');

    await page.reload();
    await expect(card(page)).toHaveAttribute('data-state', 'ready');
    await expect(text(page)).toHaveText(first);

    // Thông điệp mới thêm trong ngày không thay thông điệp đã lưu; trang không gọi lại API.
    await adminApi(request, baseURL!, 'POST', '/api/admin/blessings', {
      text: { vi: unique('Thông điệp mới trong ngày') },
    });
    let apiCalls = 0;
    page.on('request', (req) => {
      if (new URL(req.url()).pathname === '/api/blessing/today') apiCalls++;
    });
    await page.reload();
    await expect(card(page)).toHaveAttribute('data-state', 'ready');
    await expect(text(page)).toHaveText(first);
    expect(apiCalls).toBe(0);
  });

  test('xoá localStorage rồi chặn localStorage vẫn hiện thông điệp', async ({ page }) => {
    await page.goto('/thong-diep-vu-tru');
    await expect(card(page)).toHaveAttribute('data-state', 'ready');
    await page.evaluate(() => localStorage.clear());

    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException('Bị chặn', 'SecurityError');
        },
      });
    });
    await page.reload();
    await expect(card(page)).toHaveAttribute('data-state', 'ready');
    await expect(text(page)).not.toHaveText('');
  });
});

test('Menu điện thoại: mở, Esc đóng, focus trở về nút Menu', async ({ page }) => {
  await page.goto('/');
  const button = page.locator('.menu-btn');
  const sheet = page.locator('#nav-sheet');
  await expect(button).toHaveAccessibleName('Menu');
  await expect(sheet).toBeHidden();

  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('link').first()).toBeFocused();
  await expect(page.locator('main#main')).toHaveAttribute('inert', '');

  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(button).toBeFocused();
  await expect(page.locator('main#main')).not.toHaveAttribute('inert');
});

test('Vùng chạm ≥ 44 px (DS-70, DS-71): wordmark, skip link, link nhảy đầu trang hướng dẫn', async ({
  page,
}) => {
  const size = async (locator: Locator) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error('phần tử không có hộp');
    return box;
  };

  await page.goto('/');
  // L-01 của docs/implementation/test-report.md.
  expect
    .soft((await size(page.locator('.site-header .wordmark'))).height)
    .toBeGreaterThanOrEqual(44);

  // L-03: skip link hiện khi nhận focus bằng Tab đầu tiên.
  await page.keyboard.press('Tab');
  const skip = page.locator('.skip-link');
  await expect(skip).toBeFocused();
  expect.soft((await size(skip)).height).toBeGreaterThanOrEqual(44);

  // L-02: link đứng riêng có chữ ngắn vẫn rộng ≥ 44 px.
  await page.goto('/huong-dan-trai-bai');
  const jump = await size(
    page.locator('.page-intro-links').getByRole('link', { name: 'Tarot', exact: true }),
  );
  expect.soft(jump.width).toBeGreaterThanOrEqual(44);
  expect.soft(jump.height).toBeGreaterThanOrEqual(44);
});
