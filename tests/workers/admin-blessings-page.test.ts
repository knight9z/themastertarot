// Dữ liệu trang Thông điệp vũ trụ quản trị (T5.15, PG-20): đọc `?filter` và `?page` phía server (giá
// trị lạ về mặc định, số trang chặn trong 1..LIMITS.blessingMaxPages), gọi listBlessingsForAdmin
// với trang cộng dồn N × 30 dòng, mục đầu tiên của lần "Xem thêm" kế tiếp (`nextId`), số đếm đầu trang
// như nhau ở cả ba bộ lọc, lời nhắc Q-A21 cho tài khoản Reader.
import { sql } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadBlessingsPage, parseBlessingsQuery } from '../../src/server/admin/blessings';
import { blessings } from '../../src/server/db/schema';
import type { AdminUser } from '../../src/shared/api-types';
import { BLESSING_FILTERS } from '../../src/shared/enums';
import { LIMITS } from '../../src/shared/limits';
import { addBlessings, db, snapshotDb } from './fixtures';

const OWNER: AdminUser = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ dự án',
  role: 'owner',
  readerId: null,
};
const MEO: AdminUser = { ...OWNER, id: 2, role: 'reader', readerId: 'meo' };

const query = (search: string) => parseBlessingsQuery(new URLSearchParams(search));

describe('parseBlessingsQuery', () => {
  it('không có tham số → tất cả, trang 1', () => {
    expect(query('')).toEqual({ filter: 'all', page: 1 });
  });

  it('đọc đúng bộ lọc và số trang', () => {
    expect(query('filter=active&page=2')).toEqual({ filter: 'active', page: 2 });
    expect(query('filter=inactive')).toEqual({ filter: 'inactive', page: 1 });
    expect(query('page=3&filter=all')).toEqual({ filter: 'all', page: 3 });
  });

  it('bộ lọc lạ (kể cả viết hoa, rỗng, tên khoá của object) → all', () => {
    for (const bad of ['on', 'ACTIVE', '', 'toString', '__proto__', 'inactive ']) {
      expect(query(`filter=${encodeURIComponent(bad)}`).filter).toBe('all');
    }
  });

  it('page không phải số nguyên dương → 1 (chữ, 0, âm, thập phân, dấu cách, rỗng, số mũ)', () => {
    for (const bad of ['abc', '0', '-1', '-0', '2.5', ' 2', '2 ', '', '1e3', '0x10', '+2', 'NaN']) {
      expect(query(`page=${encodeURIComponent(bad)}`).page).toBe(1);
    }
  });

  it(`page quá lớn → chặn ở ${LIMITS.blessingMaxPages} (D1 không bao giờ bị đòi trang không giới hạn)`, () => {
    expect(query(`page=${LIMITS.blessingMaxPages}`).page).toBe(LIMITS.blessingMaxPages);
    expect(query(`page=${LIMITS.blessingMaxPages + 1}`).page).toBe(LIMITS.blessingMaxPages);
    expect(query('page=999999999999999999999999').page).toBe(LIMITS.blessingMaxPages);
    expect(query('page=0005').page).toBe(5);
  });

  it('tham số lặp lại: lấy giá trị đầu', () => {
    expect(query('filter=inactive&filter=active&page=2&page=9')).toEqual({
      filter: 'inactive',
      page: 2,
    });
  });
});

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
  await db().delete(blessings);
});

/** `n` thông điệp "Thông điệp 1" … "Thông điệp n" (id tăng dần); `inactive`: số thứ tự đang tắt. */
async function seed(n: number, inactive: number[] = []): Promise<number[]> {
  return addBlessings(
    Array.from({ length: n }, (_, i) => ({
      text: `Thông điệp ${i + 1}`,
      isActive: !inactive.includes(i + 1),
    })),
  );
}

