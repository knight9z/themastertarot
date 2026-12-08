// API danh mục (api-specification.md mục 6.5): dòng chảy, công cụ (kèm ảnh), nhóm dịch vụ.
// Xoá mục đang dùng → 409 IN_USE có `usages` (D-17); bớt ảnh công cụ không được làm Reader đang
// hiện mất hết ảnh bộ bài (VAL-13); mọi ghi qua commitWrite (audit + xoá cache, AC chung M4).
import { env } from 'cloudflare:workers';
import { and, count, eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminApiContext } from '../../src/server/api/admin-route';
import {
  handleCatalogCreate,
  handleCatalogDelete,
  handleCatalogUpdate,
  type CatalogCollection,
} from '../../src/server/api/catalog';
import { createDb, type Database } from '../../src/server/db/client';
import {
  auditLog,
  categories,
  lineages,
  media,
  readerDeckPhotos,
  readers,
  readerTools,
  toolPhotos,
  tools,
} from '../../src/server/db/schema';
import { listCatalogForAdmin } from '../../src/server/modules/catalog/service';
import { te } from '../../src/i18n/t';
import type {
  ApiErrorBody,
  CategoryRecord,
  LineageRecord,
  ToolRecord,
} from '../../src/shared/api-types';
import {
  addActivePackage,
  addActiveReader,
  addMedia,
  addToolPhoto,
  countingDb,
  db,
  interleavedDb,
  testCfg,
} from './fixtures';

const NOW = new Date('2026-12-02T01:00:00.000Z');
const NOW_ISO = NOW.toISOString();
const SITE = 'https://admin.example.test';
const REQUEST_ID = 'req-catalog';

const USER = {
  id: 1,
  email: 'lan-uyen@example.vn',
  displayName: 'Lan Uyên',
  role: 'reader' as const,
  readerId: 'lan-uyen',
};

function harness(database: Database = db()) {
  const pending: Promise<unknown>[] = [];
  const purge = vi.fn<(tags: string[]) => Promise<void>>(async () => {});
  const ctx: AdminApiContext = {
    db: database,
    cfg: testCfg,
    user: USER,
    now: () => NOW,
    waitUntil: (p) => void pending.push(p),
    purge,
  };
  return { ctx, purge, settle: async () => void (await Promise.all(pending)) };
}

