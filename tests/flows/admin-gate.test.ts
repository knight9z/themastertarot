// Trang chặn quản trị trên Worker đã build (T3.5, PG-24): middleware chuyển `/admin*` bị chặn
// tới /admin/gate bằng `next('/admin/gate')`. Worker flows không có DEV_ADMIN_EMAIL.
// Ca 403 trọn đường (JWT hợp lệ, email lạ) nằm ở T6.1 (admin-errors.test.ts, signAccess).
import { exports } from 'cloudflare:workers';
import { afterEach, describe, expect, it, vi } from 'vitest';

const fetchPath = (path: string, headers: Record<string, string> = {}) =>
  exports.default.fetch(`https://example.com${path}`, { headers });

let logSpy: { mockRestore: () => void } | undefined;

afterEach(() => {
  logSpy?.mockRestore();
  logSpy = undefined;
});

function captureRequestLogs() {
  const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
  logSpy = spy;
  return () =>
    spy.mock.calls
      .map((args) => String(args[0]))
      .filter((line) => line.includes('"msg":"request"'));
}

describe('trang chặn quản trị trên Worker đã build', () => {
  it('GET /admin không có JWT → 401, HTML trang chặn 401, giữ header bảo mật và no-store', async () => {
    const logs = captureRequestLogs();
    const res = await fetchPath('/admin', { 'cf-ray': 'ray-gate' });
    expect(res.status).toBe(401);
    expect(res.headers.get('Content-Type')).toContain('text/html');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Request-Id')).toBe('ray-gate');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");

    const html = await res.text();
    expect(html).toContain('Phiên đăng nhập đã hết hạn');
    expect(html).toContain('href="/admin"');
    expect(html).toMatch(/<meta name="robots" content="noindex[^"]*"/);
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);

    // Một dòng log cho request, với đường dẫn gốc (rewrite không chạy lại middleware).
    const lines = logs();
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? '{}')).toMatchObject({ path: '/admin', status: 401 });
  });

  it('GET /admin/readers không có JWT → trang chặn 401', async () => {
    const res = await fetchPath('/admin/readers');
    expect(res.status).toBe(401);
    expect(await res.text()).toContain('Phiên đăng nhập đã hết hạn');
  });

  // Astro chuẩn hoá context.url (giải mã nhiều lần, gộp mọi dấu / trùng) khác với khi so route:
  // các biến thể này không được coi là /admin/gate để bỏ qua xác thực. Từ T5.7 nhiều biến thể khớp
  // route `/admin/[...rest]` (404 trong khung): không JWT thì vẫn là trang chặn, không phải 404 đó.
  it.each([
    '/admin//gate',
    '/admin/%2567ate',
    '/admin/%67ate',
    '/admin/gate/',
    '/admin/GATE',
    '/admin/gate/x',
    '/admin/gate%2F',
    '/admin/gate;x',
    '/%61dmin/khong-co',
    '/admin\\khong-co',
  ])('GET %s không có JWT → không bỏ qua xác thực, trang chặn 401', async (path) => {
    const res = await fetchPath(path);
    expect(res.status).toBe(401);
    const html = await res.text();
    expect(html).toContain('Phiên đăng nhập đã hết hạn');
    expect(html).not.toContain('gate-card--inline');
    expect(html).not.toContain('id="admin-nav"');
  });

  it('GET /admin/gate trực tiếp → 404, không có trang chặn', async () => {
    const logs = captureRequestLogs();
    const res = await fetchPath('/admin/gate');
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.text()).not.toContain('gate-card');
    // Không render lại route /404 (lần đó middleware chạy lại và xác thực).
    expect(logs()).toHaveLength(1);
  });
});
