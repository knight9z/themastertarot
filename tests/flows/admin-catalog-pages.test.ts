// Trang Danh mục và Chủ đề quản trị (T5.12; PG-15, PG-16) trên Worker đã build: render phía server
// (mỗi dòng chảy có "Dùng trong hồ sơ: …", dữ liệu island mang `usages` để mở "Chưa xoá được" không
// cần gọi DELETE), BoundaryNote và link sửa câu ranh giới, lời nhắc Q-A21. Chủ đề tình cảm lọt vào D1
// vẫn hiện, gắn RuleMessage, để chủ dự án đổi tên hoặc xoá; xếp lại thứ tự chủ đề vẫn lưu được.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers, topics } from '../../src/server/db/schema';
import { addAdminUser, db, snapshotDb } from '../workers/fixtures';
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

describe('/admin/catalog', () => {
  it('200, title, ba tab link, mỗi dòng chảy có "Dùng trong hồ sơ: …"', async () => {
    const { status, html } = await page('/admin/catalog');
    expect(status).toBe(200);
    expect(html).toContain('<title>Danh mục | Quản trị The Masters Tarot</title>');
    for (const tab of ['dong-chay', 'cong-cu', 'nhom-dich-vu']) {
      expect(html).toContain(`href="/admin/catalog#${tab}"`);
    }
    const uses = [...html.matchAll(/<p class="cl-use">([^<]*)<\/p>/g)].map((m) => m[1]);
    // Ba dòng chảy (theo sort_order), rồi sáu công cụ, rồi ba nhóm.
    expect(uses.slice(0, 3)).toEqual([
      'Dùng trong hồ sơ: Lan Uyên',
      'Dùng trong hồ sơ: Jane',
      'Dùng trong hồ sơ: Mèo',
    ]);
    expect(uses).toContain('3 gói: Tarot basic, Bản đồ sao cơ bản, Tarot chuyên sâu');
  });

  it('dữ liệu island: công cụ đang dùng có `usages` (mở "Chưa xoá được" trước khi gọi DELETE), không có email', async () => {
    const { html } = await page('/admin/catalog');
    const props = [...html.matchAll(/<astro-island[^>]*props="([^"]*)"/g)]
      .map((m) => decode(m[1] ?? ''))
      .find((p) => p.includes('"catalog"'));
    expect(props).toContain('"usages"');
    expect(props).toContain('tarot-rider');
    expect(props).toContain('"jane"');
    expect(props).not.toContain('@example.vn');
  });

  it('tài khoản Reader: lời nhắc Q-A21 ở Nhóm dịch vụ, vẫn sửa được', async () => {
    const { status, html } = await page('/admin/catalog', 'meo@example.vn');
    expect(status).toBe(200);
    expect(html).toContain('Theo thoả thuận của nhóm, nhóm dịch vụ và gói do chủ dự án sửa.');
    expect(html).toContain('Thêm nhóm dịch vụ');
  });
});

describe('/admin/topics', () => {
  it('200, BoundaryNote có link sửa câu ranh giới; sáu chủ đề', async () => {
    const { status, html } = await page('/admin/topics');
    expect(status).toBe(200);
    expect(html).toContain('<title>Chủ đề | Quản trị The Masters Tarot</title>');
    expect(html).toContain('class="boundary-note"');
    expect(html).toContain('Không xem về tình cảm');
    expect(html).toContain('href="/admin/content/scope_disclaimer"');
    const names = [...html.matchAll(/<p class="cl-name">([^<]*)<\/p>/g)].map((m) => m[1]);
    expect(names).toEqual([
      'Phát triển bản thân',
      'Công việc',
      'Kinh doanh',
      'Gia đình',
      'Các mối quan hệ',
      'Tài chính',
    ]);
    expect(html).not.toContain('class="rule-msg"');
    expect(html).not.toContain('Theo thoả thuận của nhóm, danh sách chủ đề do chủ dự án sửa.');
  });

  it('chủ đề tình cảm lọt vào D1: dòng hiện kèm RuleMessage; xếp lại đủ id (kể cả dòng đó) → 200', async () => {
    await db()
      .insert(topics)
      .values({ id: 'hen-ho', name: { vi: 'Tình cảm, hẹn hò' }, sortOrder: 7 });
    const { html } = await page('/admin/topics');
    const rows = [...html.matchAll(/<li class="cl-row">([\s\S]*?)<\/li>/g)].map((m) => m[1] ?? '');
    const flagged = rows.filter((r) => r.includes('class="rule-msg"'));
    expect(flagged).toHaveLength(1);
    expect(flagged[0]).toContain('<p class="cl-name">Tình cảm, hẹn hò</p>');

    // Mã các dòng lấy từ nút Sửa trên trang, như island gửi khi bấm lên/xuống.
    const ids = [...html.matchAll(/id="cl-topics-([^"]+)-edit"/g)].map((m) => m[1] ?? '');
    expect(ids).toHaveLength(7);
    expect(ids).toContain('hen-ho');
    const res = await fetchPage('/api/admin/sort-order/topics', {
      method: 'PUT',
      headers: {
        'Cf-Access-Jwt-Assertion': await sign('owner@example.vn'),
        Origin: 'https://example.com',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ids: [...ids].reverse() }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ids: [...ids].reverse() });
  });

  it('tài khoản Reader: lời nhắc Q-A21', async () => {
    const { html } = await page('/admin/topics', 'meo@example.vn');
    expect(html).toContain('Theo thoả thuận của nhóm, danh sách chủ đề do chủ dự án sửa.');
  });
});
