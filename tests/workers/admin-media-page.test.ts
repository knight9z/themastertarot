// Dữ liệu trang Thư viện ảnh và audio (T5.16, PG-21): đọc `?kind=` phía server (giá trị lạ → tất cả),
// loader mỏng gọi listMedia (T4.6) cho trang 1 của bộ lọc với page_size mặc định của API (trang sau do
// island đọc qua `GET /api/admin/media`, nên hai bên phải cùng cỡ trang). Mỗi file có nơi đang dùng
// (`used_in`, D-08) và người tải lên (`uploaded_by`); không có email nào khác.
import { eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadMediaPage, parseMediaQuery } from '../../src/server/admin/media';
import { media, readers } from '../../src/server/db/schema';
import { listMedia } from '../../src/server/modules/media/service';
import { addMedia, addToolPhoto, db, snapshotDb, testCfg } from './fixtures';

const query = (search: string) => parseMediaQuery(new URLSearchParams(search));

describe('parseMediaQuery', () => {
  it('không có tham số → tất cả', () => {
    expect(query('')).toEqual({ kind: null });
  });

  it('?kind=image, ?kind=audio', () => {
    expect(query('kind=image')).toEqual({ kind: 'image' });
    expect(query('kind=audio')).toEqual({ kind: 'audio' });
  });

  it('kind lạ (viết hoa, rỗng, dấu cách, tên khoá của object) → tất cả', () => {
    for (const bad of ['video', 'IMAGE', '', ' audio', 'toString', '__proto__', 'all']) {
      expect(query(`kind=${encodeURIComponent(bad)}`).kind).toBeNull();
    }
  });

  it('tham số lặp lại: lấy giá trị đầu', () => {
    expect(query('kind=audio&kind=image')).toEqual({ kind: 'audio' });
  });
});

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
  await db().delete(media);
});

describe('loadMediaPage (PG-21)', () => {
  it('trang 1 nguyên dạng listMedia, page_size 30 (bằng mặc định của API cho các trang sau)', async () => {
    for (let i = 0; i < 32; i++) await addMedia(i % 4 === 0 ? 'audio' : 'image');
    const view = await loadMediaPage(db(), testCfg, { kind: null });
    expect(view.kind).toBeNull();
    expect(view.initial).toEqual(await listMedia(db(), testCfg, { page: 1, pageSize: 30 }));
    expect(view.initial).toMatchObject({ page: 1, page_size: 30, total: 32 });
    expect(view.initial.items).toHaveLength(30);
  });

  it('?kind=audio: chỉ audio, total theo bộ lọc', async () => {
    await addMedia('image');
    await addMedia('audio');
    await addMedia('audio');
    const view = await loadMediaPage(db(), testCfg, { kind: 'audio' });
    expect(view.kind).toBe('audio');
    expect(view.initial.total).toBe(2);
    expect(view.initial.items.every((m) => m.kind === 'audio')).toBe(true);
  });

  it('file đang dùng có used_in (Reader, công cụ); mỗi file có uploaded_by; không có email nào khác', async () => {
    const free = await addMedia('image');
    const thumb = await addMedia('image');
    await db().update(readers).set({ thumbnailId: thumb }).where(eq(readers.id, 'meo'));
    const toolPhoto = await addToolPhoto('tarot-rider');

    const { initial } = await loadMediaPage(db(), testCfg, { kind: null });
    const byId = new Map(initial.items.map((m) => [m.id, m]));
    expect(byId.get(free)?.used_in).toEqual([]);
    expect(byId.get(thumb)?.used_in).toEqual([
      { entity_type: 'reader', entity_id: 'meo', label: 'Mèo' },
    ]);
    expect(byId.get(toolPhoto)?.used_in).toEqual([
      { entity_type: 'tool', entity_id: 'tarot-rider', label: 'Tarot Rider' },
    ]);
    expect(initial.items.every((m) => m.uploaded_by === 'fixture@example.vn')).toBe(true);
    expect(byId.get(thumb)?.url).toBe(`${testCfg.mediaBaseUrl}/images/${thumb}.webp`);

    const emails = new Set(JSON.stringify(initial).match(/[\w.+-]+@[\w.-]+/g));
    expect([...emails]).toEqual(['fixture@example.vn']);
  });

  it('thư viện trống: trang 1 rỗng, total 0', async () => {
    const view = await loadMediaPage(db(), testCfg, { kind: 'image' });
    expect(view.initial).toMatchObject({ items: [], page: 1, total: 0 });
  });
});