const jsonRequest = (method: string, path: string, body: unknown) =>
  new Request(`${SITE}/api/admin/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const create = (collection: CatalogCollection, body: unknown, ctx = harness().ctx) =>
  handleCatalogCreate(collection, jsonRequest('POST', collection, body), ctx, REQUEST_ID);

const update = (collection: CatalogCollection, id: string, body: unknown, ctx = harness().ctx) =>
  handleCatalogUpdate(
    collection,
    id,
    jsonRequest('PUT', `${collection}/${id}`, body),
    ctx,
    REQUEST_ID,
  );

const remove = (collection: CatalogCollection, id: string, ctx = harness().ctx) =>
  handleCatalogDelete(collection, id, ctx, REQUEST_ID);

async function errorOf(res: Response): Promise<ApiErrorBody['error']> {
  return ((await res.json()) as ApiErrorBody).error;
}

async function auditRows(entityId: string) {
  return db().select().from(auditLog).where(eq(auditLog.entityId, entityId));
}

async function auditCount(): Promise<number> {
  const [row] = await db().select({ n: count() }).from(auditLog);
  return row?.n ?? 0;
}

async function photoIdsOf(toolId: string): Promise<string[]> {
  const rows = await db()
    .select()
    .from(toolPhotos)
    .where(eq(toolPhotos.toolId, toolId))
    .orderBy(toolPhotos.sortOrder);
  return rows.map((r) => r.mediaId);
}

/** Không có dòng audit_log mới và cache không bị xoá sau `run`. */
async function expectNoWrite(run: (ctx: AdminApiContext) => Promise<Response>): Promise<Response> {
  const { ctx, purge } = harness();
  const before = await auditCount();
  const res = await run(ctx);
  expect(await auditCount()).toBe(before);
  expect(purge).not.toHaveBeenCalled();
  return res;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('POST /api/admin/lineages', () => {
  it("id='hy-lap' → 201 bản ghi đầy đủ ở cuối danh sách; một dòng audit; xoá cache", async () => {
    const { ctx, purge, settle } = harness();
    const res = await create(
      'lineages',
      { id: 'hy-lap', name: { vi: 'Hy Lạp (mới)' }, figure: { vi: 'Athena' } },
      ctx,
    );
    expect(res.status).toBe(201);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const record = (await res.json()) as LineageRecord;
    expect(record).toEqual({
      id: 'hy-lap',
      name: { vi: 'Hy Lạp (mới)' },
      figure: { vi: 'Athena' },
      // Dữ liệu khởi tạo có 3 dòng chảy, sort_order 1–3.
      sort_order: 4,
      created_at: NOW_ISO,
      updated_at: NOW_ISO,
    });
    const audit = await auditRows('hy-lap');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      action: 'create',
      entityType: 'lineage',
      actorEmail: USER.email,
      beforeJson: null,
    });
    expect(JSON.parse(String(audit[0]?.afterJson))).toEqual(record);
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);
  });

  it('tạo trùng id → 409 ID_TAKEN, không ghi', async () => {
    const res = await expectNoWrite((ctx) =>
      create('lineages', { id: 'greek', name: { vi: 'Trùng' }, figure: { vi: 'X' } }, ctx),
    );
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('ID_TAKEN');
  });

  it("id='Hy Lap' → 400 invalid_format", async () => {
    const res = await expectNoWrite((ctx) =>
      create('lineages', { id: 'Hy Lap', name: { vi: 'Hy Lạp' }, figure: { vi: 'A' } }, ctx),
    );
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.fields).toEqual([
      { path: 'id', code: 'invalid_format', message: te('invalid_format') },
    ]);
  });

  it('người khác tạo cùng id ngay trước khi ghi → vẫn 409 ID_TAKEN', async () => {
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .insert(lineages)
          .values({ id: 'dua-nhau', name: { vi: 'Người kia' }, figure: { vi: 'X' } });
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const res = await create(
      'lineages',
      { id: 'dua-nhau', name: { vi: 'Của tôi' }, figure: { vi: 'Y' } },
      ctx,
    );
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('ID_TAKEN');
    const row = await db().select().from(lineages).where(eq(lineages.id, 'dua-nhau')).get();
    expect(row?.name).toEqual({ vi: 'Người kia' });
    expect(await auditRows('dua-nhau')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });
});

describe('PUT /api/admin/lineages/{id}', () => {
  it('đúng expected_updated_at → 200 bản ghi mới, audit có bản trước và sau', async () => {
    await create('lineages', { id: 'sua-ten', name: { vi: 'Cũ' }, figure: { vi: 'A' } });
    const before = await db().select().from(lineages).where(eq(lineages.id, 'sua-ten')).get();
    const later = new Date('2026-12-03T00:00:00.000Z');
    const { ctx, purge, settle } = harness();
    ctx.now = () => later;

    const res = await update(
      'lineages',
      'sua-ten',
      {
        name: { vi: 'Mới', en: 'New' },
        figure: { vi: 'B' },
        expected_updated_at: before?.updatedAt,
      },
      ctx,
    );
    expect(res.status).toBe(200);
    const record = (await res.json()) as LineageRecord;
    expect(record).toMatchObject({
      id: 'sua-ten',
      name: { vi: 'Mới', en: 'New' },
      figure: { vi: 'B' },
      sort_order: before?.sortOrder,
      created_at: before?.createdAt,
      updated_at: later.toISOString(),
    });
    const audit = (await auditRows('sua-ten')).filter((r) => r.action === 'update');
    expect(audit).toHaveLength(1);
    expect(JSON.parse(String(audit[0]?.beforeJson))).toMatchObject({ name: { vi: 'Cũ' } });
    expect(JSON.parse(String(audit[0]?.afterJson))).toEqual(record);
    await settle();
    expect(purge).toHaveBeenCalledOnce();
  });

  it('sai expected_updated_at → 409 STALE_WRITE; thiếu → 400; không ghi', async () => {
    const body = { name: { vi: 'Không lưu' }, figure: { vi: 'X' } };
    const stale = await expectNoWrite((ctx) =>
      update(
        'lineages',
        'greek',
        { ...body, expected_updated_at: '2000-01-01T00:00:00.000Z' },
        ctx,
      ),
    );
    expect(stale.status).toBe(409);
    expect((await errorOf(stale)).code).toBe('STALE_WRITE');

    const missing = await expectNoWrite((ctx) => update('lineages', 'greek', body, ctx));
    expect(missing.status).toBe(400);
    expect((await errorOf(missing)).fields?.[0]).toMatchObject({
      path: 'expected_updated_at',
      code: 'required',
    });
    const greek = await db().select().from(lineages).where(eq(lineages.id, 'greek')).get();
    expect(greek?.name).toEqual({ vi: 'Hy Lạp' });
  });

  it('id không có → 404 NOT_FOUND', async () => {
    const res = await update('lineages', 'khong-co', {
      name: { vi: 'X' },
      figure: { vi: 'Y' },
      expected_updated_at: NOW_ISO,
    });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/admin/lineages/{id}', () => {
  it('còn Reader → 409 IN_USE, usages liệt kê Reader theo thứ tự hiển thị; không ghi', async () => {
    const res = await expectNoWrite((ctx) => remove('lineages', 'chinese', ctx));
    expect(res.status).toBe(409);
    const error = await errorOf(res);
    expect(error.code).toBe('IN_USE');
    expect(error.fields).toBeUndefined();
    expect(error.usages).toEqual([{ entity_type: 'reader', entity_id: 'meo', label: 'Mèo' }]);
  });

  it('không còn dùng → 204, mất dòng, một dòng audit có bản trước; xoá cache', async () => {
    await create('lineages', { id: 'se-xoa', name: { vi: 'Sẽ xoá' }, figure: { vi: 'A' } });
    const { ctx, purge, settle } = harness();
    const res = await remove('lineages', 'se-xoa', ctx);
    expect(res.status).toBe(204);
    expect(await db().select().from(lineages).where(eq(lineages.id, 'se-xoa')).get()).toBe(
      undefined,
    );
    const audit = (await auditRows('se-xoa')).filter((r) => r.action === 'delete');
    expect(audit).toHaveLength(1);
    expect(JSON.parse(String(audit[0]?.beforeJson))).toMatchObject({ id: 'se-xoa' });
    expect(audit[0]?.afterJson).toBeNull();
    await settle();
    expect(purge).toHaveBeenCalledOnce();
  });

  it('id không có → 404 NOT_FOUND', async () => {
    const res = await remove('lineages', 'khong-co');
    expect(res.status).toBe(404);
    expect((await errorOf(res)).code).toBe('NOT_FOUND');
  });

  it('Reader được gán dòng chảy ngay trước khi xoá → vẫn 409 IN_USE có usages', async () => {
    await create('lineages', { id: 'vua-gan', name: { vi: 'Vừa gán' }, figure: { vi: 'A' } });
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .insert(readers)
          .values({ id: 'reader-dua', displayName: 'Reader đua', lineageId: 'vua-gan' });
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const res = await remove('lineages', 'vua-gan', ctx);
    expect(res.status).toBe(409);
    expect((await errorOf(res)).usages).toEqual([
      { entity_type: 'reader', entity_id: 'reader-dua', label: 'Reader đua' },
    ]);
    expect(purge).not.toHaveBeenCalled();
  });
});

describe('/api/admin/tools', () => {
  it('POST có ảnh → 201, photos theo thứ tự gửi lên; tool_photos có sort_order', async () => {
    const [a, b] = [await addMedia('image'), await addMedia('image')];
    const res = await create('tools', {
      id: 'tarot-moi',
      name: { vi: 'Tarot mới' },
      type: 'tarot_deck',
      photo_ids: [b, a],
    });
    expect(res.status).toBe(201);
    const record = (await res.json()) as ToolRecord;
    expect(record).toMatchObject({
      id: 'tarot-moi',
      name: { vi: 'Tarot mới' },
      type: 'tarot_deck',
      sort_order: 7,
      created_at: NOW_ISO,
      updated_at: NOW_ISO,
    });
    expect(record.photos.map((p) => p.id)).toEqual([b, a]);
    expect(record.photos[0]).toEqual({
      id: b,
      url: `${testCfg.mediaBaseUrl}/images/${b}.webp`,
      kind: 'image',
      original_filename: null,
      content_type: 'image/webp',
      size_bytes: 1024,
      width: 800,
      height: 1200,
    });
    expect(await photoIdsOf('tarot-moi')).toEqual([b, a]);
    const audit = await auditRows('tarot-moi');
    expect(audit).toHaveLength(1);
    expect(JSON.parse(String(audit[0]?.afterJson))).toMatchObject({ photo_ids: [b, a] });
  });

  it("type='crystal' → 400; photo_ids trỏ tới audio → wrong_media_kind; trùng → duplicate; 21 ảnh → 400", async () => {
    const image = await addMedia('image');
    const audio = await addMedia('audio');
    const base = { id: 'cong-cu-loi', name: { vi: 'Lỗi' }, type: 'tarot_deck' };

    const crystal = await expectNoWrite((ctx) =>
      create('tools', { ...base, type: 'crystal' }, ctx),
    );
    expect(crystal.status).toBe(400);
    expect((await errorOf(crystal)).fields?.[0]).toMatchObject({ path: 'type' });

    const wrongKind = await expectNoWrite((ctx) =>
      create('tools', { ...base, photo_ids: [image, audio] }, ctx),
    );
    expect(wrongKind.status).toBe(400);
    expect((await errorOf(wrongKind)).fields).toEqual([
      { path: 'photo_ids.1', code: 'wrong_media_kind', message: te('wrong_media_kind') },
    ]);

    const duplicate = await expectNoWrite((ctx) =>
      create('tools', { ...base, photo_ids: [image, image] }, ctx),
    );
    expect(duplicate.status).toBe(400);
    expect((await errorOf(duplicate)).fields?.[0]).toMatchObject({
      path: 'photo_ids.1',
      code: 'duplicate',
    });

    const tooMany = await expectNoWrite((ctx) =>
      create(
        'tools',
        { ...base, photo_ids: Array.from({ length: 21 }, () => crypto.randomUUID()) },
        ctx,
      ),
    );
    expect(tooMany.status).toBe(400);
    expect((await errorOf(tooMany)).fields?.[0]).toMatchObject({ path: 'photo_ids' });

    const missing = await expectNoWrite((ctx) =>
      create('tools', { ...base, photo_ids: [crypto.randomUUID()] }, ctx),
    );
    expect(missing.status).toBe(400);
    expect((await errorOf(missing)).fields?.[0]).toMatchObject({
      path: 'photo_ids.0',
      code: 'not_found',
    });
    expect(await db().select().from(tools).where(eq(tools.id, 'cong-cu-loi')).get()).toBe(
      undefined,
    );
  });

  it('nhiều ảnh sai → báo đủ từng phần tử trong một 400', async () => {
    const audio = await addMedia('audio');
    const image = await addMedia('image');
    const res = await expectNoWrite((ctx) =>
      create(
        'tools',
        {
          id: 'nhieu-loi',
          name: { vi: 'Nhiều lỗi' },
          type: 'tarot_deck',
          photo_ids: [crypto.randomUUID(), image, audio],
        },
        ctx,
      ),
    );
    expect(res.status).toBe(400);
    expect((await errorOf(res)).fields?.map((f) => [f.path, f.code])).toEqual([
      ['photo_ids.0', 'not_found'],
      ['photo_ids.2', 'wrong_media_kind'],
    ]);
  });

  it('ảnh bị xoá sau khi kiểm tra mà trước khi ghi → 400 not_found (không phải 500), không ghi', async () => {
    const photo = await addMedia('image');
    const racing = interleavedDb(() => db().delete(media).where(eq(media.id, photo)));
    const { ctx, purge } = harness(racing);
    const res = await create(
      'tools',
      { id: 'anh-bi-xoa', name: { vi: 'Ảnh bị xoá' }, type: 'tarot_deck', photo_ids: [photo] },
      ctx,
    );
    expect(res.status).toBe(400);
    expect((await errorOf(res)).fields?.map((f) => [f.path, f.code])).toEqual([
      ['photo_ids.0', 'not_found'],
    ]);
    expect(await db().select().from(tools).where(eq(tools.id, 'anh-bi-xoa')).get()).toBe(undefined);
    expect(purge).not.toHaveBeenCalled();
  });

  it('PUT: ảnh bị xoá giữa chừng → 400 not_found; công cụ bị xoá giữa chừng → 404', async () => {
    await create('tools', { id: 'sua-giua', name: { vi: 'Sửa giữa' }, type: 'tarot_deck' });
    const photo = await addMedia('image');
    const body = {
      name: { vi: 'Sửa giữa' },
      type: 'tarot_deck',
      photo_ids: [photo],
      expected_updated_at: NOW_ISO,
    };
    const photoGone = await update(
      'tools',
      'sua-giua',
      body,
      harness(interleavedDb(() => db().delete(media).where(eq(media.id, photo)))).ctx,
    );
    expect(photoGone.status).toBe(400);
    expect((await errorOf(photoGone)).fields?.map((f) => [f.path, f.code])).toEqual([
      ['photo_ids.0', 'not_found'],
    ]);

    const toolGone = await update(
      'tools',
      'sua-giua',
      { ...body, photo_ids: [] },
      harness(interleavedDb(() => db().delete(tools).where(eq(tools.id, 'sua-giua')))).ctx,
    );
    expect(toolGone.status).toBe(404);
    expect((await errorOf(toolGone)).code).toBe('NOT_FOUND');
  });

  it('thiếu `type` → 400 VALIDATION_FAILED, mã `required` ("Không được để trống."), không ghi', async () => {
    const res = await expectNoWrite((ctx) =>
      create('tools', { id: 'thieu-loai', name: { vi: 'Thiếu loại' } }, ctx),
    );
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.fields).toEqual([{ path: 'type', code: 'required', message: te('required') }]);
  });

  it('PUT thay ảnh và tên → 200; audit có photo_ids trước và sau', async () => {
    const first = await addMedia('image');
    await create('tools', {
      id: 'doi-anh',
      name: { vi: 'Đổi ảnh' },
      type: 'oracle_deck',
      photo_ids: [first],
    });
    const [x, y] = [await addMedia('image'), await addMedia('image')];
    const res = await update('tools', 'doi-anh', {
      name: { vi: 'Đã đổi ảnh' },
      type: 'other',
      photo_ids: [y, x],
      expected_updated_at: NOW_ISO,
    });
    expect(res.status).toBe(200);
    const record = (await res.json()) as ToolRecord;
    expect(record).toMatchObject({ name: { vi: 'Đã đổi ảnh' }, type: 'other' });
    expect(record.photos.map((p) => p.id)).toEqual([y, x]);
    expect(await photoIdsOf('doi-anh')).toEqual([y, x]);
    const audit = (await auditRows('doi-anh')).filter((r) => r.action === 'update');
    expect(audit).toHaveLength(1);
    expect(JSON.parse(String(audit[0]?.beforeJson))).toMatchObject({ photo_ids: [first] });
    expect(JSON.parse(String(audit[0]?.afterJson))).toMatchObject({ photo_ids: [y, x] });
  });

  it('PUT sai expected_updated_at → 409, ảnh công cụ giữ nguyên', async () => {
    const keep = await addToolPhoto('buddha');
    const before = await photoIdsOf('buddha');
    const res = await expectNoWrite((ctx) =>
      update(
        'tools',
        'buddha',
        {
          name: { vi: 'Buddha' },
          type: 'tarot_deck',
          photo_ids: [],
          expected_updated_at: '2000-01-01T00:00:00.000Z',
        },
        ctx,
      ),
    );
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('STALE_WRITE');
    expect(await photoIdsOf('buddha')).toEqual(before);
    expect(before).toContain(keep);
  });

  it('bản ghi đổi sau khi đọc mà trước khi ghi → 409 STALE_WRITE, ảnh không bị thay', async () => {
    const photo = await addMedia('image');
    await create('tools', {
      id: 'dua-sua',
      name: { vi: 'Đua' },
      type: 'other',
      photo_ids: [photo],
    });
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .update(tools)
          .set({ updatedAt: '2026-12-02T09:00:00.000Z' })
          .where(eq(tools.id, 'dua-sua'));
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const res = await update(
      'tools',
      'dua-sua',
      { name: { vi: 'Đua' }, type: 'other', photo_ids: [], expected_updated_at: NOW_ISO },
      ctx,
    );
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('STALE_WRITE');
    expect(await photoIdsOf('dua-sua')).toEqual([photo]);
    expect((await auditRows('dua-sua')).filter((r) => r.action === 'update')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('VAL-13: photo_ids của tarot-rider thành [] khi Jane đang hiện, chỉ dùng công cụ này và không có ảnh riêng → 400 có tên Jane', async () => {
    // Jane của dữ liệu khởi tạo đang tắt và dùng tarot-rider, isis-oracle: bật Jane, chỉ để
    // tarot-rider (có một ảnh), không ảnh riêng.
    await addToolPhoto('tarot-rider');
    await db()
      .update(readers)
      .set({
        shortBio: { vi: 'Jane' },
        fullBio: { vi: 'Jane' },
        specialties: { vi: ['Công việc'] },
        thumbnailId: await addMedia('image'),
        introAudioId: await addMedia('audio'),
        isActive: true,
      })
      .where(eq(readers.id, 'jane'));
    await db()
      .delete(readerTools)
      .where(and(eq(readerTools.readerId, 'jane'), eq(readerTools.toolId, 'isis-oracle')));
    await db().delete(readerDeckPhotos).where(eq(readerDeckPhotos.readerId, 'jane'));
    const rider = await db().select().from(tools).where(eq(tools.id, 'tarot-rider')).get();
    const photosBefore = await photoIdsOf('tarot-rider');
    const body = {
      name: { vi: 'Tarot Rider' },
      type: 'tarot_deck',
      photo_ids: [],
      expected_updated_at: rider?.updatedAt,
    };

    const res = await expectNoWrite((ctx) => update('tools', 'tarot-rider', body, ctx));
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.fields).toHaveLength(1);
    expect(error.fields?.[0]).toMatchObject({ path: 'photo_ids', code: 'min_items' });
    expect(error.fields?.[0]?.message).toBe(te('tool_photos_in_use', { readers: 'Jane' }));
    expect(error.fields?.[0]?.message).toContain('Jane');
    expect(await photoIdsOf('tarot-rider')).toEqual(photosBefore);

    // Jane có ảnh riêng → bớt hết ảnh công cụ được.
    const own = await addMedia('image');
    await db().insert(readerDeckPhotos).values({ readerId: 'jane', mediaId: own, sortOrder: 1 });
    const ok = await update('tools', 'tarot-rider', body);
    expect(ok.status).toBe(200);
    expect(await photoIdsOf('tarot-rider')).toEqual([]);
  });

  it('VAL-13: Reader còn ảnh từ công cụ khác, hoặc Reader đang tắt → bớt hết ảnh được', async () => {
    await addToolPhoto('tarot-kinh-dich');
    await addToolPhoto('chiem-tinh');
    // Reader đang hiện dùng tarot-kinh-dich và chiem-tinh (có ảnh), không ảnh riêng.
    await addActiveReader({
      id: 'hai-cong-cu',
      lineageId: 'greek',
      toolIds: ['tarot-kinh-dich', 'chiem-tinh'],
      deckPhotoCount: 0,
    });
    const tool = await db().select().from(tools).where(eq(tools.id, 'tarot-kinh-dich')).get();
    const res = await update('tools', 'tarot-kinh-dich', {
      name: { vi: 'Tarot Kinh Dịch' },
      type: 'tarot_deck',
      photo_ids: [],
      expected_updated_at: tool?.updatedAt,
    });
    expect(res.status).toBe(200);
  });

  it('DELETE tarot-rider còn Jane dùng → 409, usages chứa Jane', async () => {
    const res = await expectNoWrite((ctx) => remove('tools', 'tarot-rider', ctx));
    expect(res.status).toBe(409);
    const error = await errorOf(res);
    expect(error.code).toBe('IN_USE');
    expect(error.usages).toContainEqual({
      entity_type: 'reader',
      entity_id: 'jane',
      label: 'Jane',
    });
  });

  it('DELETE công cụ không còn dùng → 204, ảnh công cụ đi theo (cascade), media còn', async () => {
    const photo = await addMedia('image');
    await create('tools', {
      id: 'bo-di',
      name: { vi: 'Bỏ đi' },
      type: 'other',
      photo_ids: [photo],
    });
    const res = await remove('tools', 'bo-di');
    expect(res.status).toBe(204);
    expect(await photoIdsOf('bo-di')).toEqual([]);
    const audit = (await auditRows('bo-di')).filter((r) => r.action === 'delete');
    expect(JSON.parse(String(audit[0]?.beforeJson))).toMatchObject({ photo_ids: [photo] });
  });
});

describe('/api/admin/categories', () => {
  it('POST → 201; PUT → 200; trùng → 409 ID_TAKEN', async () => {
    const created = await create('categories', { id: 'nhom-moi', name: { vi: 'Nhóm mới' } });
    expect(created.status).toBe(201);
    expect((await created.json()) as CategoryRecord).toEqual({
      id: 'nhom-moi',
      name: { vi: 'Nhóm mới' },
      sort_order: 4,
      created_at: NOW_ISO,
      updated_at: NOW_ISO,
    });
    const taken = await create('categories', { id: 'nhom-moi', name: { vi: 'Lần hai' } });
    expect(taken.status).toBe(409);
    expect((await errorOf(taken)).code).toBe('ID_TAKEN');

    const updated = await update('categories', 'nhom-moi', {
      name: { vi: 'Nhóm đã đổi tên' },
      expected_updated_at: NOW_ISO,
    });
    expect(updated.status).toBe(200);
    expect(((await updated.json()) as CategoryRecord).name).toEqual({ vi: 'Nhóm đã đổi tên' });
  });

  it('DELETE nhóm còn gói → 409, usages là các gói của nhóm theo thứ tự', async () => {
    const res = await expectNoWrite((ctx) =>
      remove('categories', 'cau-hoi-hien-tai-tuong-lai', ctx),
    );
    expect(res.status).toBe(409);
    const error = await errorOf(res);
    expect(error.code).toBe('IN_USE');
    expect(error.usages?.slice(0, 3)).toEqual([
      { entity_type: 'package', entity_id: 'tarot-basic', label: 'Tarot basic' },
      { entity_type: 'package', entity_id: 'ban-do-sao-co-ban', label: 'Bản đồ sao cơ bản' },
      { entity_type: 'package', entity_id: 'tarot-chuyen-sau', label: 'Tarot chuyên sâu' },
    ]);
    expect(error.usages?.every((u) => u.entity_type === 'package')).toBe(true);
  });

  it('DELETE nhóm trống → 204', async () => {
    await create('categories', { id: 'nhom-trong', name: { vi: 'Nhóm trống' } });
    const res = await remove('categories', 'nhom-trong');
    expect(res.status).toBe(204);
    expect(await db().select().from(categories).where(eq(categories.id, 'nhom-trong')).get()).toBe(
      undefined,
    );
  });
});

describe('quyền và body', () => {
  it('Content-Type không phải JSON → 415; JSON hỏng → 400 INVALID_JSON', async () => {
    const { ctx } = harness();
    const text = await handleCatalogCreate(
      'categories',
      new Request(`${SITE}/api/admin/categories`, { method: 'POST', body: 'x' }),
      ctx,
      REQUEST_ID,
    );
    expect(text.status).toBe(415);
    const broken = await handleCatalogCreate(
      'categories',
      new Request(`${SITE}/api/admin/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{',
      }),
      ctx,
      REQUEST_ID,
    );
    expect(broken.status).toBe(400);
    expect((await errorOf(broken)).code).toBe('INVALID_JSON');
    expect(broken.headers.get('X-Request-Id')).toBe(REQUEST_ID);
  });
});

