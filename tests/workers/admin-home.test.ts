// Dữ liệu trang đầu quản trị (PG-10, T5.7): thẻ "Hồ sơ của tôi" đọc bằng getReaderForEdit (T4.9),
// lần lưu cuối qua toLastSavedView; không có SQL riêng (F48).
import { vi } from 'vitest';
import { describe, expect, it } from 'vitest';
import type { AdminApiContext } from '../../src/server/api/admin-route';
import { handleReaderUpdate } from '../../src/server/api/readers';
import { loadAdminHome } from '../../src/server/admin/home';
import { getReaderForEdit } from '../../src/server/modules/readers/service';
import type { AdminUser } from '../../src/shared/api-types';
import { addAdminUser, addMedia, countingDb, db, testCfg } from './fixtures';

const OWNER: AdminUser = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ dự án',
  role: 'owner',
  readerId: null,
};

async function saveReaderAs(user: AdminUser, id: string, patch: Record<string, unknown>) {
  const view = await getReaderForEdit(db(), testCfg, id);
  if (!view) throw new Error(`Không có Reader ${id}`);
  const { record } = view;
  const ctx: AdminApiContext = {
    db: db(),
    cfg: testCfg,
    user,
    now: () => new Date('2026-12-02T01:05:00.000Z'),
    waitUntil: () => {},
    purge: vi.fn(async () => {}),
  };
  const body = {
    display_name: record.display_name,
    lineage_id: record.lineage_id,
    short_bio: record.short_bio,
    full_bio: record.full_bio,
    specialties: record.specialties,
    suited_audience: record.suited_audience,
    tool_ids: record.tool_ids,
    thumbnail_id: record.thumbnail?.id ?? null,
    intro_audio_id: record.intro_audio?.id ?? null,
    connection_audio_id: record.connection_audio?.id ?? null,
    deck_photo_ids: record.deck_photos.map((p) => p.id),
    is_active: record.is_active,
    expected_updated_at: record.updated_at,
    ...patch,
  };
  const res = await handleReaderUpdate(
    id,
    new Request(`https://admin.example.test/api/admin/readers/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    ctx,
    'req-home',
  );
  if (res.status !== 200) throw new Error(`Lưu Reader ${id}: ${res.status} ${await res.text()}`);
}

describe('loadAdminHome', () => {
  it('owner không gắn hồ sơ: không có thẻ, không có thông báo, lời chào chung', async () => {
    expect(await loadAdminHome(db(), testCfg, OWNER)).toEqual({
      greetingName: null,
      myProfile: null,
      unlinked: false,
      agreementNote: false,
    });
  });

  it('Reader gắn meo đã lưu hồ sơ một lần → thẻ có ảnh, tên, trạng thái, lần lưu cuối bởi tên hiển thị', async () => {
    const meo = await addAdminUser({
      email: 'meo-home@example.vn',
      displayName: 'Mèo (tài khoản)',
      role: 'reader',
      readerId: 'meo',
    });
    const thumbnailId = await addMedia('image');
    await saveReaderAs(meo, 'meo', { thumbnail_id: thumbnailId });

    const view = await loadAdminHome(db(), testCfg, meo);
    expect(view.greetingName).toBe('Mèo (tài khoản)');
    expect(view.unlinked).toBe(false);
    expect(view.agreementNote).toBe(true);
    expect(view.myProfile).toEqual({
      id: 'meo',
      displayName: 'Mèo',
      thumbnailUrl: `https://media.example.test/images/${thumbnailId}.webp`,
      isActive: false,
      lastSaved: { at: '02/12/2026 08:05', by: 'Mèo (tài khoản)' },
    });
  });

  it('chỉ dùng hàm đọc của service: một batch đọc, một truy vấn lần lưu cuối', async () => {
    const { db: counted, counts } = countingDb();
    await loadAdminHome(counted, testCfg, { ...OWNER, readerId: 'jane' });
    expect(counts.batch).toBe(1);
    expect(counts.direct).toBe(1);
  });

  it('Reader chưa gắn hồ sơ → unlinked, không có thẻ', async () => {
    const reader: AdminUser = { ...OWNER, id: 9, role: 'reader', displayName: 'Mới' };
    expect(await loadAdminHome(db(), testCfg, reader)).toEqual({
      greetingName: 'Mới',
      myProfile: null,
      unlinked: true,
      agreementNote: true,
    });
  });

  it('Reader gắn hồ sơ không còn (null) → coi như chưa gắn', async () => {
    const reader: AdminUser = { ...OWNER, role: 'reader', readerId: 'da-xoa', displayName: 'X' };
    const view = await loadAdminHome(db(), testCfg, reader);
    expect(view.myProfile).toBeNull();
    expect(view.unlinked).toBe(true);
  });
});
