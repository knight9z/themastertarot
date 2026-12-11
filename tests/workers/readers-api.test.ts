// API Reader (api-specification.md mục 6.3): tạo hồ sơ trống đang tắt, sửa cả công cụ và ảnh bộ
// bài (kiểm tra đụng độ), chỉ bật hiện khi đủ VAL-13 (tính cả ảnh công cụ), xoá chỉ khi đang tắt.
// Mọi ghi qua commitWrite (audit + xoá cache, AC chung M4); không chặn quyền theo Reader (Q-A21).
import { env } from 'cloudflare:workers';
import { asc, count, eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminApiContext } from '../../src/server/api/admin-route';
import {
  handleReaderCreate,
  handleReaderDelete,
  handleReaderUpdate,
} from '../../src/server/api/readers';
import { createDb, type Database } from '../../src/server/db/client';
import {
  adminUsers,
  auditLog,
  media,
  offerings,
  readerDeckPhotos,
  readers,
  readerTools,
  tools,
} from '../../src/server/db/schema';
import { getReaderForEdit, listReadersForAdmin } from '../../src/server/modules/readers/service';
import { loadAboutPage } from '../../src/server/pages/about';
import { te } from '../../src/i18n/t';
import type { AdminUser, ApiErrorBody, ReaderRecord } from '../../src/shared/api-types';
import {
  addActiveReader,
  addAdminUser,
  addMedia,
  addToolPhoto,
  countingDb,
  db,
  interleavedDb,
  readerPutBody,
  testCfg,
} from './fixtures';

const NOW = new Date('2026-12-02T01:00:00.000Z');
const NOW_ISO = NOW.toISOString();
const SITE = 'https://admin.example.test';
const REQUEST_ID = 'req-readers';

const OWNER: AdminUser = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ dự án',
  role: 'owner',
  readerId: null,
};

