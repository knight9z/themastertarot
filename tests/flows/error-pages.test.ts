// Trang lỗi công khai (PG-08, CMP-47, DS-132, D-09, T5.6) trên Worker đã build: 404 chung, 404
// biến thể gói, 500 khi loader lỗi. Test 500 xoá bảng `site_content` rồi dựng lại bảng và dữ liệu
// (`snapshotDb`), nên mọi test bắt đầu từ cùng trạng thái D1.
import { env } from 'cloudflare:workers';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { addActivePackage, setSettings, snapshotDb } from '../workers/fixtures';
import { directive, expectScriptsAllowed, fetchPage } from './helpers';

const NOT_FOUND_CACHE = 'public, max-age=0, s-maxage=60';
const CONTACT = {
  messengerUrl: 'https://m.me/themasterstarot',
  fanpageUrl: 'https://www.facebook.com/themasterstarot',
  contactEmail: 'lienhe@example.com',
};

const h1 = (html: string) => /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1]?.trim();
const title = (html: string) => /<title>([\s\S]*?)<\/title>/.exec(html)?.[1];
const metaDescription = (html: string) =>
  /<meta name="description" content="([^"]*)"/.exec(html)?.[1];

/** Dòng log JSON (console.log hay console.error) có `msg` cho trước. */
function logLines(spy: { mock: { calls: unknown[][] } }, msg: string): Record<string, unknown>[] {
  return spy.mock.calls
    .map((args) => String(args[0]))
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line) as Record<string, unknown>)
    .filter((entry) => entry.msg === msg);
}

/** Xoá bảng `table` (loader đọc bảng đó lỗi), chạy `run`, rồi dựng lại bảng và dữ liệu. */
async function withoutTable(table: string, run: () => Promise<void>): Promise<void> {
  const { results } = await env.DB.prepare(
    `SELECT sql FROM sqlite_master WHERE tbl_name = ? AND sql IS NOT NULL
       ORDER BY type = 'table' DESC`,
  )
    .bind(table)
    .all<{ sql: string }>();
  await env.DB.prepare(`DROP TABLE ${table}`).run();
  try {
    await run();
  } finally {
    await env.DB.batch(results.map(({ sql }) => env.DB.prepare(sql)));
    await restore();
  }
}

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
  await setSettings(CONTACT);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('404', () => {
  it('/khong-co: 404 chung, title, noindex, link liên hệ, cache ngắn, không in lại đường dẫn', async () => {
    const res = await fetchPage('/khong-co-trang-nay');
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe(NOT_FOUND_CACHE);
    const policy = res.headers.get('Content-Security-Policy') ?? '';
    expect(directive(policy, 'frame-ancestors')).toEqual(["'none'"]);
    expect(directive(policy, 'object-src')).toEqual(["'none'"]);
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('X-Request-Id')).toBeTruthy();
    const html = await res.text();
    expect(h1(html)).toBe('Không tìm thấy trang này');
    expect(title(html)).toBe('Không tìm thấy trang | The Masters Tarot');
    expect(html).toContain('<meta name="robots" content="noindex">');
    expect(html).toContain(`href="${CONTACT.messengerUrl}"`);
    expect(html).not.toContain('khong-co-trang-nay');
  });

  it('D1 lỗi khi đọc link liên hệ: vẫn 404 chung, không có link liên hệ, log error có đường dẫn', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await withoutTable('site_settings', async () => {
      const res = await fetchPage('/khong-co-trang-nay');
      expect(res.status).toBe(404);
      const requestId = res.headers.get('X-Request-Id');
      const html = await res.text();
      expect(h1(html)).toBe('Không tìm thấy trang này');
      expect(html).not.toContain('m.me');
      expect(html).not.toContain('mailto:');
      expect(html).not.toMatch(/site_settings|no such table|D1_ERROR/i);
      const lines = logLines(errors, 'not_found_links_failed');
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatchObject({
        level: 'error',
        request_id: requestId,
        method: 'GET',
        path: '/khong-co-trang-nay',
      });
    });
  });

  it('/dich-vu/khong-co: 404 biến thể gói, Gói dịch vụ đứng đầu, cache ngắn, không in lại id', async () => {
    const res = await fetchPage('/dich-vu/khong-co-goi');
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe(NOT_FOUND_CACHE);
    expect(res.headers.get('Cache-Tag')).toBe('site-html');
    const html = await res.text();
    expect(h1(html)).toBe('Gói này hiện không có trên website');
    expect(title(html)).toBe('Không tìm thấy gói | The Masters Tarot');
    expect(metaDescription(html)).toBe(
      'Gói bạn tìm có thể đã ngừng nhận đăng ký hoặc đã đổi tên. Các gói đang mở đều có trong trang Gói dịch vụ.',
    );
    expect(html).toContain('<meta name="robots" content="noindex">');
    const nextHrefs = [...html.matchAll(/<a class="next-row[^"]*"[^>]*href="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(nextHrefs).toEqual(['/dich-vu', CONTACT.messengerUrl, '/']);
    expect(html).not.toContain('khong-co-goi');
  });

  it('/dich-vu/a/b (lồng sâu dưới Gói dịch vụ): 404 biến thể gói, không in lại đường dẫn', async () => {
    const res = await fetchPage('/dich-vu/khong-co/goi-con');
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(h1(html)).toBe('Gói này hiện không có trên website');
    expect(html).not.toContain('goi-con');
  });

  it('gói đang tắt: 404 biến thể gói', async () => {
    await addActivePackage({ id: 'flow-tat' });
    await env.DB.prepare(`UPDATE packages SET is_active = 0 WHERE id = 'flow-tat'`).run();
    const res = await fetchPage('/dich-vu/flow-tat');
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe(NOT_FOUND_CACHE);
    expect(h1(await res.text())).toBe('Gói này hiện không có trên website');
  });
});

