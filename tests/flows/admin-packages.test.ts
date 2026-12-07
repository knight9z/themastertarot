// Trang gói quản trị (T5.11; PG-13, PG-14) trên Worker đã build: danh sách theo nhóm, nhóm trống,
// form thêm (chọn sẵn nhóm từ `?category=`) và sửa, 404 trong khung, lời nhắc Q-A21. Test cuối là bản
// tương đương ở mức API của "chủ dự án sửa giá, website hiện ngay": PUT qua API quản trị với JWT
// Access hợp lệ (mockAccess) rồi GET /dich-vu/<id> thấy giá mới. Mỗi test bắt đầu từ cùng trạng thái
// D1 (`snapshotDb`).
import { exports } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers, packages } from '../../src/server/db/schema';
import { getPackageForEdit } from '../../src/server/modules/packages/service';
import type { PackageRecord } from '../../src/shared/api-types';
import {
  addActivePackage,
  addActiveReader,
  addAdminUser,
  db,
  snapshotDb,
} from '../workers/fixtures';
import { fetchPage, mockAccess } from './helpers';

const SITE = 'https://example.com';

let sign: (email: string) => Promise<string>;
let restore: () => Promise<void>;

beforeAll(async () => {
  ({ sign } = await mockAccess());
  await db().delete(adminUsers);
  await addAdminUser({ email: 'owner@example.vn', displayName: 'Chủ dự án', role: 'owner' });
  await addAdminUser({
    email: 'jane@example.vn',
    displayName: 'Jane',
    role: 'reader',
    readerId: 'jane',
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

/** Body PUT đầy đủ từ bản ghi hiện tại (như form gửi lên), ghi đè bằng `patch`. */
function packagePutBody(record: PackageRecord, patch: Record<string, unknown> = {}) {
  return {
    category_id: record.category_id,
    name: record.name,
    summary: record.summary,
    description: record.description,
    method: record.method,
    price_vnd: record.price_vnd,
    max_questions: record.max_questions,
    deliverables: record.deliverables,
    turnaround_days_min: record.turnaround_days_min,
    turnaround_days_max: record.turnaround_days_max,
    follow_up_scope: record.follow_up_scope,
    offerings: record.offerings.map((o) => ({ reader_id: o.reader_id, is_active: o.is_active })),
    is_active: record.is_active,
    expected_updated_at: record.updated_at,
    ...patch,
  };
}

async function record(id: string): Promise<PackageRecord> {
  const view = await getPackageForEdit(db(), id);
  if (!view) throw new Error(`không có gói ${id}`);
  return view.record;
}

const decode = (html: string) => html.replaceAll('&amp;', '&');

describe('/admin/packages', () => {
  it('mỗi nhóm một h2 theo sort_order; giá "Chưa có giá" kèm chữ ẩn; có nút Thêm gói', async () => {
    const { status, html } = await page('/admin/packages');
    expect(status).toBe(200);
    const titles = [...html.matchAll(/<h2 class="ent-group-title"[^>]*>([^<]*)<\/h2>/g)].map((m) =>
      decode(m[1] ?? ''),
    );
    expect(titles).toEqual([
      'Câu hỏi cho các vấn đề hiện tại hoặc dự báo tình hình trong tương lai',
      'Gọi tên vòng lặp tâm thức & hỗ trợ tháo gỡ bẻ khoá vòng lặp',
      'Giải mã sứ mệnh và bài học linh hồn',
    ]);
    const hrefs = [...html.matchAll(/href="\/admin\/packages\/([a-z0-9-]+)"/g)].map((m) => m[1]);
    expect(hrefs.filter((h) => h !== 'new')).toEqual([
      'tarot-basic',
      'ban-do-sao-co-ban',
      'tarot-chuyen-sau',
      'goi-ten-vong-lap-tam-thuc',
      'giai-ma-su-menh-linh-hon',
    ]);
    expect(html).toContain('99.000đ');
    expect(html).toMatch(/Chưa có giá<span class="sr-only">, website hiện Liên hệ<\/span>/);
    expect(html).toContain('href="/admin/packages/new"');
    expect(html).toContain('<astro-island');
    expect(html).toContain('href="/admin/catalog#nhom-dich-vu"');
  });

  it('nhóm chưa có gói → "Thêm gói vào nhóm này" dẫn tới /admin/packages/new?category=<id>', async () => {
    await db().delete(packages).where(eq(packages.id, 'goi-ten-vong-lap-tam-thuc'));
    const { html } = await page('/admin/packages');
    expect(html).toContain('Nhóm này chưa có gói nên không hiện trên website.');
    expect(decode(html)).toContain('href="/admin/packages/new?category=vong-lap-tam-thuc"');
  });

  it('gói đang hiện mà không có Reader đang hiện → thẻ "Website hiện Sắp ra mắt"', async () => {
    await addActivePackage({ id: 'chua-co-reader' });
    const { html } = await page('/admin/packages');
    expect(html).toContain('Website hiện Sắp ra mắt');
  });

  it('tài khoản Reader thấy lời nhắc Q-A21; chủ dự án thì không', async () => {
    expect((await page('/admin/packages', 'jane@example.vn')).html).toContain(
      'Theo thoả thuận của nhóm, gói và giá do chủ dự án sửa.',
    );
    expect((await page('/admin/packages')).html).not.toContain('Theo thoả thuận của nhóm');
  });
});

describe('/admin/packages/new và /admin/packages/{id}', () => {
  it('/new?category=vong-lap-tam-thuc → select nhóm chọn sẵn; nhóm lạ thì không chọn', async () => {
    const { status, html } = await page('/admin/packages/new?category=vong-lap-tam-thuc');
    expect(status).toBe(200);
    expect(html).toContain('Đường dẫn trang gói');
    expect(html).not.toContain('id="delete-panel"');
    expect(html).toMatch(/<option value="vong-lap-tam-thuc" selected/);

    const unknown = await page('/admin/packages/new?category=khong-co');
    expect(unknown.status).toBe(200);
    expect(unknown.html).not.toMatch(/<option value="[a-z-]+" selected/);
  });

  it('/tarot-basic: form sửa có giá xem trước, không có ô đường dẫn, có khối Xoá', async () => {
    const { status, html } = await page('/admin/packages/tarot-basic');
    expect(status).toBe(200);
    expect(html).toContain('Gói Tarot basic');
    expect(html).toContain('Website hiện: <strong>99.000đ</strong>');
    expect(html).not.toContain('Đường dẫn trang gói');
    expect(html).toContain('id="delete-panel"');
    expect(html).not.toContain('Kinh Dịch</option>');
  });

  it('id không có → 404 trong khung quản trị', async () => {
    const { status, html } = await page('/admin/packages/khong-co');
    expect(status).toBe(404);
    expect(html).toContain('id="admin-nav"');
    expect(html).toContain('gate-card--inline');
  });
});

describe('sửa giá qua API quản trị → trang gói hiện ngay (tương đương kiểm tra tay)', () => {
  it('đổi giá gói đang hiện: GET /dich-vu/<id> thấy giá mới, không còn giá cũ', async () => {
    await addActiveReader({ id: 'flow-reader' });
    await addActivePackage({ id: 'flow-goi', priceVnd: 99000, readerIds: ['flow-reader'] });
    const before = await (await fetchPage('/dich-vu/flow-goi')).text();
    expect(before).toContain('99.000đ');

    // Lưu bằng tài khoản Jane (Q-A21: không chặn quyền), xem trang bằng tài khoản chủ dự án.
    const res = await exports.default.fetch(`${SITE}/api/admin/packages/flow-goi`, {
      method: 'PUT',
      headers: {
        'Cf-Access-Jwt-Assertion': await sign('jane@example.vn'),
        Origin: SITE,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(packagePutBody(await record('flow-goi'), { price_vnd: 149000 })),
    });
    expect(res.status).toBe(200);

    const after = await (await fetchPage('/dich-vu/flow-goi')).text();
    expect(after).toContain('149.000đ');
    expect(after).not.toContain('99.000đ');

    const { html } = await page('/admin/packages/flow-goi');
    expect(html).toMatch(/Lưu lần cuối \d{2}\/\d{2}\/\d{4} \d{2}:\d{2} bởi Jane/);
    // Island chỉ nhận bản ghi: email của người lưu không nằm trong props gửi xuống trình duyệt.
    expect(html).not.toContain('jane@example.vn');
  });
});