function harness(database: Database = db(), user: AdminUser = OWNER) {
  const pending: Promise<unknown>[] = [];
  const purge = vi.fn<(tags: string[]) => Promise<void>>(async () => {});
  const ctx: AdminApiContext = {
    db: database,
    cfg: testCfg,
    user,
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

const create = (body: unknown, ctx = harness().ctx) =>
  handleReaderCreate(jsonRequest('POST', 'readers', body), ctx, REQUEST_ID);

const update = (id: string, body: unknown, ctx = harness().ctx) =>
  handleReaderUpdate(id, jsonRequest('PUT', `readers/${id}`, body), ctx, REQUEST_ID);

const remove = (id: string, ctx = harness().ctx) => handleReaderDelete(id, ctx, REQUEST_ID);

async function errorOf(res: Response): Promise<ApiErrorBody['error']> {
  return ((await res.json()) as ApiErrorBody).error;
}

const pairs = (error: ApiErrorBody['error']) =>
  (error.fields ?? []).map(({ path, code }) => ({ path, code }));

async function auditRows(entityId: string) {
  return db()
    .select()
    .from(auditLog)
    .where(eq(auditLog.entityId, entityId))
    .orderBy(asc(auditLog.id));
}

async function auditCount(): Promise<number> {
  const [row] = await db().select({ n: count() }).from(auditLog);
  return row?.n ?? 0;
}

const findReader = (id: string) => db().select().from(readers).where(eq(readers.id, id)).get();

async function toolIdsOf(readerId: string): Promise<string[]> {
  const rows = await db()
    .select()
    .from(readerTools)
    .where(eq(readerTools.readerId, readerId))
    .orderBy(asc(readerTools.sortOrder));
  return rows.map((r) => r.toolId);
}

async function deckPhotoIdsOf(readerId: string): Promise<string[]> {
  const rows = await db()
    .select()
    .from(readerDeckPhotos)
    .where(eq(readerDeckPhotos.readerId, readerId))
    .orderBy(asc(readerDeckPhotos.sortOrder));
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

async function recordOf(id: string): Promise<ReaderRecord> {
  const view = await getReaderForEdit(db(), testCfg, id);
  if (!view) throw new Error(`Không có Reader ${id}`);
  return view.record;
}

/** Nội dung đủ VAL-13 trừ công cụ và ảnh bộ bài. */
async function completeContent() {
  return {
    short_bio: { vi: 'Mô tả ngắn' },
    full_bio: { vi: 'Giới thiệu **chi tiết**' },
    specialties: { vi: ['Công việc', 'Phát triển bản thân'] },
    thumbnail_id: await addMedia('image'),
    intro_audio_id: await addMedia('audio'),
  };
}

// D1 của project workers dùng chung cho mọi test trong file: test cần trạng thái riêng thì tạo
// Reader, công cụ riêng thay vì dựa vào dữ liệu khởi tạo (test trước có thể đã sửa).
let toolSeq = 0;

/** Thêm một công cụ mới có `photoCount` ảnh; trả id. */
async function addTool(photoCount = 0): Promise<string> {
  const id = `cong-cu-${++toolSeq}`;
  await db()
    .insert(tools)
    .values({ id, name: { vi: `Công cụ ${toolSeq}` }, type: 'other', sortOrder: 100 + toolSeq });
  for (let i = 0; i < photoCount; i++) await addToolPhoto(id);
  return id;
}

/** Thêm một hồ sơ đang tắt, chưa có nội dung, không ghi audit_log. */
async function addReader(
  id: string,
  opts: { toolIds?: string[]; deckPhotoIds?: string[]; sortOrder?: number } = {},
): Promise<void> {
  await db()
    .insert(readers)
    .values({
      id,
      displayName: `Reader ${id}`,
      lineageId: 'chinese',
      sortOrder: opts.sortOrder ?? 50,
    });
  for (const [i, toolId] of (opts.toolIds ?? []).entries()) {
    await db()
      .insert(readerTools)
      .values({ readerId: id, toolId, sortOrder: i + 1 });
  }
  for (const [i, mediaId] of (opts.deckPhotoIds ?? []).entries()) {
    await db()
      .insert(readerDeckPhotos)
      .values({ readerId: id, mediaId, sortOrder: i + 1 });
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('POST /api/admin/readers', () => {
  it('tối thiểu (id, display_name, lineage_id) → 201 hồ sơ trống đang tắt ở cuối danh sách; một dòng audit; xoá cache', async () => {
    const { ctx, purge, settle } = harness();
    const res = await create({ id: 'minh-an', display_name: 'Minh An', lineage_id: 'greek' }, ctx);
    expect(res.status).toBe(201);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const record = (await res.json()) as ReaderRecord;
    expect(record).toEqual({
      id: 'minh-an',
      display_name: 'Minh An',
      lineage_id: 'greek',
      short_bio: null,
      full_bio: null,
      specialties: null,
      suited_audience: null,
      tool_ids: [],
      thumbnail: null,
      intro_audio: null,
      connection_audio: null,
      deck_photos: [],
      is_active: false,
      // Dữ liệu khởi tạo có 3 Reader, sort_order 1–3 (CON-14, CON-17).
      sort_order: 4,
      created_at: NOW_ISO,
      updated_at: NOW_ISO,
    });
    expect(await findReader('minh-an')).toMatchObject({ isActive: false, sortOrder: 4 });

    const audit = await auditRows('minh-an');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      action: 'create',
      entityType: 'reader',
      actorEmail: OWNER.email,
      beforeJson: null,
    });
    expect(JSON.parse(String(audit[0]?.afterJson))).toMatchObject({
      id: 'minh-an',
      display_name: 'Minh An',
      tool_ids: [],
      deck_photo_ids: [],
      is_active: false,
    });
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);
  });

  it("id='new' → 400 invalid_format (D-20), không ghi", async () => {
    const res = await expectNoWrite((ctx) =>
      create({ id: 'new', display_name: 'Mới', lineage_id: 'greek' }, ctx),
    );
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.fields).toEqual([
      { path: 'id', code: 'invalid_format', message: te('invalid_format') },
    ]);
  });

  it('id trùng → 409 ID_TAKEN, không ghi', async () => {
    const res = await expectNoWrite((ctx) =>
      create({ id: 'meo', display_name: 'Mèo 2', lineage_id: 'chinese' }, ctx),
    );
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('ID_TAKEN');
  });

  it('người khác tạo cùng id ngay trước khi ghi → vẫn 409 ID_TAKEN, không có audit', async () => {
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .insert(readers)
          .values({ id: 'dua-nhau', displayName: 'Người kia', lineageId: 'greek' });
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const res = await create({ id: 'dua-nhau', display_name: 'Của tôi', lineage_id: 'greek' }, ctx);
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('ID_TAKEN');
    expect((await findReader('dua-nhau'))?.displayName).toBe('Người kia');
    expect(await auditRows('dua-nhau')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('công cụ và ảnh bị xoá giữa lúc kiểm tra và lúc ghi (khoá ngoại hỏng) → 400 not_found đúng path, không tạo, không audit', async () => {
    const tool = await addTool();
    const photo = await addMedia('image');
    const racing = interleavedDb(async () => {
      await db().delete(tools).where(eq(tools.id, tool));
      await db().delete(media).where(eq(media.id, photo));
    });
    const { ctx, purge } = harness(racing);
    const auditBefore = await auditCount();
    const res = await create(
      {
        id: 'fk-dua-tao',
        display_name: 'FK đua',
        lineage_id: 'greek',
        tool_ids: ['tarot', tool],
        deck_photo_ids: [photo],
      },
      ctx,
    );
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res))).toEqual([
      { path: 'tool_ids.1', code: 'not_found' },
      { path: 'deck_photo_ids.0', code: 'not_found' },
    ]);
    expect(await findReader('fk-dua-tao')).toBeUndefined();
    expect(await auditCount()).toBe(auditBefore);
    expect(purge).not.toHaveBeenCalled();
  });

  it('is_active=true khi thiếu mọi trường → 400, fields gồm đúng 7 cặp path/code của VAL-13', async () => {
    const res = await expectNoWrite((ctx) =>
      create({ id: 'thieu-het', display_name: 'Thiếu', lineage_id: 'greek', is_active: true }, ctx),
    );
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(pairs(error)).toEqual([
      { path: 'short_bio.vi', code: 'required' },
      { path: 'full_bio.vi', code: 'required' },
      { path: 'specialties.vi', code: 'min_items' },
      { path: 'thumbnail_id', code: 'required' },
      { path: 'intro_audio_id', code: 'required' },
      { path: 'tool_ids', code: 'min_items' },
      { path: 'deck_photo_ids', code: 'min_items' },
    ]);
    expect(error.fields?.every((f) => f.message.length > 0)).toBe(true);
    expect(await findReader('thieu-het')).toBeUndefined();
  });

  it('VAL-13: không có ảnh riêng nhưng công cụ có ảnh → bật hiện được; công cụ không ảnh → thiếu deck_photo_ids', async () => {
    const tool = await addTool();
    const toolPhoto = await addToolPhoto(tool);
    const content = await completeContent();
    const res = await create({
      id: 'anh-cong-cu',
      display_name: 'Ảnh công cụ',
      lineage_id: 'greek',
      ...content,
      tool_ids: [tool],
      is_active: true,
    });
    expect(res.status).toBe(201);
    const record = (await res.json()) as ReaderRecord;
    expect(record.is_active).toBe(true);
    expect(record.deck_photos).toEqual([]);
    expect((await getReaderForEdit(db(), testCfg, 'anh-cong-cu'))?.tool_photos).toEqual([
      expect.objectContaining({
        id: toolPhoto,
        url: `${testCfg.mediaBaseUrl}/images/${toolPhoto}.webp`,
      }),
    ]);

    const noPhotoTool = await addTool();
    const noPhotos = await expectNoWrite((ctx) =>
      create(
        {
          id: 'khong-anh',
          display_name: 'Không ảnh',
          lineage_id: 'greek',
          ...content,
          tool_ids: [noPhotoTool],
          is_active: true,
        },
        ctx,
      ),
    );
    expect(noPhotos.status).toBe(400);
    expect(pairs(await errorOf(noPhotos))).toEqual([{ path: 'deck_photo_ids', code: 'min_items' }]);
  });

  it('thumbnail_id trỏ tới audio → wrong_media_kind; intro_audio_id = connection_audio_id → hợp lệ (Q-A14)', async () => {
    const audio = await addMedia('audio');
    const wrong = await expectNoWrite((ctx) =>
      create(
        { id: 'sai-loai', display_name: 'Sai loại', lineage_id: 'greek', thumbnail_id: audio },
        ctx,
      ),
    );
    expect(wrong.status).toBe(400);
    expect((await errorOf(wrong)).fields).toEqual([
      { path: 'thumbnail_id', code: 'wrong_media_kind', message: te('wrong_media_kind') },
    ]);

    const res = await create({
      id: 'cung-file',
      display_name: 'Cùng file',
      lineage_id: 'greek',
      intro_audio_id: audio,
      connection_audio_id: audio,
    });
    expect(res.status).toBe(201);
    const record = (await res.json()) as ReaderRecord;
    expect(record.intro_audio).toMatchObject({ id: audio, kind: 'audio' });
    expect(record.connection_audio).toEqual(record.intro_audio);
    expect(record.intro_audio?.url).toBe(`${testCfg.mediaBaseUrl}/audio/${audio}.mp3`);
  });

  it('tham chiếu sai: dòng chảy, công cụ, media không có; audio làm ảnh bộ bài; ảnh làm audio; trùng id → 400 đúng path', async () => {
    const image = await addMedia('image');
    const audio = await addMedia('audio');
    const res = await expectNoWrite((ctx) =>
      create(
        {
          id: 'tham-chieu',
          display_name: 'Tham chiếu',
          lineage_id: 'khong-co',
          tool_ids: ['tarot', 'khong-co'],
          thumbnail_id: 'khong-co',
          intro_audio_id: image,
          connection_audio_id: audio,
          deck_photo_ids: [image, audio],
        },
        ctx,
      ),
    );
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res))).toEqual([
      { path: 'lineage_id', code: 'not_found' },
      { path: 'tool_ids.1', code: 'not_found' },
      { path: 'thumbnail_id', code: 'not_found' },
      { path: 'intro_audio_id', code: 'wrong_media_kind' },
      { path: 'deck_photo_ids.1', code: 'wrong_media_kind' },
    ]);

    const duplicate = await expectNoWrite((ctx) =>
      create(
        {
          id: 'trung',
          display_name: 'Trùng',
          lineage_id: 'greek',
          tool_ids: ['tarot', 'tarot'],
          deck_photo_ids: [image, image],
        },
        ctx,
      ),
    );
    expect(duplicate.status).toBe(400);
    expect(pairs(await errorOf(duplicate))).toEqual([
      { path: 'tool_ids.1', code: 'duplicate' },
      { path: 'deck_photo_ids.1', code: 'duplicate' },
    ]);
  });

  it('display_name 81 ký tự → too_long; specialties.vi 21 phần tử → 400; dòng trống → required', async () => {
    const long = await expectNoWrite((ctx) =>
      create({ id: 'dai', display_name: 'a'.repeat(81), lineage_id: 'greek' }, ctx),
    );
    expect(long.status).toBe(400);
    expect(pairs(await errorOf(long))).toEqual([{ path: 'display_name', code: 'too_long' }]);
    const exact = await create({ id: 'vua-du', display_name: 'a'.repeat(80), lineage_id: 'greek' });
    expect(exact.status).toBe(201);

    const many = await expectNoWrite((ctx) =>
      create(
        {
          id: 'nhieu',
          display_name: 'Nhiều',
          lineage_id: 'greek',
          specialties: { vi: Array.from({ length: 21 }, (_, i) => `Mục ${i}`) },
        },
        ctx,
      ),
    );
    expect(many.status).toBe(400);
    expect((await errorOf(many)).fields).toEqual([
      { path: 'specialties.vi', code: 'too_long', message: 'Tối đa 20 mục.' },
    ]);

    const blank = await expectNoWrite((ctx) =>
      create(
        {
          id: 'dong-trong',
          display_name: 'Dòng trống',
          lineage_id: 'greek',
          suited_audience: { vi: ['Dân công sở', '  '] },
        },
        ctx,
      ),
    );
    expect(pairs(await errorOf(blank))).toEqual([
      { path: 'suited_audience.vi.1', code: 'required' },
    ]);
  });
});

