// Đường lỗi trên Worker đã build (T5.18; PG-24, api-specification.md mục 3.4, 7):
// - trang quản trị lỗi (D1 lỗi khi xác thực, loader lỗi) → trang chặn 500 có mã request, header bảo
//   mật, no-store, không lộ stack, không đọc D1;
// - đường dẫn /api không có → JSON NOT_FOUND (không phải trang 404 HTML), /api/admin/* xác thực trước;
// - API lỗi ở middleware → JSON 500 INTERNAL_ERROR có đủ header.
// Giả lập D1 lỗi như tests/flows/error-pages.test.ts: xoá bảng rồi dựng lại bảng và dữ liệu.
import { env } from 'cloudflare:workers';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers } from '../../src/server/db/schema';
import { addAdminUser, db, snapshotDb } from '../workers/fixtures';
import { directive, expectScriptsAllowed, fetchPage, mockAccess } from './helpers';

const OWNER = 'owner@example.vn';
let sign: (email: string) => Promise<string>;
let restore: () => Promise<void>;

beforeAll(async () => {
  ({ sign } = await mockAccess());
  await db().delete(adminUsers);
  await addAdminUser({ email: OWNER, displayName: 'Chủ dự án', role: 'owner' });
  restore = await snapshotDb();
});

let logSpy: { mockRestore: () => void } | undefined;

beforeEach(async () => {
  await restore();
  logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  logSpy?.mockRestore();
});

const h1 = (html: string) => /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1]?.trim();

/** Xoá các bảng `tables` (D1 lỗi khi đọc chúng), chạy `run`, rồi dựng lại bảng và dữ liệu. */
async function withoutTables(tables: string[], run: () => Promise<void>): Promise<void> {
  const schema = await Promise.all(
    tables.map(async (table) => {
      const { results } = await env.DB.prepare(
        `SELECT sql FROM sqlite_master WHERE tbl_name = ? AND sql IS NOT NULL
           ORDER BY type = 'table' DESC`,
      )
        .bind(table)
        .all<{ sql: string }>();
      return results;
    }),
  );
  for (const table of tables) await env.DB.prepare(`DROP TABLE ${table}`).run();
  try {
    await run();
  } finally {
    await env.DB.batch(schema.flat().map(({ sql }) => env.DB.prepare(sql)));
    await restore();
  }
}

function errorLogs(spy: { mock: { calls: unknown[][] } }): Record<string, unknown>[] {
  return spy.mock.calls
    .map((args) => String(args[0]))
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line) as Record<string, unknown>)
    .filter((entry) => entry.level === 'error');
}

async function expectAdmin500(res: Response, rayId: string, leak: RegExp): Promise<void> {
  expect(res.status).toBe(500);
  expect(res.headers.get('X-Request-Id')).toBe(rayId);
  expect(res.headers.get('Cache-Control')).toBe('no-store');
  expect(res.headers.get('X-Frame-Options')).toBe('DENY');
  expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  const policy = res.headers.get('Content-Security-Policy') ?? '';
  expect(directive(policy, 'frame-ancestors')).toEqual(["'none'"]);
  const html = await res.text();
  expect(h1(html)).toBe('Trang quản trị đang gặp lỗi');
  expect(html).toContain(`<strong>${rayId}</strong>`);
  expect(html).toContain(`data-copy-id="${rayId}"`);
  expect(html).toMatch(/<meta name="robots" content="noindex[^"]*"/);
  expect(html).not.toMatch(leak);
  expect(html).not.toMatch(/D1_ERROR|SQLITE|no such table|at .+\.(m?js|ts):\d+/i);
  // Nút Sao chép mã, Tải lại trang chạy được dưới CSP.
  await expectScriptsAllowed(html, directive(policy, 'script-src') ?? []);
}

describe('trang quản trị lỗi → trang chặn 500 (PG-24)', () => {
  it('D1 lỗi ngay khi xác thực (admin_users, site_settings mất): 500 có mã request, header, không lộ stack', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    await withoutTables(['admin_users', 'site_settings'], async () => {
      const res = await fetchPage('/admin/readers', {
        headers: { 'Cf-Access-Jwt-Assertion': await sign(OWNER), 'cf-ray': 'ray-d1-down' },
      });
      await expectAdmin500(res, 'ray-d1-down', /admin_users/);
    });
    const lines = errorLogs(errors);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      msg: 'admin_render_failed',
      request_id: 'ray-d1-down',
      path: '/admin/readers',
      status: 500,
    });
    expect(String(lines[0]?.stack)).toContain('admin_users');
    errors.mockRestore();
  });

  it('loader của trang lỗi sau khi đã xác thực: 500 trang chặn, không phải trang 500 công khai', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    await withoutTables(['audit_log'], async () => {
      const res = await fetchPage('/admin/history', {
        headers: { 'Cf-Access-Jwt-Assertion': await sign(OWNER), 'cf-ray': 'ray-loader' },
      });
      await expectAdmin500(res, 'ray-loader', /audit_log/);
    });
    const lines = errorLogs(errors);
    expect(lines.map((l) => l.msg)).toEqual(['admin_render_failed']);
    expect(String(lines[0]?.stack)).toContain('audit_log');
    errors.mockRestore();
  });
});

