// Trang chặn 403 quản trị trọn đường trên Worker đã build (T6.1; PG-24, F28, F32): JWT Access hợp lệ
// (signAccess) của email không có trong `admin_users` → middleware → `locals.gate` → gate.astro.
// Các ca lỗi khác của PG-24 đã có ở file khác, không lặp lại ở đây:
// - Trang 500 khi loader của /admin/history lỗi (DROP TABLE audit_log): mã 500, trang chặn có mã
//   request bằng X-Request-Id, không lộ stack: error-boundary.test.ts, "loader của trang lỗi sau khi
//   đã xác thực".
// - GET /api/admin/me với JWT hợp lệ của email chưa cấp quyền → 403 JSON FORBIDDEN, body không chứa
//   email: admin-auth.test.ts, "JWT hợp lệ nhưng email chưa cấp quyền".
// - Trang chặn 401 (không có JWT): admin-gate.test.ts.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers } from '../../src/server/db/schema';
import { LOGOUT_HREF } from '../../src/shared/routes';
import { addAdminUser, db } from '../workers/fixtures';
import { fetchPage } from './helpers';
import { signAccess } from './helpers/access';

const STRANGER = 'la@example.com';

beforeAll(async () => {
  await db().delete(adminUsers);
  await addAdminUser({ email: 'owner@example.vn', displayName: 'Chủ dự án', role: 'owner' });
  await addAdminUser({ email: 'tat@example.vn', role: 'reader', readerId: 'meo', isActive: false });
});

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

const h1 = (html: string) => /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1]?.trim();

describe('trang chặn 403 quản trị', () => {
  it.each([
    ['email không có trong admin_users', STRANGER],
    ['email có nhưng đã tắt', 'tat@example.vn'],
  ])('%s: GET /admin → 403, trang chặn có đúng email và link đăng xuất', async (_, email) => {
    const res = await fetchPage('/admin', {
      headers: { 'Cf-Access-Jwt-Assertion': await signAccess(email), 'cf-ray': 'ray-403' },
    });
    expect(res.status).toBe(403);
    expect(res.headers.get('Content-Type')).toContain('text/html');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Request-Id')).toBe('ray-403');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');

    const html = await res.text();
    expect(h1(html)).toBe('Tài khoản chưa được cấp quyền');
    // Đúng email đang đăng nhập, dấu phẩy liền sau email.
    expect(html.replace(/\s+/g, ' ')).toContain(
      `Bạn đã đăng nhập bằng <strong>${email}</strong>, nhưng email này`,
    );
    expect(html).toMatch(new RegExp(`<a [^>]*href="${LOGOUT_HREF}"`));
    expect(html).toContain('Đăng xuất để dùng email khác');
    expect(html).toMatch(/<meta name="robots" content="noindex[^"]*"/);
    // Trang riêng thay cả khung: không có menu quản trị, không phải thẻ chặn trong khung.
    expect(html).not.toContain('id="admin-nav"');
    expect(html).not.toContain('gate-card--inline');
  });

  it('JWT hợp lệ của email lạ ở trang con /admin/readers/meo → cùng trang chặn 403, không lộ dữ liệu', async () => {
    const res = await fetchPage('/admin/readers/meo', {
      headers: { 'Cf-Access-Jwt-Assertion': await signAccess(STRANGER) },
    });
    expect(res.status).toBe(403);
    const html = await res.text();
    expect(h1(html)).toBe('Tài khoản chưa được cấp quyền');
    expect(html).toContain(`<strong>${STRANGER}</strong>`);
    expect(html).not.toContain('Hồ sơ Mèo');
    expect(html).not.toContain('<astro-island');
  });
});