describe('PUT /api/admin/readers/{id}', () => {
  it('thay tool_ids, deck_photo_ids → bảng nối đúng thứ tự; audit có bản trước và sau; xoá cache', async () => {
    const old = await addMedia('image');
    await addReader('thay-noi', { toolIds: ['tarot-kinh-dich', 'buddha'], deckPhotoIds: [old] });
    const before = await recordOf('thay-noi');
    const [a, b, c] = [await addMedia('image'), await addMedia('image'), await addMedia('image')];
    const { ctx, purge, settle } = harness();
    const res = await update(
      'thay-noi',
      readerPutBody(before, {
        short_bio: { vi: 'Mô tả mới' },
        tool_ids: ['buddha', 'chiem-tinh', 'tarot-kinh-dich'],
        deck_photo_ids: [c, a, b],
      }),
      ctx,
    );
    expect(res.status).toBe(200);
    const record = (await res.json()) as ReaderRecord;
    expect(record).toMatchObject({
      id: 'thay-noi',
      short_bio: { vi: 'Mô tả mới' },
      tool_ids: ['buddha', 'chiem-tinh', 'tarot-kinh-dich'],
      updated_at: NOW_ISO,
      created_at: before.created_at,
      sort_order: before.sort_order,
    });
    expect(record.deck_photos.map((p) => p.id)).toEqual([c, a, b]);
    expect(await toolIdsOf('thay-noi')).toEqual(['buddha', 'chiem-tinh', 'tarot-kinh-dich']);
    expect(await deckPhotoIdsOf('thay-noi')).toEqual([c, a, b]);

    const audit = await auditRows('thay-noi');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ action: 'update', entityType: 'reader' });
    expect(JSON.parse(String(audit[0]?.beforeJson))).toMatchObject({
      tool_ids: ['tarot-kinh-dich', 'buddha'],
      deck_photo_ids: [old],
    });
    expect(JSON.parse(String(audit[0]?.afterJson))).toMatchObject({
      short_bio: { vi: 'Mô tả mới' },
      tool_ids: ['buddha', 'chiem-tinh', 'tarot-kinh-dich'],
      deck_photo_ids: [c, a, b],
    });
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);

    // Lần sửa sau bỏ hết công cụ và ảnh riêng.
    const emptied = await update(
      'thay-noi',
      readerPutBody(record, { tool_ids: [], deck_photo_ids: [] }),
    );
    expect(emptied.status).toBe(200);
    expect(await toolIdsOf('thay-noi')).toEqual([]);
    expect(await deckPhotoIdsOf('thay-noi')).toEqual([]);
  });

  it('gửi kèm id khác → bị bỏ qua, slug không đổi', async () => {
    await addReader('giu-slug');
    const before = await recordOf('giu-slug');
    const res = await update('giu-slug', { ...readerPutBody(before), id: 'slug-moi' });
    expect(res.status).toBe(200);
    expect(((await res.json()) as ReaderRecord).id).toBe('giu-slug');
    expect(await findReader('slug-moi')).toBeUndefined();
    expect(await findReader('giu-slug')).toBeDefined();
  });

  it('sở trường là chủ đề tình cảm → 400 romance_topic đúng dòng, không ghi (BR-01)', async () => {
    await addReader('tinh-cam');
    const before = await recordOf('tinh-cam');
    const rowBefore = await findReader('tinh-cam');
    const put = await expectNoWrite((ctx) =>
      update(
        'tinh-cam',
        readerPutBody(before, { specialties: { vi: ['Công việc', 'Tình duyên'] } }),
        ctx,
      ),
    );
    expect(put.status).toBe(400);
    expect((await errorOf(put)).fields).toEqual([
      { path: 'specialties.vi.1', code: 'romance_topic', message: te('romance_topic') },
    ]);
    expect(await findReader('tinh-cam')).toEqual(rowBefore);

    const post = await expectNoWrite((ctx) =>
      create(
        {
          id: 'moi-tinh-cam',
          display_name: 'Mới',
          lineage_id: 'greek',
          specialties: { vi: ['Người yêu'] },
        },
        ctx,
      ),
    );
    expect(post.status).toBe(400);
    expect(pairs(await errorOf(post))).toEqual([
      { path: 'specialties.vi.0', code: 'romance_topic' },
    ]);
    expect(await findReader('moi-tinh-cam')).toBeUndefined();
  });

  it('expected_updated_at cũ → 409 STALE_WRITE, DB không đổi; thiếu → 400', async () => {
    const photo = await addMedia('image');
    await addReader('cu', { toolIds: ['tarot-rider'], deckPhotoIds: [photo] });
    const before = await recordOf('cu');
    const rowBefore = await findReader('cu');
    const stale = await expectNoWrite((ctx) =>
      update(
        'cu',
        readerPutBody(before, {
          display_name: 'Đổi tên',
          tool_ids: ['tarot'],
          deck_photo_ids: [],
          expected_updated_at: '2000-01-01T00:00:00.000Z',
        }),
        ctx,
      ),
    );
    expect(stale.status).toBe(409);
    expect((await errorOf(stale)).code).toBe('STALE_WRITE');
    expect(await findReader('cu')).toEqual(rowBefore);
    expect(await toolIdsOf('cu')).toEqual(['tarot-rider']);
    expect(await deckPhotoIdsOf('cu')).toEqual([photo]);

    const missing: Record<string, unknown> = readerPutBody(before);
    delete missing.expected_updated_at;
    const res = await expectNoWrite((ctx) => update('cu', missing, ctx));
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res))).toEqual([{ path: 'expected_updated_at', code: 'required' }]);
  });

  it('bản ghi đổi sau khi đọc mà trước khi ghi → 409 STALE_WRITE; công cụ và ảnh bộ bài không bị thay', async () => {
    const photo = await addMedia('image');
    await addReader('dua-sua', { toolIds: ['tarot-rider', 'isis-oracle'], deckPhotoIds: [photo] });
    const before = await recordOf('dua-sua');
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .update(readers)
          .set({ updatedAt: '2026-12-02T09:00:00.000Z' })
          .where(eq(readers.id, 'dua-sua'));
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const res = await update(
      'dua-sua',
      readerPutBody(before, { tool_ids: ['tarot'], deck_photo_ids: [await addMedia('image')] }),
      ctx,
    );
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('STALE_WRITE');
    expect(await toolIdsOf('dua-sua')).toEqual(['tarot-rider', 'isis-oracle']);
    expect(await deckPhotoIdsOf('dua-sua')).toEqual([photo]);
    expect(await auditRows('dua-sua')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('bật hiện thiếu VAL-13 → 400 đúng các mục thiếu, không ghi; đủ (ảnh riêng) → 200 và lên trang Về chúng tôi ngay', async () => {
    // Có công cụ (chưa có ảnh), chưa có nội dung.
    await addReader('bat-hien', { toolIds: [await addTool()] });
    const before = await recordOf('bat-hien');
    const missing = await expectNoWrite((ctx) =>
      update('bat-hien', readerPutBody(before, { is_active: true }), ctx),
    );
    expect(missing.status).toBe(400);
    expect(pairs(await errorOf(missing)).map((p) => p.path)).toEqual([
      'short_bio.vi',
      'full_bio.vi',
      'specialties.vi',
      'thumbnail_id',
      'intro_audio_id',
      'deck_photo_ids',
    ]);
    expect(await findReader('bat-hien')).toMatchObject({ isActive: false });

    const res = await update(
      'bat-hien',
      readerPutBody(before, {
        ...(await completeContent()),
        short_bio: { vi: 'Vừa sửa xong' },
        deck_photo_ids: [await addMedia('image')],
        is_active: true,
      }),
    );
    expect(res.status).toBe(200);
    const about = await loadAboutPage(db(), testCfg, 'vi');
    expect(about.readers.find((r) => r.id === 'bat-hien')?.shortBio).toBe('Vừa sửa xong');
  });

  it('người dùng reader gắn meo sửa hồ sơ jane → 200 (Q-A21, không chặn)', async () => {
    const meo: AdminUser = {
      id: 2,
      email: 'meo@example.vn',
      displayName: 'Mèo',
      role: 'reader',
      readerId: 'meo',
    };
    const before = await recordOf('jane');
    const res = await update(
      'jane',
      readerPutBody(before, { short_bio: { vi: 'Mèo sửa giúp' } }),
      harness(db(), meo).ctx,
    );
    expect(res.status).toBe(200);
    expect((await findReader('jane'))?.shortBio).toEqual({ vi: 'Mèo sửa giúp' });
    expect((await auditRows('jane')).at(-1)?.actorEmail).toBe('meo@example.vn');
  });

  it('ảnh đại diện và ảnh bộ bài bị xoá giữa lúc kiểm tra và lúc ghi (khoá ngoại hỏng) → 400 not_found đúng path, hồ sơ không đổi', async () => {
    const kept = await addMedia('image');
    await addReader('fk-dua-sua', { toolIds: ['tarot'], deckPhotoIds: [kept] });
    const before = await recordOf('fk-dua-sua');
    const rowBefore = await findReader('fk-dua-sua');
    const thumb = await addMedia('image');
    const gone = await addMedia('image');
    const racing = interleavedDb(async () => {
      await db().delete(media).where(eq(media.id, thumb));
      await db().delete(media).where(eq(media.id, gone));
    });
    const { ctx, purge } = harness(racing);
    const res = await update(
      'fk-dua-sua',
      readerPutBody(before, { thumbnail_id: thumb, deck_photo_ids: [kept, gone] }),
      ctx,
    );
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res))).toEqual([
      { path: 'thumbnail_id', code: 'not_found' },
      { path: 'deck_photo_ids.1', code: 'not_found' },
    ]);
    expect(await findReader('fk-dua-sua')).toEqual(rowBefore);
    expect(await toolIdsOf('fk-dua-sua')).toEqual(['tarot']);
    expect(await deckPhotoIdsOf('fk-dua-sua')).toEqual([kept]);
    expect(await auditRows('fk-dua-sua')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('hồ sơ bị xoá sau khi đọc mà trước khi ghi → 404 NOT_FOUND, không ghi', async () => {
    await addReader('xoa-giua-chung');
    const before = await recordOf('xoa-giua-chung');
    const racing = interleavedDb(() =>
      db().delete(readers).where(eq(readers.id, 'xoa-giua-chung')),
    );
    const { ctx, purge } = harness(racing);
    const res = await update('xoa-giua-chung', readerPutBody(before), ctx);
    expect(res.status).toBe(404);
    expect((await errorOf(res)).code).toBe('NOT_FOUND');
    expect(await auditRows('xoa-giua-chung')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('id không có → 404 NOT_FOUND', async () => {
    const before = await recordOf('jane');
    const res = await expectNoWrite((ctx) => update('khong-co', readerPutBody(before), ctx));
    expect(res.status).toBe(404);
    expect((await errorOf(res)).code).toBe('NOT_FOUND');
  });
});

describe('DELETE /api/admin/readers/{id}', () => {
  it('Reader đang bật → 409 ACTIVE_CANNOT_DELETE, không ghi', async () => {
    await addActiveReader({ id: 'dang-hien' });
    const res = await expectNoWrite((ctx) => remove('dang-hien', ctx));
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('ACTIVE_CANNOT_DELETE');
    expect(await findReader('dang-hien')).toBeDefined();
  });

  it('Reader tắt → 204; công cụ, ảnh riêng, offering đi theo; media còn; admin_users.reader_id về null', async () => {
    const photo = await addMedia('image');
    await addReader('xoa-di', { toolIds: ['tarot-rider', 'isis-oracle'], deckPhotoIds: [photo] });
    await db().insert(offerings).values({ readerId: 'xoa-di', packageId: 'tarot-basic' });
    const user = await addAdminUser({
      email: 'xoa-di@example.vn',
      role: 'reader',
      readerId: 'xoa-di',
    });
    const { ctx, purge, settle } = harness();

    const res = await remove('xoa-di', ctx);
    expect(res.status).toBe(204);
    expect(await findReader('xoa-di')).toBeUndefined();
    expect(await toolIdsOf('xoa-di')).toEqual([]);
    expect(await deckPhotoIdsOf('xoa-di')).toEqual([]);
    expect(await db().select().from(offerings).where(eq(offerings.readerId, 'xoa-di'))).toEqual([]);
    expect(await db().select().from(media).where(eq(media.id, photo))).toHaveLength(1);
    const linked = await db().select().from(adminUsers).where(eq(adminUsers.id, user.id)).get();
    expect(linked?.readerId).toBeNull();

    const audit = await auditRows('xoa-di');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ action: 'delete', entityType: 'reader', afterJson: null });
    expect(JSON.parse(String(audit[0]?.beforeJson))).toMatchObject({
      id: 'xoa-di',
      display_name: 'Reader xoa-di',
      tool_ids: ['tarot-rider', 'isis-oracle'],
      deck_photo_ids: [photo],
      // Offering bị xoá theo (ON DELETE CASCADE) vẫn có trong ảnh chụp (runbook mục 3.7).
      package_offerings: [{ package_id: 'tarot-basic', is_active: true }],
    });
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);
  });

  it('Reader bị sửa sau khi đọc mà trước khi xoá → 409 STALE_WRITE, không xoá', async () => {
    await addReader('sua-giua-chung');
    const racing = interleavedDb(() =>
      db()
        .update(readers)
        .set({ shortBio: { vi: 'Mới sửa' }, updatedAt: '2026-12-02T09:00:00.000Z' })
        .where(eq(readers.id, 'sua-giua-chung')),
    );
    const { ctx, purge } = harness(racing);
    const res = await remove('sua-giua-chung', ctx);
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('STALE_WRITE');
    expect(await findReader('sua-giua-chung')).toBeDefined();
    expect(await auditRows('sua-giua-chung')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('Reader được bật ngay trước khi xoá → vẫn 409 ACTIVE_CANNOT_DELETE, không xoá', async () => {
    await addActiveReader({ id: 'bat-giua-chung' });
    await db().update(readers).set({ isActive: false }).where(eq(readers.id, 'bat-giua-chung'));
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db().update(readers).set({ isActive: true }).where(eq(readers.id, 'bat-giua-chung'));
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const res = await remove('bat-giua-chung', ctx);
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('ACTIVE_CANNOT_DELETE');
    expect(await findReader('bat-giua-chung')).toBeDefined();
    expect(await auditRows('bat-giua-chung')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('id không có → 404 NOT_FOUND', async () => {
    const res = await expectNoWrite((ctx) => remove('khong-co', ctx));
    expect(res.status).toBe(404);
  });
});

describe('getReaderForEdit', () => {
  it('sau một lần lưu → last_saved có tên hiển thị của người lưu; ảnh công cụ theo thứ tự; một batch đọc', async () => {
    await addAdminUser({ email: OWNER.email, displayName: 'Chủ dự án', role: 'owner' });
    const [firstTool, secondTool] = [await addTool(), await addTool()];
    const first = await addToolPhoto(firstTool);
    const second = await addToolPhoto(secondTool);
    const third = await addToolPhoto(firstTool);
    await addReader('doc-sua', { toolIds: [secondTool, firstTool] });
    const before = await recordOf('doc-sua');
    const thumbnail = await addMedia('image');
    const res = await update('doc-sua', readerPutBody(before, { thumbnail_id: thumbnail }));
    expect(res.status).toBe(200);

    const { db: counted, counts } = countingDb();
    const view = await getReaderForEdit(counted, testCfg, 'doc-sua');
    // Một batch cho bản ghi, công cụ, ảnh; một truy vấn lần lưu cuối.
    expect(counts).toEqual({ batch: 1, direct: 1 });
    expect(view?.last_saved).toEqual({
      at: NOW_ISO,
      actor_email: OWNER.email,
      actor_display_name: 'Chủ dự án',
    });
    expect(view?.record).toEqual((await res.json()) as ReaderRecord);
    expect(view?.record.thumbnail).toMatchObject({
      id: thumbnail,
      kind: 'image',
      url: `${testCfg.mediaBaseUrl}/images/${thumbnail}.webp`,
      width: 800,
      height: 1200,
    });
    // Theo thứ tự công cụ của Reader, rồi thứ tự ảnh trong công cụ.
    expect(view?.tool_photos.map((p) => p.id)).toEqual([second, first, third]);
  });

  it('chưa lưu lần nào → last_saved null; id không có → null', async () => {
    await addReader('chua-luu');
    expect((await getReaderForEdit(db(), testCfg, 'chua-luu'))?.last_saved).toBeNull();
    expect(await getReaderForEdit(db(), testCfg, 'khong-co')).toBeNull();
  });
});

describe('listReadersForAdmin', () => {
  it('theo sort_order, kèm dòng chảy, ảnh đại diện và số mục thiếu (VAL-13, tính cả ảnh công cụ); một batch đọc', async () => {
    const withPhoto = await addTool(1);
    await addReader('ds-trong', { sortOrder: 100, toolIds: [await addTool()] });
    await addActiveReader({ id: 'ds-du', sortOrder: 101, lineageId: 'greek' });
    // Chỉ có ảnh từ công cụ: vẫn đủ.
    await addActiveReader({
      id: 'ds-anh-cong-cu',
      sortOrder: 102,
      toolIds: [withPhoto],
      deckPhotoCount: 0,
    });
    await addReader('ds-chi-cong-cu', { sortOrder: 103, toolIds: [withPhoto] });
    const { db: counted, counts } = countingDb();

    const items = await listReadersForAdmin(counted, testCfg);
    expect(counts).toEqual({ batch: 1, direct: 0 });
    const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
    expect(items.map((r) => r.id)).toEqual(sorted.map((r) => r.id));
    expect(items.slice(-4).map((r) => r.id)).toEqual([
      'ds-trong',
      'ds-du',
      'ds-anh-cong-cu',
      'ds-chi-cong-cu',
    ]);

    const byId = new Map(items.map((r) => [r.id, r]));
    expect(byId.get('ds-trong')).toEqual({
      id: 'ds-trong',
      displayName: 'Reader ds-trong',
      lineageName: { vi: 'Trung Hoa' },
      lineageFigure: { vi: 'Trương Quả Lão' },
      thumbnail: null,
      isActive: false,
      sortOrder: 100,
      // Thiếu mô tả ngắn, chi tiết, sở trường, ảnh đại diện, audio, ảnh bộ bài (có công cụ).
      missingCount: 6,
    });
    const full = byId.get('ds-du');
    expect(full).toMatchObject({ isActive: true, missingCount: 0, lineageName: { vi: 'Hy Lạp' } });
    expect(full?.thumbnail?.url).toMatch(/^https:\/\/media\.example\.test\/images\/.+\.webp$/);
    expect(byId.get('ds-anh-cong-cu')?.missingCount).toBe(0);
    // Có công cụ có ảnh nhưng chưa có nội dung: thiếu 5 mục, không thiếu ảnh bộ bài.
    expect(byId.get('ds-chi-cong-cu')?.missingCount).toBe(5);
  });
});
