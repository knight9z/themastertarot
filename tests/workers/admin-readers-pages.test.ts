// Dữ liệu trang Reader quản trị (T5.10; PG-11, PG-12): loader mỏng ghép listReadersForAdmin,
// getReaderForEdit (T4.9) với danh mục (listCatalogForAdmin, T4.7); lần lưu cuối qua toLastSavedView.
import { eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminApiContext } from '../../src/server/api/admin-route';
import { handleReaderUpdate } from '../../src/server/api/readers';
import {
  loadReaderCreatePage,
  loadReaderEditPage,
  loadReaderListPage,
} from '../../src/server/admin/readers';
import { adminUsers, readers } from '../../src/server/db/schema';
import { getReaderForEdit } from '../../src/server/modules/readers/service';
import type { AdminUser } from '../../src/shared/api-types';
import { readerMissingFields } from '../../src/shared/readiness';
import {
  addActiveReader,
  addAdminUser,
  addMedia,
  db,
  readerPutBody,
  snapshotDb,
  testCfg,
} from './fixtures';

const OWNER: AdminUser = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ dự án',
  role: 'owner',
  readerId: null,
};

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
});

async function saveReaderAs(user: AdminUser, id: string, patch: Record<string, unknown>) {
  const view = await getReaderForEdit(db(), testCfg, id);
  if (!view) throw new Error(`Không có Reader ${id}`);
  const ctx: AdminApiContext = {
    db: db(),
    cfg: testCfg,
    user,
    now: () => new Date('2026-12-02T01:05:00.000Z'),
    waitUntil: () => {},
    purge: vi.fn(async () => {}),
  };
  const res = await handleReaderUpdate(
    id,
    new Request(`https://admin.example.test/api/admin/readers/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(readerPutBody(view.record, patch)),
    }),
    ctx,
    'req-readers-pages',
  );
  if (res.status !== 200) throw new Error(`Lưu Reader ${id}: ${res.status} ${await res.text()}`);
}

/** Số mục thiếu tính lại từ bản ghi đầy đủ (ảnh bộ bài = ảnh công cụ + ảnh riêng). */
async function expectedMissing(id: string): Promise<number> {
  const view = await getReaderForEdit(db(), testCfg, id);
  if (!view) throw new Error(`Không có Reader ${id}`);
  const r = view.record;
  return readerMissingFields({
    shortBio: r.short_bio,
    fullBio: r.full_bio,
    specialties: r.specialties,
    thumbnailId: r.thumbnail?.id ?? null,
    introAudioId: r.intro_audio?.id ?? null,
    toolIds: r.tool_ids,
    deckPhotoCount: view.tool_photos.length + r.deck_photos.length,
  }).length;
}

describe('loadReaderListPage (PG-11)', () => {
  it('đủ Reader theo sort_order; "Còn thiếu N mục" bằng readerMissingFields(...).length', async () => {
    await addActiveReader({ id: 'du-noi-dung', sortOrder: 0 });
    await db().update(readers).set({ sortOrder: 5 }).where(eq(readers.id, 'meo'));

    const { items } = await loadReaderListPage(db(), testCfg, OWNER);

    expect(items.map((i) => i.id)).toEqual(['du-noi-dung', 'lan-uyen', 'jane', 'meo']);
    for (const item of items) expect(item.missingCount).toBe(await expectedMissing(item.id));
    expect(items[0]).toMatchObject({ isActive: true, missingCount: 0, mine: false });
    expect(items.find((i) => i.id === 'meo')).toMatchObject({
      name: 'Mèo',
      href: '/admin/readers/meo',
      sub: 'Trung Hoa, Trương Quả Lão',
      thumbnailUrl: null,
      isActive: false,
    });
    expect(items.find((i) => i.id === 'meo')?.missingCount).toBeGreaterThan(0);
  });

  it('ảnh đại diện có URL; tài khoản Reader thấy "Hồ sơ của bạn" đúng ở hàng của mình', async () => {
    const thumbnailId = await addMedia('image');
    await db().update(readers).set({ thumbnailId }).where(eq(readers.id, 'jane'));
    const jane: AdminUser = { ...OWNER, id: 2, role: 'reader', readerId: 'jane' };

    const { items } = await loadReaderListPage(db(), testCfg, jane);

    expect(items.filter((i) => i.mine).map((i) => i.id)).toEqual(['jane']);
    expect(items.find((i) => i.id === 'jane')?.thumbnailUrl).toBe(
      `https://media.example.test/images/${thumbnailId}.webp`,
    );
  });
});