describe('500 khi loader lỗi', () => {
  it('GET /: 500, không lộ chi tiết, không có link liên hệ, mã sự cố = X-Request-Id, header bảo mật, không cache, log error có stack', async () => {
    // Đồng hồ giả: trên workerd `Date.now()` chỉ chạy khi Worker chờ I/O, nên lần render lỗi (một lệnh
    // D1 local) có thể đo ra 0 ms. Đồng hồ đứng yên, chỉ nhảy 1 giây ngay sau khi ghi dòng
    // `unhandled_error`: dòng `request` của lần render trang 500 phân biệt được tính từ lúc nhận
    // request (1 giây) với tính từ lúc render lại (0 ms).
    let clock = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => clock);
    const errors = vi.spyOn(console, 'error').mockImplementation((line: unknown) => {
      if (String(line).includes('"msg":"unhandled_error"')) clock += 1000;
    });
    const infos = vi.spyOn(console, 'log').mockImplementation(() => {});

    // Xoá `site_content`: loader Trang chủ lỗi.
    await withoutTable('site_content', async () => {
      const res = await fetchPage('/');
      expect(res.status).toBe(500);

      const requestId = res.headers.get('X-Request-Id');
      expect(requestId).toBeTruthy();
      const policy = res.headers.get('Content-Security-Policy') ?? '';
      expect(directive(policy, 'frame-ancestors')).toEqual(["'none'"]);
      expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      expect(res.headers.get('Cache-Tag')).toBeNull();

      const html = await res.text();
      expect(h1(html)).toBe('Trang chưa tải được');
      expect(title(html)).toBe('Trang chưa tải được | The Masters Tarot');
      expect(html).toContain('<meta name="robots" content="noindex">');
      expect(metaDescription(html)).toBe(
        'Website đang gặp trục trặc tạm thời, không phải do thao tác của bạn. Bạn thử tải lại sau ít phút nhé.',
      );
      expect(html).toContain('data-reload');
      expect(/<code class="err-ref[^"]*"[^>]*>([^<]+)<\/code>/.exec(html)?.[1]).toBe(requestId);

      // D-09: không đọc D1 nên không có link liên hệ nào.
      expect(html).not.toContain('m.me');
      expect(html).not.toContain('facebook.com');
      expect(html).not.toContain('mailto:');
      // Không lộ chi tiết lỗi.
      expect(html).not.toMatch(/site_content|no such table|D1_ERROR|SQLITE|at .+\.(m?js|ts):\d+/i);

      // Script của trang (nút Tải lại) được CSP cho phép.
      await expectScriptsAllowed(html, directive(policy, 'script-src') ?? []);

      const errorLines = errors.mock.calls
        .map((args) => String(args[0]))
        .filter((line) => line.startsWith('{'))
        .map((line) => JSON.parse(line) as Record<string, unknown>)
        .filter((entry) => entry.level === 'error');
      // Đúng một dòng error cho một sự cố (lần render trang 500 không ghi thêm).
      expect(errorLines).toHaveLength(1);
      expect(errorLines[0]).toMatchObject({ request_id: requestId, path: '/', status: 500 });
      expect(String(errorLines[0]!.stack)).toContain('site_content');

      // Dòng `request` của lần render trang 500 tính thời gian từ lúc nhận request, gồm cả lần
      // render đã lỗi và bước nhảy 1 giây của đồng hồ giả sau dòng error.
      const requests = logLines(infos, 'request');
      expect(requests).toHaveLength(1);
      expect(requests[0]).toMatchObject({ request_id: requestId, path: '/', status: 500 });
      expect(Number(requests[0]!.duration_ms)).toBe(Number(errorLines[0]!.duration_ms) + 1000);
    });
  });
});