describe('lỗi sau khi trang đã bắt đầu stream (component, island SSR) → trang chặn 500', () => {
  it('island ReaderForm lỗi khi render phía server (dữ liệu D1 lệch kiểu): 500 có mã request, không phải 200 cụt', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    // CHECK của D1 chỉ bắt `specialties.vi` là mảng; phần tử không phải chữ làm ListEditor ném lỗi
    // khi render island, lúc đó trang đã có Response và đang stream.
    await env.DB.prepare(`UPDATE readers SET specialties = '{"vi":[1]}' WHERE id = 'meo'`).run();
    try {
      const res = await fetchPage('/admin/readers/meo', {
        headers: { 'Cf-Access-Jwt-Assertion': await sign(OWNER), 'cf-ray': 'ray-stream' },
      });
      await expectAdmin500(res, 'ray-stream', /trim is not a function/);
    } finally {
      await restore();
    }
    const lines = errorLogs(errors);
    expect(lines.map((l) => l.msg)).toEqual(['admin_render_failed']);
    expect(lines[0]).toMatchObject({ request_id: 'ray-stream', path: '/admin/readers/meo' });
    expect(String(lines[0]?.stack)).toContain('trim');
    errors.mockRestore();
  });
});

describe('/api không có route → JSON NOT_FOUND (mục 3.4, 7), không đọc D1', () => {
  async function expectJson404(res: Response): Promise<void> {
    expect(res.status).toBe(404);
    expect(res.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('Cache-Tag')).toBeNull();
    expect(res.headers.get('X-Request-Id')).toBeTruthy();
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(await res.json()).toEqual({
      error: { code: 'NOT_FOUND', message: expect.any(String) },
    });
  }

  it('GET /api/khong-co, kể cả khi D1 lỗi (không đọc cài đặt chung như trang 404 HTML)', async () => {
    await expectJson404(await fetchPage('/api/khong-co'));
    await withoutTables(['site_settings'], async () => {
      await expectJson404(await fetchPage('/api/khong-co/con-nua'));
    });
  });

  it('POST tới /api không có, và phương thức không có của route có thật', async () => {
    await expectJson404(
      await fetchPage('/api/khong-co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://example.com' },
        body: '{}',
      }),
    );
    // `Origin` cùng site: thiếu thì security.checkOrigin của Astro chặn 403 trước middleware.
    await expectJson404(
      await fetchPage('/api/health', {
        method: 'DELETE',
        headers: { Origin: 'https://example.com' },
      }),
    );
  });

  it('GET /api/admin/khong-co: chưa đăng nhập → 401 trước (cổng xác thực, không lộ route); đã đăng nhập → 404', async () => {
    const anonymous = await fetchPage('/api/admin/khong-co');
    expect(anonymous.status).toBe(401);
    expect(await anonymous.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });

    await expectJson404(
      await fetchPage('/api/admin/khong-co', {
        headers: { 'Cf-Access-Jwt-Assertion': await sign(OWNER) },
      }),
    );
  });
});

describe('500 từ lỗi ném lại: header bảo mật, X-Request-Id, no-store', () => {
  it('API quản trị, D1 lỗi khi xác thực: JSON 500 INTERNAL_ERROR, không lộ chi tiết', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    await withoutTables(['admin_users'], async () => {
      const res = await fetchPage('/api/admin/me', {
        headers: { 'Cf-Access-Jwt-Assertion': await sign(OWNER), 'cf-ray': 'ray-api-500' },
      });
      expect(res.status).toBe(500);
      expect(res.headers.get('X-Request-Id')).toBe('ray-api-500');
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(res.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
      const body = await res.text();
      expect(JSON.parse(body)).toMatchObject({ error: { code: 'INTERNAL_ERROR' } });
      expect(body).not.toMatch(/admin_users|D1_ERROR|SQLITE/);
    });
    expect(errorLogs(errors)[0]).toMatchObject({
      request_id: 'ray-api-500',
      path: '/api/admin/me',
    });
    errors.mockRestore();
  });

  it('trang công khai: 500 công khai giữ header, request id từ lần render đầu', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    await withoutTables(['site_content'], async () => {
      const res = await fetchPage('/', { headers: { 'cf-ray': 'ray-public-500' } });
      expect(res.status).toBe(500);
      expect(res.headers.get('X-Request-Id')).toBe('ray-public-500');
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(res.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
      const html = await res.text();
      expect(h1(html)).toBe('Trang chưa tải được');
      // Mã sự cố trên trang trùng header và dòng log (request id giữ qua lần render lại /500).
      expect(/<code class="err-ref[^"]*"[^>]*>([^<]+)<\/code>/.exec(html)?.[1]).toBe(
        'ray-public-500',
      );
      expect(html).not.toMatch(/site_content|no such table|D1_ERROR/);
    });
    expect(errorLogs(errors)[0]).toMatchObject({ request_id: 'ray-public-500', path: '/' });
    errors.mockRestore();
  });
});