describe('loadReaderEditPage, loadReaderCreatePage (PG-12)', () => {
  it('id không có → null (trang hiện AccessGate 404 trong khung)', async () => {
    expect(await loadReaderEditPage(db(), testCfg, OWNER, 'khong-co')).toBeNull();
  });

  it('dữ liệu ban đầu: bản ghi từ getReaderForEdit, dòng chảy và công cụ theo thứ tự, không kèm usages', async () => {
    const view = await loadReaderEditPage(db(), testCfg, OWNER, 'meo');
    expect(view?.reader).toEqual(await getReaderForEdit(db(), testCfg, 'meo'));
    expect(view?.lineages.map((l) => l.id)).toEqual(['greek', 'egyptian', 'chinese']);
    expect(view?.lineages.every((l) => !('usages' in l))).toBe(true);
    expect(view?.tools.length).toBeGreaterThan(0);
    expect(view?.tools.every((t) => !('usages' in t))).toBe(true);
    expect(view?.lastSaved).toBeNull();
  });

  it('thêm mới: không có bản ghi, không có lần lưu cuối, vẫn có dòng chảy và công cụ', async () => {
    const view = await loadReaderCreatePage(db(), testCfg, OWNER);
    expect(view.reader).toBeNull();
    expect(view.lastSaved).toBeNull();
    expect(view.lineages).toHaveLength(3);
    expect(view.tools.length).toBeGreaterThan(0);
    expect(view.mine).toBe(false);
    expect(view.agreementNote).toBe(false);
  });

  it('lần lưu cuối: tên hiển thị của người lưu; người đó bị xoá khỏi admin_users → email', async () => {
    const meo = await addAdminUser({
      email: 'meo-pages@example.vn',
      displayName: 'Mèo (tài khoản)',
      role: 'reader',
      readerId: 'meo',
    });
    await saveReaderAs(meo, 'meo', { short_bio: { vi: 'Mô tả mới' } });

    const named = await loadReaderEditPage(db(), testCfg, OWNER, 'meo');
    expect(named?.lastSaved).toEqual({ at: '02/12/2026 08:05', by: 'Mèo (tài khoản)' });

    await db().delete(adminUsers).where(eq(adminUsers.id, meo.id));
    const removed = await loadReaderEditPage(db(), testCfg, OWNER, 'meo');
    expect(removed?.lastSaved).toEqual({ at: '02/12/2026 08:05', by: 'meo-pages@example.vn' });
  });

  it('Q-A21: Reader jane mở hồ sơ meo → lời nhắc, vẫn có dữ liệu để sửa; mở hồ sơ của mình → "Hồ sơ của tôi"', async () => {
    const jane: AdminUser = { ...OWNER, id: 3, role: 'reader', readerId: 'jane' };

    const others = await loadReaderEditPage(db(), testCfg, jane, 'meo');
    expect(others).toMatchObject({ agreementNote: true, mine: false });
    expect(others?.reader?.record.id).toBe('meo');

    const own = await loadReaderEditPage(db(), testCfg, jane, 'jane');
    expect(own).toMatchObject({ agreementNote: false, mine: true });

    const owner = await loadReaderEditPage(db(), testCfg, OWNER, 'meo');
    expect(owner).toMatchObject({ agreementNote: false, mine: false });
  });
});
