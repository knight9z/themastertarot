// Trang Thông điệp vũ trụ quản trị (T5.15; PG-20) trên Worker đã build: đầu trang đếm theo
// all_count/active_count, bộ lọc và "Xem thêm" là link đọc phía server (`?filter`, `?page` cộng dồn,
// tham số lạ về mặc định), chỗ trống theo bộ lọc có "Xem tất cả", island BlessingList hydrate với
// props không có email, lời nhắc Q-A21 cho tài khoản Reader.
import { sql } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers, blessings } from '../../src/server/db/schema';
import { addAdminUser, addBlessings, db, snapshotDb } from '../workers/fixtures';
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
  await db().delete(blessings);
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
    .find((attrs) => attrs.includes('BlessingList'));

const rowIds = (html: string) => [...html.matchAll(/<li id="(b-\d+)"/g)].map((m) => m[1]);

/** `n` thông điệp đang bật bằng một câu lệnh; trả id mới nhất trước. */
async function seedMany(n: number): Promise<number[]> {
  await db().run(
    sql`with recursive n(i) as (select 1 union all select i + 1 from n where i < ${n})
        insert into blessings (text) select json_object('vi', 'Thông điệp ' || i) from n`,
  );
  const rows = await db().select({ id: blessings.id }).from(blessings);
  return rows.map((r) => r.id).sort((a, b) => b - a);
}

describe('/admin/blessings', () => {
  it('200, title, đầu trang "5 thông điệp, 3 đang bật", bộ lọc link có số; island hydrate, props không có email', async () => {
    await addBlessings([
      { text: 'Một' },
      { text: 'Hai', isActive: false },
      { text: 'Ba' },
      { text: 'Bốn', isActive: false },
      { text: 'Năm' },
    ]);
    const { status, html } = await page('/admin/blessings');
    expect(status).toBe(200);
    expect(html).toContain('<title>Thông điệp vũ trụ | Quản trị The Masters Tarot</title>');
    expect(html).toContain('<p class="meta bl-summary">5 thông điệp, 3 đang bật</p>');
    for (const href of [
      '/admin/blessings',
      '/admin/blessings?filter=active',
      '/admin/blessings?filter=inactive',
    ]) {
      expect(html).toContain(`href="${href}"`);
    }
    expect(rowIds(html)).toHaveLength(5);
    expect(html).not.toContain('class="more-row"');

    const attrs = island(html);
    expect(attrs).toBeDefined();
    expect(attrs).toMatch(/client="load"/);
    expect(attrs).toMatch(/component-url="\/_astro\/[^"]+\.js"/);
    expect(attrs).toContain('"all_count"');
    expect(attrs).not.toContain('@');
  });

  it('đầu trang giống nhau ở cả ba bộ lọc', async () => {
    await addBlessings([{ text: 'Một' }, { text: 'Hai', isActive: false }, { text: 'Ba' }]);
    for (const query of ['', '?filter=active', '?filter=inactive']) {
      const { html } = await page(`/admin/blessings${query}`);
      expect(html).toContain('<p class="meta bl-summary">3 thông điệp, 2 đang bật</p>');
    }
    expect(rowIds((await page('/admin/blessings?filter=inactive')).html)).toHaveLength(1);
  });

  it('?filter=inactive khi không có thông điệp đang tắt: ListBlank + "Xem tất cả"', async () => {
    await addBlessings([{ text: 'Một' }, { text: 'Hai' }]);
    const { status, html } = await page('/admin/blessings?filter=inactive');
    expect(status).toBe(200);
    expect(html).toContain('Không có thông điệp nào đang tắt');
    expect(html).toMatch(/<a class="btn-text" href="\/admin\/blessings">Xem tất cả<\/a>/);
    expect(rowIds(html)).toEqual([]);
  });

  it('?page=2 với 65 thông điệp: hiện 60 mục mới nhất, "Xem thêm" tới page=3#b-<mục thứ 61>; hàng đích (mục thứ 31) tabindex=-1', async () => {
    const ids = await seedMany(65);
    const { html } = await page('/admin/blessings?page=2');
    expect(rowIds(html)).toEqual(ids.slice(0, 60).map((id) => `b-${id}`));
    expect(html).toContain(`href="/admin/blessings?page=3#b-${ids[60]}"`);
    expect(html).toContain('Đang hiện 60/65 thông điệp');
    expect(html).toContain(
      `<li id="b-${ids[30]}" class="bl-item" data-active="true" tabindex="-1"`,
    );
  });

  it('tham số lạ: ?filter=xyz&page=-5 → Tất cả, trang 1 (30 mục)', async () => {
    const ids = await seedMany(31);
    const { status, html } = await page('/admin/blessings?filter=xyz&page=-5');
    expect(status).toBe(200);
    expect(rowIds(html)).toEqual(ids.slice(0, 30).map((id) => `b-${id}`));
    expect(html).toContain(`href="/admin/blessings?page=2#b-${ids[30]}"`);
    expect(html).toMatch(/<a href="\/admin\/blessings" aria-current="true">/);
  });

  it('chỉ còn một thông điệp đang bật: công tắc và nút Xoá aria-disabled kèm dòng giải thích', async () => {
    const [on] = await addBlessings([{ text: 'Một' }, { text: 'Hai', isActive: false }]);
    const { html } = await page('/admin/blessings');
    expect(html).toContain(`id="bl-${on}-lock"`);
    expect(html).toMatch(
      new RegExp(
        `id="bl-${on}-switch"[^>]*aria-disabled="true"[^>]*aria-describedby="bl-${on}-lock"`,
      ),
    );
  });

  it('tài khoản Reader: lời nhắc Q-A21, vẫn có ô Thêm thông điệp', async () => {
    const { status, html } = await page('/admin/blessings', 'meo@example.vn');
    expect(status).toBe(200);
    expect(html).toContain(
      'Theo thoả thuận của nhóm, thông điệp vũ trụ do chủ dự án nhập và sửa trên trang này.',
    );
    expect(html).toContain('Lưu thông điệp');
    expect(html).toContain('Chưa có thông điệp nào');
  });
});
