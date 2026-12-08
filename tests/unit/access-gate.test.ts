// Trang chặn và trang lỗi quản trị (CMP-82, PG-24, T3.5): component AccessGate và trang
// /admin/gate (middleware chuyển tới bằng `next('/admin/gate')` kèm `locals.gate`, F32, K8).
import type { HTMLElement } from 'node-html-parser';
import { parse } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import AccessGate from '../../src/components/admin/AccessGate.astro';
import GatePage from '../../src/pages/admin/gate.astro';
import { LOGOUT_HREF } from '../../src/shared/routes';
import { renderComponent, renderPage } from './helpers/render';

const text = (el: HTMLElement | null | undefined) => el?.text.replace(/\s+/g, ' ').trim() ?? '';

function linkTo(root: HTMLElement, label: string): string | undefined {
  const link = root.querySelectorAll('a').find((a) => text(a) === label);
  return link?.getAttribute('href');
}

function button(root: HTMLElement, label: string): HTMLElement | undefined {
  return root.querySelectorAll('button').find((b) => text(b) === label);
}

function expectPageShell(root: HTMLElement) {
  expect(root.querySelectorAll('h1')).toHaveLength(1);
  expect(root.querySelectorAll('main, [role="main"]')).toHaveLength(1);
  expect(root.querySelector('#main')?.getAttribute('role')).toBe('main');
  expect(root.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('noindex');
  expect(root.querySelector('body')?.classList.contains('is-gated')).toBe(true);
  // Trang chặn không dựng khung quản trị: không menu, không email người dùng trên thanh trên.
  expect(root.querySelector('nav')).toBeNull();
}

describe('AccessGate: biến thể trang (thay cả khung)', () => {
  it('401: hết phiên, Đăng nhập lại tới /admin, Về website', async () => {
    const root = await renderComponent(AccessGate, { kind: 401 });
    expectPageShell(root);
    expect(text(root.querySelector('h1'))).toBe('Phiên đăng nhập đã hết hạn');
    expect(linkTo(root, 'Đăng nhập lại')).toBe('/admin');
    expect(linkTo(root, 'Về website')).toBe('/');
    expect(text(root.querySelector('title'))).toContain('Phiên đăng nhập đã hết hạn');
  });

  it('403: email đang đăng nhập, liên hệ người bảo trì kỹ thuật, đăng xuất tới LOGOUT_HREF', async () => {
    const root = await renderComponent(AccessGate, { kind: 403, email: 'la@example.com' });
    expectPageShell(root);
    expect(text(root.querySelector('h1'))).toBe('Tài khoản chưa được cấp quyền');
    expect(text(root.querySelector('.gate-card strong'))).toBe('la@example.com');
    // Dấu phẩy liền sau email, đúng câu của PG-24 và bản mẫu.
    expect(root.toString()).toContain('la@example.com</strong>, nhưng');
    const body = text(root.querySelector('.gate-card'));
    expect(body).toContain('người bảo trì kỹ thuật');
    expect(LOGOUT_HREF).toBe('/cdn-cgi/access/logout');
    expect(linkTo(root, 'Đăng xuất để dùng email khác')).toBe(LOGOUT_HREF);
    // Không ghi tên hay thông tin liên lạc của người bảo trì.
    expect(root.querySelectorAll('a[href^="mailto:"], a[href^="tel:"]')).toHaveLength(0);
    expect(body).not.toContain('Việt Anh');
  });

  it('500: mã request, Sao chép mã, Tải lại trang, Về trang đầu quản trị', async () => {
    const root = await renderComponent(AccessGate, { kind: 500, requestId: 'req-0c4d7e91' });
    expectPageShell(root);
    expect(text(root.querySelector('h1'))).toBe('Trang quản trị đang gặp lỗi');
    expect(text(root.querySelector('.err-code'))).toBe('Lỗi 500');
    expect(text(root.querySelector('.err-id strong'))).toBe('req-0c4d7e91');
    const copy = button(root, 'Sao chép mã');
    expect(copy?.getAttribute('data-copy-id')).toBe('req-0c4d7e91');
    // Không có Clipboard API thì báo chép tay, không im lặng.
    expect(copy?.getAttribute('data-copy-failed')).toBe(
      'Không sao chép tự động được. Hãy chọn mã ở trên rồi sao chép.',
    );
    expect(button(root, 'Tải lại trang')).toBeDefined();
    expect(linkTo(root, 'Về trang đầu quản trị')).toBe('/admin');
  });
});

describe('AccessGate: biến thể thẻ trong khung quản trị', () => {
  it('404: thẻ inline, hai link (trang đầu quản trị, nhật ký thay đổi), không dựng trang', async () => {
    const root = await renderComponent(AccessGate, { kind: 404 });
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(text(root.querySelector('h1'))).toBe('Không tìm thấy mục này');
    expect(root.querySelector('.gate-card--inline')).not.toBeNull();
    expect(root.querySelectorAll('a')).toHaveLength(2);
    expect(linkTo(root, 'Về trang đầu quản trị')).toBe('/admin');
    expect(linkTo(root, 'Xem nhật ký thay đổi')).toBe('/admin/history');
    expect(root.querySelector('html, main, [role="main"]')).toBeNull();
  });

  it('owner_only: thẻ "chỉ chủ dự án", không form, không lộ dữ liệu', async () => {
    const root = await renderComponent(AccessGate, { kind: 'owner_only' });
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(text(root.querySelector('h1'))).toBe('Chỉ chủ dự án mở được trang này');
    expect(root.querySelector('.gate-card--inline')).not.toBeNull();
    expect(root.querySelectorAll('form, input, textarea')).toHaveLength(0);
    expect(root.querySelectorAll('a')).toHaveLength(1);
    expect(linkTo(root, 'Về trang đầu quản trị')).toBe('/admin');
    expect(root.querySelector('html, main, [role="main"]')).toBeNull();
  });
});

describe('trang /admin/gate (Container API có locals)', () => {
  it('kind 403: status 403, có email, Cache-Control no-store', async () => {
    const res = await renderPage(GatePage, {
      locals: { requestId: 'r-1', gate: { kind: 403, email: 'la@example.com', requestId: 'r-1' } },
    });
    expect(res.status).toBe(403);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const root = parse(await res.text());
    expect(text(root.querySelector('h1'))).toBe('Tài khoản chưa được cấp quyền');
    expect(root.toString()).toContain('la@example.com');
  });

  it('kind 401: status 401', async () => {
    const res = await renderPage(GatePage, {
      locals: { requestId: 'r-1', gate: { kind: 401, requestId: 'r-1' } },
    });
    expect(res.status).toBe(401);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(text(parse(await res.text()).querySelector('h1'))).toBe('Phiên đăng nhập đã hết hạn');
  });

  it('kind 500: status 500, có mã request', async () => {
    const res = await renderPage(GatePage, {
      locals: { requestId: 'r-1', gate: { kind: 500, requestId: 'r-1' } },
    });
    expect(res.status).toBe(500);
    expect(text(parse(await res.text()).querySelector('.err-id strong'))).toBe('r-1');
  });

  it('không có locals.gate (mở trực tiếp): 404', async () => {
    const res = await renderPage(GatePage, { locals: { requestId: 'r-1' } });
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.text()).not.toContain('gate-card');
  });
});
