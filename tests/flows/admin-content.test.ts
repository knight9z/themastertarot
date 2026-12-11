// Trang Nội dung chung quản trị (T5.14; PG-19) trên Worker đã build: danh sách 4 nhóm, 10 dòng theo
// khoá (D-04), form sửa hydrate (astro-island ContentBlockForm, props chỉ có bản ghi, không có email
// người lưu), khoá lạ (kể cả khoá của Object.prototype) → 404 trong khung; link sửa câu ranh giới ở
// trang Chủ đề (BoundaryNote, T5.12) mở được màn hình sửa `scope_disclaimer`.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers, auditLog } from '../../src/server/db/schema';
import { SITE_CONTENT_KEYS, type SiteContentKey } from '../../src/shared/enums';
import { CONTENT_EMPTY, CONTENT_GROUPS } from '../../src/shared/site-content-blocks';
import { addAdminUser, db, setContent, snapshotDb } from '../workers/fixtures';
import { fetchPage, mockAccess } from './helpers';

let sign: (email: string) => Promise<string>;
let restore: () => Promise<void>;

beforeAll(async () => {
  ({ sign } = await mockAccess());
  await db().delete(adminUsers);
  await addAdminUser({ email: 'owner@example.vn', displayName: 'Chủ dự án', role: 'owner' });
  await addAdminUser({
    email: 'meo@example.vn',
    displayName: 'Mèo',
    role: 'reader',
    readerId: 'meo',
  });
  restore = await snapshotDb();
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

beforeEach(async () => {
  await restore();
});

async function page(path: string, email = 'owner@example.vn') {
  const res = await fetchPage(path, {
    headers: { 'Cf-Access-Jwt-Assertion': await sign(email) },
  });
  return { status: res.status, html: await res.text() };
}

const decode = (html: string) =>
  html.replaceAll('&quot;', '"').replaceAll('&amp;', '&').replaceAll('&#34;', '"');

const island = (html: string) =>
  [...html.matchAll(/<astro-island([^>]*)>/g)]
    .map((m) => decode(m[1] ?? ''))
    .find((attrs) => attrs.includes('ContentBlockForm'));

describe('/admin/content', () => {
  it('200, title, 4 nhóm có h2, 10 dòng dẫn tới /admin/content/<khoá>, "Hiện ở" và trạng thái', async () => {
    await setContent('scope_disclaimer', null);
    const { status, html } = await page('/admin/content');
    expect(status).toBe(200);
    expect(html).toContain('<title>Nội dung chung | Quản trị The Masters Tarot</title>');
    const groups = [...html.matchAll(/<h2 class="sec-group-title" id="[^"]+">\s*([^<]*?)\s*</g)];
    expect(groups.map((m) => m[1])).toEqual([
      'Trang chủ',
      'Về chúng tôi',
      'Quy trình',
      'Gói dịch vụ',
    ]);
    const rows = [...html.matchAll(/<a class="blk-link" href="([^"]+)"/g)].map((m) => m[1]);
    expect(rows).toEqual([
      '/admin/content/tagline',
      '/admin/content/reading_principles',
      '/admin/content/mission',
      '/admin/content/philosophy',
      '/admin/content/process_steps',
      '/admin/content/reader_choice_guidance',
      '/admin/content/result_delivery',
      '/admin/content/energy_connection',
      '/admin/content/payment_summary',
      '/admin/content/scope_disclaimer',
    ]);
    expect(html).toContain('Hiện ở: Quy trình, Trang chủ, Gói dịch vụ');
    expect(html).toContain('Đang trống, website dùng câu mặc định');
    expect(html).toContain('Đang trống, website ẩn phần này');
    expect([...html.matchAll(/<span class="tag">Nguyên văn<\/span>/g)]).toHaveLength(2);
    expect(html).not.toContain('Theo thoả thuận của nhóm');
  });

  it('câu dẫn không liệt kê ngoại lệ cứng; mọi khoá trống có pill đúng việc website làm (CONTENT_EMPTY)', async () => {
    for (const key of SITE_CONTENT_KEYS) await setContent(key, null);
    const { html } = await page('/admin/content');
    const lead = /<p class="page-lead">([^<]*)<\/p>/.exec(html)?.[1] ?? '';
    expect(lead).toContain('Mục nào để trống thì website ẩn phần đó hoặc dùng câu mặc định');
    expect(lead).not.toContain('riêng Ranh giới chủ đề');
    const rows = [
      ...html.matchAll(
        /<a class="blk-link" href="\/admin\/content\/(\w+)"[\s\S]*?<span class="state-pill" data-on="(\w+)">\s*([^<]*?)\s*<\/span>/g,
      ),
    ].map((m) => [m[1] as SiteContentKey, m[2], m[3]] as const);
    expect(rows.map(([key]) => key)).toEqual([...CONTENT_GROUPS.flatMap((g) => g.keys)]);
    for (const [key, on, text] of rows) {
      expect(on, key).toBe('false');
      if (CONTENT_EMPTY[key] === 'hide') expect(text, key).toBe('Đang trống, website ẩn phần này');
      else expect(text, key).toContain('dùng câu mặc định');
    }
  });

  it('tài khoản Reader: lời nhắc Q-A21', async () => {
    const { status, html } = await page('/admin/content', 'meo@example.vn');
    expect(status).toBe(200);
    expect(html).toContain('Theo thoả thuận của nhóm, nội dung chung do chủ dự án sửa.');
  });
});

describe('/admin/content/[key]', () => {
  it('/payment_summary: form hydrate, gợi ý không ghi số tài khoản; props không có email người lưu', async () => {
    // Một dòng nhật ký của người không còn trong admin_users: đầu trang hiện email (render ở
    // server), còn props của island thì không bao giờ có.
    const email = 'nguyen.thu.trang.1990@gmail.com';
    await db().insert(auditLog).values({
      occurredAt: '2026-12-05T09:30:00.000Z',
      actorEmail: email,
      action: 'update',
      entityType: 'site_content',
      entityId: 'payment_summary',
    });
    const { status, html } = await page('/admin/content/payment_summary');
    expect(status).toBe(200);
    expect(html).toContain('<title>Thanh toán và quy định | Quản trị The Masters Tarot</title>');
    expect(html).toContain(`Lưu lần cuối 05/12/2026 16:30 bởi ${email}`);
    const attrs = island(html);
    expect(attrs).toBeDefined();
    expect(attrs).toMatch(/client="load"/);
    expect(attrs).toContain('"payment_summary"');
    expect(attrs).not.toContain('last_saved');
    expect(attrs).not.toContain('@');
    expect(attrs).not.toContain(email);
    expect(html).toContain('Không ghi số tài khoản ngân hàng');
    expect(html).toContain('href="/admin/content"');
  });

  it('/process_steps: thông báo nội dung nguyên văn, ô vẫn sửa được', async () => {
    const { status, html } = await page('/admin/content/process_steps');
    expect(status).toBe(200);
    expect(html).toContain('Nội dung nguyên văn đã chốt với khách');
    const tag = /<textarea[^>]*id="f-value-vi"[^>]*>/.exec(html)?.[0];
    expect(tag).toBeDefined();
    for (const attr of ['disabled', 'readonly', 'aria-readonly', 'aria-disabled']) {
      expect(tag, attr).not.toMatch(new RegExp(`\\s${attr}(=|\\s|>)`));
    }
  });

  it('/scope_disclaimer (link từ BoundaryNote của trang Chủ đề) mở được; trống thì dùng câu mặc định', async () => {
    const topics = await page('/admin/topics');
    const href = /<a class="link" href="(\/admin\/content\/[^"]+)"/.exec(topics.html)?.[1];
    expect(href).toBe('/admin/content/scope_disclaimer');
    await setContent('scope_disclaimer', null);
    const { status, html } = await page(href ?? '');
    expect(status).toBe(200);
    expect(html).toContain('Ranh giới chủ đề');
    expect(html).toContain('Đang trống, website dùng câu mặc định');
    expect(html).toContain('Không xem về tình cảm.');
  });

  it.each(['khong-co', 'toString', '__proto__', 'constructor'])(
    '/admin/content/%s → 404 trong khung quản trị',
    async (key) => {
      const { status, html } = await page(`/admin/content/${key}`);
      expect(status).toBe(404);
      expect(html).toContain('id="admin-nav"');
      expect(html).toContain('gate-card--inline');
    },
  );
});