describe('loadBlessingsPage (PG-20)', () => {
  it('trang 1: 30 mục mới nhất trước, page_size 30, nextId là mục thứ 31', async () => {
    const ids = await seed(45);
    const view = await loadBlessingsPage(db(), OWNER, { filter: 'all', page: 1 });
    const newestFirst = [...ids].reverse();
    expect(view.filter).toBe('all');
    expect(view.initial.items.map((b) => b.id)).toEqual(newestFirst.slice(0, 30));
    expect(view.initial).toMatchObject({ page: 1, page_size: 30, total: 45 });
    expect(view.nextId).toBe(newestFirst[30]);
  });

  it('?page=2 → mục 1–60 (cộng dồn), nextId là mục thứ 61', async () => {
    const ids = await seed(65);
    const view = await loadBlessingsPage(db(), OWNER, { filter: 'all', page: 2 });
    const newestFirst = [...ids].reverse();
    expect(view.initial.items.map((b) => b.id)).toEqual(newestFirst.slice(0, 60));
    expect(view.initial).toMatchObject({ page: 1, page_size: 60, total: 65 });
    expect(view.nextId).toBe(newestFirst[60]);
  });

  it('đã hiện hết → nextId null', async () => {
    await seed(60);
    const view = await loadBlessingsPage(db(), OWNER, { filter: 'all', page: 2 });
    expect(view.initial.items).toHaveLength(60);
    expect(view.nextId).toBeNull();
  });

  it('đầu trang: all_count, active_count như nhau ở cả ba bộ lọc; total theo bộ lọc', async () => {
    await seed(5, [2, 4]);
    const views = await Promise.all(
      BLESSING_FILTERS.map((filter) => loadBlessingsPage(db(), OWNER, { filter, page: 1 })),
    );
    for (const view of views) {
      expect([view.initial.all_count, view.initial.active_count]).toEqual([5, 3]);
    }
    expect(views.map((v) => v.initial.total)).toEqual([5, 3, 2]);
    expect(views[1]?.initial.items.every((b) => b.is_active)).toBe(true);
    expect(views[2]?.initial.items.map((b) => b.text.vi)).toEqual(['Thông điệp 4', 'Thông điệp 2']);
  });

  it('bộ lọc Đang tắt khi không có thông điệp nào đang tắt: danh sách trống, đếm vẫn đủ', async () => {
    await seed(3);
    const view = await loadBlessingsPage(db(), OWNER, { filter: 'inactive', page: 1 });
    expect(view.initial.items).toEqual([]);
    expect(view.initial).toMatchObject({ total: 0, all_count: 3, active_count: 3 });
    expect(view.nextId).toBeNull();
  });

  it(`?page quá lớn: D1 trả nhiều nhất ${LIMITS.blessingMaxPages} × 30 dòng, không có "Xem thêm"`, async () => {
    const cap = LIMITS.blessingMaxPages * LIMITS.blessingPage;
    // Thêm cap + 5 dòng bằng một câu lệnh (insert từng dòng quá chậm).
    await db().run(
      sql`with recursive n(i) as (select 1 union all select i + 1 from n where i < ${cap + 5})
          insert into blessings (text) select json_object('vi', 'Thông điệp ' || i) from n`,
    );
    const view = await loadBlessingsPage(db(), OWNER, query('page=999999'));
    expect(view.initial.page_size).toBe(cap);
    expect(view.initial.items).toHaveLength(cap);
    expect(view.initial.total).toBe(cap + 5);
    expect(view.nextId).toBeNull();
  });

  it('Q-A21: tài khoản Reader thấy lời nhắc, chủ dự án thì không; không có email trong dữ liệu', async () => {
    await seed(2);
    const reader = await loadBlessingsPage(db(), MEO, { filter: 'all', page: 1 });
    const owner = await loadBlessingsPage(db(), OWNER, { filter: 'all', page: 1 });
    expect(reader.agreementNote).toBe(true);
    expect(owner.agreementNote).toBe(false);
    expect(JSON.stringify(reader)).not.toContain('@');
  });
});