describe('listCatalogForAdmin', () => {
  it('ba danh sách theo sort_order, mỗi mục kèm usages; công cụ kèm ảnh; một batch đọc', async () => {
    const photo = await addToolPhoto('isis-oracle');
    await addActivePackage({ id: 'goi-cua-nhom-2', categoryId: 'vong-lap-tam-thuc', sortOrder: 2 });
    const { db: counted, counts } = countingDb();

    const view = await listCatalogForAdmin(counted, testCfg);
    expect(counts).toEqual({ batch: 1, direct: 0 });

    const ids = (items: { id: string }[]) => items.map((i) => i.id);
    const bySortOrder = <T extends { id: string; sort_order: number }>(items: T[]) =>
      ids([...items].sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id)));
    const seeded = (items: { id: string }[], seed: string[]) =>
      ids(items).filter((id) => seed.includes(id));

    expect(ids(view.lineages)).toEqual(bySortOrder(view.lineages));
    expect(seeded(view.lineages, ['greek', 'egyptian', 'chinese'])).toEqual([
      'greek',
      'egyptian',
      'chinese',
    ]);
    const chinese = view.lineages.find((l) => l.id === 'chinese');
    expect(chinese).toMatchObject({
      name: { vi: 'Trung Hoa' },
      figure: { vi: 'Trương Quả Lão' },
      sort_order: 3,
    });
    expect(chinese?.usages).toContainEqual({
      entity_type: 'reader',
      entity_id: 'meo',
      label: 'Mèo',
    });

    expect(ids(view.tools)).toEqual(bySortOrder(view.tools));
    const isis = view.tools.find((t) => t.id === 'isis-oracle');
    expect(isis?.type).toBe('oracle_deck');
    expect(isis?.photos.map((p) => p.id)).toContain(photo);
    expect(isis?.photos.find((p) => p.id === photo)?.url).toBe(
      `${testCfg.mediaBaseUrl}/images/${photo}.webp`,
    );
    expect(view.tools.find((t) => t.id === 'tarot-rider')?.usages).toEqual([
      { entity_type: 'reader', entity_id: 'jane', label: 'Jane' },
    ]);
    expect(view.tools.find((t) => t.id === 'buddha')?.usages).toEqual([
      { entity_type: 'reader', entity_id: 'meo', label: 'Mèo' },
    ]);

    expect(ids(view.categories)).toEqual(bySortOrder(view.categories));
    expect(
      seeded(view.categories, [
        'cau-hoi-hien-tai-tuong-lai',
        'vong-lap-tam-thuc',
        'su-menh-linh-hon',
      ]),
    ).toEqual(['cau-hoi-hien-tai-tuong-lai', 'vong-lap-tam-thuc', 'su-menh-linh-hon']);
    const loop = view.categories.find((c) => c.id === 'vong-lap-tam-thuc');
    expect(loop?.usages).toEqual([
      {
        entity_type: 'package',
        entity_id: 'goi-ten-vong-lap-tam-thuc',
        label: 'Gọi tên vòng lặp tâm thức',
      },
      { entity_type: 'package', entity_id: 'goi-cua-nhom-2', label: 'Gói goi-cua-nhom-2' },
    ]);
  });
});
