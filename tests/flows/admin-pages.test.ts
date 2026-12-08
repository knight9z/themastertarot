// Khung quản trị và trang đầu trên Worker đã build (T5.7; PG-10, PG-24 404): đọc D1 qua
// loadAdminHome, island quản trị dưới CSP production, 404 trong khung của `[...rest]`.
// Route bắt mọi đường dẫn không được mở lại lối tắt xác thực của trang chặn (T3.5).
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { adminUsers } from '../../src/server/db/schema';
import { addAdminUser, db } from '../workers/fixtures';
import { directive, expectScriptsAllowed, fetchPage, mockAccess } from './helpers';

let sign: (email: string) => Promise<string>;
let forge: (email: string) => Promise<string>;

beforeAll(async () => {
  ({ sign, forge } = await mockAccess());
  await db().delete(adminUsers);
  await addAdminUser({ email: 'owner@example.vn', displayName: 'Chủ dự án', role: 'owner' });
  await addAdminUser({
    email: 'meo@example.vn',
    displayName: 'Mèo',
    role: 'reader',
    readerId: 'meo',
  });
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

const asUser = async (path: string, email: string) =>
  fetchPage(path, { headers: { 'Cf-Access-Jwt-Assertion': await sign(email) } });

describe('trang đầu quản trị /admin', () => {
  it('owner: 200, no-store, noindex, khung có Cài đặt chung, không có thẻ hồ sơ', async () => {
    const res = await asUser('/admin', 'owner@example.vn');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    const html = await res.text();
    expect(html).toMatch(/<meta name="robots" content="noindex[^"]*"/);
    expect(html).toContain('id="admin-nav"');
    expect(html).toContain('Chào bạn');
    expect(html).toContain('href="/admin/settings"');
    expect(html).not.toContain('class="panel mine"');
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  it('Reader gắn meo: thẻ Hồ sơ của tôi đọc từ D1, không có Cài đặt chung', async () => {
    const html = await (await asUser('/admin', 'meo@example.vn')).text();
    expect(html).toContain('Chào Mèo');
    expect(html).toContain('class="panel mine"');
    expect(html).toContain('href="/admin/readers/meo"');
    expect(html).not.toContain('href="/admin/settings"');
  });

  it('island quản trị dưới CSP production: mọi script được script-src cho phép, không unsafe-*', async () => {
    const res = await asUser('/admin', 'owner@example.vn');
    const policy = res.headers.get('Content-Security-Policy') ?? '';
    const html = await res.text();
    const scriptSrc = directive(policy, 'script-src') ?? [];

    expect(policy.match(/script-src/g)).toHaveLength(1);
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
    expect(html).toContain('<astro-island');
    await expectScriptsAllowed(html, scriptSrc);
    // Module của island tải từ chính site (được 'self' cho phép).
    const modules = [...html.matchAll(/(?:component|renderer)-url="([^"]+)"/g)];
    expect(modules.length).toBeGreaterThan(0);
    for (const m of modules) expect(m[1]).toMatch(/^\/_astro\//);
  });
});

describe('404 trong khung: /admin/[...rest]', () => {
  it('đã đăng nhập, đường dẫn không có → 404 trong khung, link Về trang đầu quản trị', async () => {
    const res = await asUser('/admin/khong-co', 'owner@example.vn');
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const html = await res.text();
    expect(html).toContain('id="admin-nav"');
    expect(html).toContain('gate-card--inline');
    expect(html).toContain('Không tìm thấy mục này');
    expect(html).toContain('Về trang đầu quản trị');
    expect(html).toMatch(/<meta name="robots" content="noindex[^"]*"/);
  });

  // Các biến thể đường dẫn của /admin/gate: route khớp không phải trang chặn (hoặc đường dẫn gốc
  // khác /admin/gate), nên vẫn phải xác thực. Không JWT hợp lệ → trang chặn 401, không bao giờ là
  // nội dung 404 trong khung.
  const GATE_VARIANTS = [
    '/admin//gate',
    '/admin/%2567ate',
    '/admin/%67ate',
    '/admin/gate/',
    '/admin/GATE',
    '/admin/Gate',
    '/admin/gate/x',
    '/admin/gate%2F',
    '/admin/gate;x',
    '/%61dmin/khong-co',
    '/admin\\khong-co',
  ];

  it.each(GATE_VARIANTS)('%s với JWT giả (khoá lạ) → 401 trang chặn', async (path) => {
    const res = await fetchPage(path, {
      headers: { 'Cf-Access-Jwt-Assertion': await forge('owner@example.vn') },
    });
    expect(res.status).toBe(401);
    const html = await res.text();
    expect(html).toContain('Phiên đăng nhập đã hết hạn');
    expect(html).not.toContain('gate-card--inline');
    expect(html).not.toContain('id="admin-nav"');
  });

  // Cùng các đường dẫn khi đã đăng nhập: phần lớn khớp `[...rest]` (404 trong khung), chứng tỏ
  // route bắt mọi đường dẫn nhận chúng và chỉ render sau khi đã xác thực ở trên. `%67ate`,
  // `%2567ate` và `gate/` khớp chính route trang chặn nhưng đường dẫn gốc khác: vẫn xác thực, rồi
  // trang chặn không có `locals.gate` trả 404 chữ thường. Từ Astro 7 (astro#17111, D-21), router
  // định tuyến theo đường dẫn đã giải mã hết, trùng `url.pathname` mà middleware đọc, nên
  // `%2567ate` (giải mã hai lần thành `gate`) khớp route trang chặn thay vì `[...rest]` như Astro 6.
  it.each([
    ['/admin//gate', true],
    ['/admin/%2567ate', false],
    ['/admin/GATE', true],
    ['/admin/Gate', true],
    ['/admin/gate/x', true],
    ['/admin/%67ate', false],
    ['/admin/gate/', false],
  ])('%s với JWT hợp lệ → 404 (trong khung: %s)', async (path, inFrame) => {
    const res = await asUser(path, 'owner@example.vn');
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).not.toContain('Phiên đăng nhập đã hết hạn');
    expect(html.includes('gate-card--inline')).toBe(inFrame);
  });

  // Giải mã nhiều lần của Astro 7 (astro#17111): `%2567ate` tới route trang chặn, `%2572eaders`
  // tới trang Reader. Cổng xác thực đọc cùng đường dẫn đã giải mã nên vẫn chặn trước khi render.
  it.each([
    ['/admin/%2567ate', 404],
    ['/admin/%2572eaders', 200],
  ])(
    '%s: chưa đăng nhập → 401 trang chặn, không có nội dung quản trị; đăng nhập → %i',
    async (path, authedStatus) => {
      const anonymous = await fetchPage(path);
      expect(anonymous.status).toBe(401);
      const anonHtml = await anonymous.text();
      expect(anonHtml).toContain('Phiên đăng nhập đã hết hạn');
      expect(anonHtml).not.toContain('id="admin-nav"');
      expect(anonHtml).not.toContain('gate-card--inline');

      const res = await asUser(path, 'owner@example.vn');
      expect(res.status).toBe(authedStatus);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
    },
  );
});
