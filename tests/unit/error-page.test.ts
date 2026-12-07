// ErrorPage (CMP-47, PG-08, DS-132): 404 chung, 404 biến thể gói, 500 có nút tải lại và mã sự
// cố; `links = null` (500, D-09) thì không có link liên hệ; luôn noindex, không đánh dấu mục menu.
import type { HTMLElement } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import ErrorPage from '../../src/components/public/ErrorPage.astro';
import type { SiteLinks } from '../../src/shared/views';
import { renderComponent } from './helpers/render';

const links: SiteLinks = {
  bookingFormUrl: 'https://forms.gle/abc',
  fanpageUrl: 'https://www.facebook.com/themasterstarot',
  messengerUrl: 'https://m.me/themasterstarot',
  contactEmail: 'lienhe@example.com',
};

const nextHrefs = (root: HTMLElement) =>
  root.querySelectorAll('main nav .next-row').map((a) => a.getAttribute('href'));

const contactLinks = (root: HTMLElement) =>
  root
    .querySelectorAll('a')
    .map((a) => a.getAttribute('href') ?? '')
    .filter((href) => /m\.me|facebook\.com|^mailto:/.test(href));

describe('ErrorPage', () => {
  it('404 chung: mã lỗi, h1, title, noindex, link Trang chủ đứng đầu rồi Gói dịch vụ, Messenger', async () => {
    const root = await renderComponent(ErrorPage, { kind: 'not_found', links });
    expect(root.querySelector('title')!.text).toBe('Không tìm thấy trang | The Masters Tarot');
    expect(root.querySelector('meta[name="robots"]')!.getAttribute('content')).toBe('noindex');
    expect(root.querySelector('meta[name="description"]')!.getAttribute('content')).toMatch(
      /^Đường dẫn có thể đã cũ/,
    );
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('h1')!.text.trim()).toBe('Không tìm thấy trang này');
    expect(root.querySelector('.err-code')!.text.trim()).toBe('Mã lỗi 404');
    expect(root.querySelector('main nav')!.getAttribute('aria-label')).toBe('Đi tiếp');
    expect(nextHrefs(root)).toEqual(['/', '/dich-vu', 'https://m.me/themasterstarot']);
    expect(root.querySelector('[data-reload]')).toBeNull();
    const card = root.querySelector('.err-card')!;
    expect(card.getAttribute('aria-hidden')).toBe('true');
    // Kích thước lá do CSS scope của ErrorPage đặt: lá mang cùng thuộc tính scope với khung trang.
    const scope = Object.keys(root.querySelector('.err')!.attributes).find((name) =>
      name.startsWith('data-astro-cid-'),
    );
    expect(scope && card.hasAttribute(scope)).toBe(true);
    // Header không đánh dấu mục nào.
    expect(root.querySelector('[aria-current="page"]')).toBeNull();
  });

  it('404 biến thể gói: h1 riêng, Gói dịch vụ đứng đầu hàng link', async () => {
    const root = await renderComponent(ErrorPage, { kind: 'package', links });
    expect(root.querySelector('h1')!.text.trim()).toBe('Gói này hiện không có trên website');
    expect(root.querySelector('title')!.text).toBe('Không tìm thấy gói | The Masters Tarot');
    expect(root.querySelector('.err-code')!.text.trim()).toBe('Mã lỗi 404');
    expect(nextHrefs(root)).toEqual(['/dich-vu', 'https://m.me/themasterstarot', '/']);
    expect(root.querySelector('meta[name="robots"]')!.getAttribute('content')).toBe('noindex');
  });

  it('500: nút viền "Tải lại trang" là button, mã sự cố bằng requestId', async () => {
    const root = await renderComponent(ErrorPage, {
      kind: 'server',
      links: null,
      requestId: 'req-123abc',
    });
    expect(root.querySelector('title')!.text).toBe('Trang chưa tải được | The Masters Tarot');
    expect(root.querySelector('h1')!.text.trim()).toBe('Trang chưa tải được');
    expect(root.querySelector('.err-code')!.text.trim()).toBe('Mã lỗi 500');
    expect(root.querySelector('.page-lead')!.text).toContain('không phải do thao tác của bạn');
    const reload = root.querySelector('[data-reload]')!;
    expect(reload.tagName).toBe('BUTTON');
    expect(reload.getAttribute('type')).toBe('button');
    expect(reload.classList.contains('btn-outline')).toBe(true);
    expect(reload.classList.contains('btn-gold')).toBe(false);
    expect(reload.text.trim()).toBe('Tải lại trang');
    expect(root.querySelector('.err-ref')!.text).toBe('req-123abc');
    expect(root.querySelector('meta[name="robots"]')!.getAttribute('content')).toBe('noindex');
  });

  it('links = null: không có link liên hệ (Messenger, fanpage, email), câu cuối "quay lại sau"', async () => {
    const root = await renderComponent(ErrorPage, {
      kind: 'server',
      links: null,
      requestId: 'req-1',
    });
    expect(contactLinks(root)).toEqual([]);
    expect(nextHrefs(root)).toEqual(['/', '/dich-vu']);
    expect(root.querySelector('.err-retry')!.text).toContain('bạn quay lại sau ít phút nhé');
    expect(root.querySelector('.err-retry')!.text).not.toContain('Messenger');

    const notFound = await renderComponent(ErrorPage, { kind: 'not_found', links: null });
    expect(contactLinks(notFound)).toEqual([]);
    expect(nextHrefs(notFound)).toEqual(['/', '/dich-vu']);
  });

  it('500 có link Messenger: câu cuối mời nhắn Messenger kèm mã sự cố', async () => {
    const root = await renderComponent(ErrorPage, { kind: 'server', links, requestId: 'r-9' });
    expect(root.querySelector('.err-retry')!.text).toContain('Messenger');
    expect(root.querySelector('.err-ref')!.text).toBe('r-9');
  });

  it('không có màu vàng cho nút (DS-132): không có .btn-gold trong nội dung', async () => {
    for (const kind of ['not_found', 'package', 'server'] as const) {
      const root = await renderComponent(ErrorPage, { kind, links, requestId: 'x' });
      expect(root.querySelector('main .btn-gold')).toBeNull();
    }
  });
});
