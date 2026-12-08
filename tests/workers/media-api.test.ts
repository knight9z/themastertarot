// API media (api-specification.md mục 6.9): upload an toàn lên R2, danh sách có nơi dùng (D-08),
// xoá file không còn dùng (409 IN_USE có `usages`, D-17).
import { env } from 'cloudflare:workers';
import { and, count, eq, inArray } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  handleDeleteMedia,
  handleListMedia,
  handleUploadMedia,
  type MediaApiContext,
} from '../../src/server/api/media';
import { createDb, type Database } from '../../src/server/db/client';
import {
  auditLog,
  drawGuideInfographics,
  media,
  readerDeckPhotos,
  readers,
  toolPhotos,
} from '../../src/server/db/schema';
import { toMediaUsages } from '../../src/server/modules/media/repository';
import { uploadMedia } from '../../src/server/modules/media/service';
import type {
  ApiErrorBody,
  MediaListItem,
  MediaRecord,
  Paged,
  Usage,
} from '../../src/shared/api-types';
import { LIMITS } from '../../src/shared/limits';
import { addMedia, addToolPhoto, db, interleavedDb, testCfg } from './fixtures';

const NOW = new Date('2026-12-02T01:00:00.000Z');
const ORIGIN = 'https://admin.example.test';
const REQUEST_ID = 'req-media';

const USER = {
  id: 1,
  email: 'lan-uyen@example.vn',
  displayName: 'Lan Uyên',
  role: 'reader' as const,
  readerId: 'lan-uyen',
};

// Đầu file thật của từng loại, thêm vài byte cho có thân.
const pad = (head: number[], size = 64) => {
  const bytes = new Uint8Array(size);
  bytes.set(head);
  return bytes;
};
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const JPEG = pad([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, ...ascii('JFIF')]);
const MP3 = pad([...ascii('ID3'), 4, 0, 0, 0, 0, 0, 0x21]);
const HEIC = pad([0, 0, 0, 0x20, ...ascii('ftypheic'), 0, 0, 0, 0]);

function harness(database: Database = db(), bucket: R2Bucket = env.MEDIA) {
  const pending: Promise<unknown>[] = [];
  const purge = vi.fn<(tags: string[]) => Promise<void>>(async () => {});
  const ctx: MediaApiContext = {
    db: database,
    cfg: testCfg,
    user: USER,
    now: () => NOW,
    waitUntil: (p) => void pending.push(p),
    purge,
    bucket,
  };
  return { ctx, purge, settle: async () => void (await Promise.all(pending)) };
}

function uploadRequest(fields: Record<string, string | File>): Request {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  return new Request(`${ORIGIN}/api/admin/media`, { method: 'POST', body: form });
}

const jpegFile = (name = 'anh-meo.jpg') => new File([JPEG], name, { type: 'image/jpeg' });

async function mediaCount(): Promise<number> {
  const [row] = await db().select({ n: count() }).from(media);
  return row?.n ?? 0;
}

async function r2Count(): Promise<number> {
  const listed = await env.MEDIA.list();
  return listed.objects.length;
}

/** Không có object R2 hay dòng D1 (media, audit_log) mới sau `run`. */
async function expectNothingWritten(run: () => Promise<Response>): Promise<Response> {
  const before = { media: await mediaCount(), r2: await r2Count(), audit: await auditCount() };
  const res = await run();
  expect({ media: await mediaCount(), r2: await r2Count(), audit: await auditCount() }).toEqual(
    before,
  );
  return res;
}

async function auditCount(): Promise<number> {
  const [row] = await db().select({ n: count() }).from(auditLog);
  return row?.n ?? 0;
}

async function errorOf(res: Response): Promise<ApiErrorBody['error']> {
  return ((await res.json()) as ApiErrorBody).error;
}

/** D1 bọc binding thật, đếm mọi câu lệnh gửi đi (trong batch hay chạy riêng). */
function statementCountingDb(): { db: Database; counts: { statements: number; batch: number } } {
  const real = env.DB;
  const counts = { statements: 0, batch: 0 };
  const d1 = {
    prepare: (query: string) => {
      counts.statements++;
      return real.prepare(query);
    },
    batch: (stmts: D1PreparedStatement[]) => {
      counts.batch++;
      return real.batch(stmts);
    },
  };
  return { db: createDb(d1 as unknown as D1Database), counts };
}

/** Thêm `n` ảnh có `created_at` tăng dần từ `base` (ảnh cuối mới nhất); trả id theo thứ tự đó. */
async function addImages(n: number, base: string): Promise<string[]> {
  const start = Date.parse(base);
  const rows = Array.from({ length: n }, (_, i) => {
    const id = crypto.randomUUID();
    return {
      id,
      r2Key: `images/${id}.webp`,
      kind: 'image' as const,
      contentType: 'image/webp' as const,
      sizeBytes: 2048,
      width: 600,
      height: 900,
      originalFilename: `anh-${i}.webp`,
      uploadedBy: 'jane@example.vn',
      createdAt: new Date(start + i * 1000).toISOString(),
    };
  });
  // D1 nhận tối đa 100 tham số mỗi lệnh: chèn từng lô nhỏ.
  for (let i = 0; i < rows.length; i += 8)
    await db()
      .insert(media)
      .values(rows.slice(i, i + 8));
  return rows.map((r) => r.id);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('POST /api/admin/media', () => {
  it('JPEG với kind=image → 201, có object R2, dòng media, audit_log và xoá cache', async () => {
    const { ctx, purge, settle } = harness();
    const res = await handleUploadMedia(
      uploadRequest({ file: jpegFile(), kind: 'image', width: '800', height: '1200' }),
      ctx,
      REQUEST_ID,
    );
    expect(res.status).toBe(201);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const body = (await res.json()) as MediaRecord;
    expect(body).toEqual({
      id: expect.stringMatching(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      ),
      kind: 'image',
      url: `${testCfg.mediaBaseUrl}/images/${body.id}.jpg`,
      content_type: 'image/jpeg',
      size_bytes: JPEG.byteLength,
      width: 800,
      height: 1200,
      original_filename: 'anh-meo.jpg',
      uploaded_by: USER.email,
      created_at: NOW.toISOString(),
    });

    const object = await env.MEDIA.get(`images/${body.id}.jpg`);
    expect(object).not.toBeNull();
    expect(object?.httpMetadata).toMatchObject({
      contentType: 'image/jpeg',
      cacheControl: 'public, max-age=31536000, immutable',
    });
    expect(new Uint8Array(await object!.arrayBuffer())).toEqual(JPEG);

    const row = await db().select().from(media).where(eq(media.id, body.id)).get();
    expect(row).toMatchObject({ r2Key: `images/${body.id}.jpg`, uploadedBy: USER.email });
    const audit = await db()
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.entityType, 'media'), eq(auditLog.entityId, body.id)));
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ action: 'create', actorEmail: USER.email, beforeJson: null });
    expect(JSON.parse(audit[0]!.afterJson!)).toMatchObject({
      id: body.id,
      r2_key: `images/${body.id}.jpg`,
      uploaded_by: USER.email,
    });
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);
  });

  it('MP3 với kind=audio → key audio/<uuid>.mp3; width gửi kèm bị bỏ (null)', async () => {
    const { ctx } = harness();
    const res = await handleUploadMedia(
      uploadRequest({
        file: new File([MP3], 'gioi-thieu.mp3', { type: 'audio/mpeg' }),
        kind: 'audio',
        width: '800',
        height: 'abc',
      }),
      ctx,
      REQUEST_ID,
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as MediaRecord;
    expect(body).toMatchObject({
      kind: 'audio',
      content_type: 'audio/mpeg',
      width: null,
      height: null,
    });
    expect(body.url).toBe(`${testCfg.mediaBaseUrl}/audio/${body.id}.mp3`);
    expect(await env.MEDIA.head(`audio/${body.id}.mp3`)).not.toBeNull();
  });

  it('tên file 300 ký tự → lưu 255 ký tự; tên rỗng → null', async () => {
    const { ctx } = harness();
    const long = `${'ả'.repeat(296)}.jpg`;
    const res = await handleUploadMedia(
      uploadRequest({ file: jpegFile(long), kind: 'image' }),
      ctx,
      REQUEST_ID,
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as MediaRecord;
    expect([...body.original_filename!]).toHaveLength(255);
    expect(body.original_filename).toBe('ả'.repeat(255));
    expect(body).toMatchObject({ width: null, height: null });

    // Gọi service trực tiếp: multipart không chở được tên file chỉ có khoảng trắng một cách tin cậy.
    const unnamed = await uploadMedia(ctx, { file: jpegFile('   '), kind: 'image' });
    expect(unnamed.original_filename).toBeNull();
  });

  it.each([
    ['0', 'out_of_range'],
    ['-3', 'out_of_range'],
    ['100001', 'out_of_range'],
    ['abc', 'invalid_format'],
    ['1.5', 'invalid_format'],
  ])('width=%s → 400 %s, không ghi R2 hay D1', async (width, code) => {
    const { ctx } = harness();
    const res = await expectNothingWritten(() =>
      handleUploadMedia(uploadRequest({ file: jpegFile(), kind: 'image', width }), ctx, REQUEST_ID),
    );
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.fields).toEqual([{ path: 'width', code, message: expect.any(String) }]);
  });

  it('HEIC đổi tên .jpg → 415 UNSUPPORTED_FILE_TYPE, không ghi R2 hay D1', async () => {
    const { ctx } = harness();
    const heic = new File([HEIC], 'anh.jpg', { type: 'image/jpeg' });
    const res = await expectNothingWritten(() =>
      handleUploadMedia(uploadRequest({ file: heic, kind: 'image' }), ctx, REQUEST_ID),
    );
    expect(res.status).toBe(415);
    expect((await errorOf(res)).code).toBe('UNSUPPORTED_FILE_TYPE');
  });

  it('JPEG gửi với kind=audio → 415', async () => {
    const { ctx } = harness();
    const res = await expectNothingWritten(() =>
      handleUploadMedia(uploadRequest({ file: jpegFile(), kind: 'audio' }), ctx, REQUEST_ID),
    );
    expect(res.status).toBe(415);
    expect((await errorOf(res)).code).toBe('UNSUPPORTED_FILE_TYPE');
  });

  it('file 0 byte → 415', async () => {
    const { ctx } = harness();
    const empty = new File([], 'rong.jpg', { type: 'image/jpeg' });
    const res = await expectNothingWritten(() =>
      handleUploadMedia(uploadRequest({ file: empty, kind: 'image' }), ctx, REQUEST_ID),
    );
    expect(res.status).toBe(415);
  });

  it('file 20 MB + 1 byte → 413 FILE_TOO_LARGE, không ghi R2 hay D1', async () => {
    const { ctx } = harness();
    const big = new Uint8Array(LIMITS.uploadBytes + 1);
    big.set(JPEG);
    const res = await expectNothingWritten(() =>
      handleUploadMedia(
        uploadRequest({ file: new File([big], 'to.jpg'), kind: 'image' }),
        ctx,
        REQUEST_ID,
      ),
    );
    expect(res.status).toBe(413);
    expect((await errorOf(res)).code).toBe('FILE_TOO_LARGE');
  });

  it('Content-Length khai báo vượt trần → 413 trước khi đọc body', async () => {
    const { ctx } = harness();
    const body = new ReadableStream<Uint8Array>({
      pull: () => {
        throw new Error('không được đọc body');
      },
    });
    const req = new Request(`${ORIGIN}/api/admin/media`, {
      method: 'POST',
      headers: {
        'Content-Type': 'multipart/form-data; boundary=x',
        'Content-Length': String(LIMITS.uploadBytes * 2),
      },
      body,
    });
    const res = await handleUploadMedia(req, ctx, REQUEST_ID);
    expect(res.status).toBe(413);
    expect((await errorOf(res)).code).toBe('FILE_TOO_LARGE');
  });

  it('body không có Content-Length mà vượt trần → 413 khi đang đọc luồng', async () => {
    const { ctx } = harness();
    const chunk = new Uint8Array(1024 * 1024);
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent > LIMITS.uploadBytes * 2) return controller.close();
        sent += chunk.byteLength;
        controller.enqueue(chunk);
      },
    });
    const req = new Request(`${ORIGIN}/api/admin/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/form-data; boundary=x' },
      body,
    });
    const res = await expectNothingWritten(() => handleUploadMedia(req, ctx, REQUEST_ID));
    expect(res.status).toBe(413);
    expect(sent).toBeLessThan(LIMITS.uploadBytes * 2);
  });

  it('Content-Type của request là JSON → 415 UNSUPPORTED_MEDIA_TYPE', async () => {
    const { ctx } = harness();
    const req = new Request(`${ORIGIN}/api/admin/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'image' }),
    });
    const res = await expectNothingWritten(() => handleUploadMedia(req, ctx, REQUEST_ID));
    expect(res.status).toBe(415);
    expect((await errorOf(res)).code).toBe('UNSUPPORTED_MEDIA_TYPE');
  });

  it('body multipart hỏng → 400 VALIDATION_FAILED', async () => {
    const { ctx } = harness();
    const req = new Request(`${ORIGIN}/api/admin/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/form-data; boundary=x' },
      body: 'không phải multipart',
    });
    const res = await expectNothingWritten(() => handleUploadMedia(req, ctx, REQUEST_ID));
    expect(res.status).toBe(400);
    expect((await errorOf(res)).code).toBe('VALIDATION_FAILED');
  });

  it('thiếu file và kind sai → 400 nêu từng trường', async () => {
    const { ctx } = harness();
    const res = await expectNothingWritten(() =>
      handleUploadMedia(uploadRequest({ kind: 'video' }), ctx, REQUEST_ID),
    );
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.fields?.map((f) => [f.path, f.code])).toEqual([
      ['file', 'required'],
      ['kind', 'invalid_format'],
    ]);
  });

  it('ghi D1 lỗi sau khi đã ghi R2 → 500 và log khoá R2 mồ côi', async () => {
    const real = env.DB;
    const failing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: () => Promise.reject(new Error('D1 hỏng')),
    } as unknown as D1Database);
    const { ctx, purge } = harness(failing);
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const before = await r2Count();

    const res = await handleUploadMedia(
      uploadRequest({ file: jpegFile(), kind: 'image' }),
      ctx,
      REQUEST_ID,
    );
    expect(res.status).toBe(500);
    expect(await r2Count()).toBe(before + 1);
    const orphan = errorLog.mock.calls
      .map(([line]) => JSON.parse(String(line)) as Record<string, unknown>)
      .find((entry) => entry.msg === 'media_orphan_r2_object');
    expect(orphan).toMatchObject({
      r2_key: expect.stringMatching(/^images\/[0-9a-f-]{36}\.jpg$/),
    });
    expect(await env.MEDIA.head(String(orphan?.r2_key))).not.toBeNull();
    expect(purge).not.toHaveBeenCalled();
  });
});

describe('toMediaUsages', () => {
  const row = (mediaId: string, entityType: Usage['entity_type'], entityId: string) => ({
    mediaId,
    entityType,
    entityId,
    label: `nhãn ${entityId}`,
  });

  it('bỏ dòng của file không có trong mediaIds; file dùng ở hai nơi → hai Usage', () => {
    const map = toMediaUsages(
      [row('a', 'reader', 'meo'), row('b', 'tool', 'tarot-rider'), row('a', 'draw_guide', 'tarot')],
      ['a', 'c'],
    );
    expect([...map.keys()]).toEqual(['a']);
    expect(map.get('a')).toEqual([
      { entity_type: 'reader', entity_id: 'meo', label: 'nhãn meo' },
      { entity_type: 'draw_guide', entity_id: 'tarot', label: 'nhãn tarot' },
    ]);
    expect(map.has('b')).toBe(false);
  });

  it('cùng một thực thể dùng file ở hai cột (audio giới thiệu và kết nối) → một Usage', () => {
    const map = toMediaUsages([row('a', 'reader', 'meo'), row('a', 'reader', 'meo')], ['a']);
    expect(map.get('a')).toHaveLength(1);
  });
});

describe('GET /api/admin/media', () => {
  const listRequest = (query: string) => new Request(`${ORIGIN}/api/admin/media?${query}`);

  async function list(query: string, database: Database = db()) {
    const res = await handleListMedia(listRequest(query), harness(database).ctx, REQUEST_ID);
    expect(res.status).toBe(200);
    return (await res.json()) as Paged<MediaListItem>;
  }

  it('?kind=image&page=1&page_size=2 → 2 ảnh mới nhất, total đúng, có uploaded_by và used_in', async () => {
    const [older, newer, newest] = await addImages(3, '2030-01-01T00:00:00.000Z');
    await db().update(readers).set({ thumbnailId: newest! }).where(eq(readers.id, 'meo'));
    const [images] = await db().select({ n: count() }).from(media).where(eq(media.kind, 'image'));

    const page = await list('kind=image&page=1&page_size=2');
    expect(page).toMatchObject({ page: 1, page_size: 2, total: images!.n });
    expect(page.items.map((i) => i.id)).toEqual([newest, newer]);
    expect(page.items.every((i) => i.kind === 'image' && i.uploaded_by === 'jane@example.vn')).toBe(
      true,
    );
    expect(page.items[0]).toMatchObject({
      url: `${testCfg.mediaBaseUrl}/images/${newest}.webp`,
      original_filename: 'anh-2.webp',
      width: 600,
      height: 900,
      created_at: '2030-01-01T00:00:02.000Z',
    });
    expect(page.items[0]!.used_in).toContainEqual({
      entity_type: 'reader',
      entity_id: 'meo',
      label: 'Mèo',
    });
    expect(page.items[1]!.used_in).toEqual([]);
    expect(page.items.map((i) => i.id)).not.toContain(older);

    await db().update(readers).set({ thumbnailId: null }).where(eq(readers.id, 'meo'));
  });

  it('kind=audio chỉ trả audio; kind lạ → 400', async () => {
    const page = await list('kind=audio&page_size=100');
    expect(page.items.every((i) => i.kind === 'audio')).toBe(true);

    const res = await handleListMedia(listRequest('kind=video'), harness().ctx, REQUEST_ID);
    expect(res.status).toBe(400);
    expect((await errorOf(res)).fields?.[0]).toMatchObject({
      path: 'kind',
      code: 'invalid_format',
    });
  });

  it.each([30, 100])(
    '%i media ở page_size tương ứng → used_in đúng từng file, ≤ 10 câu lệnh D1',
    async (size) => {
      const ids = await addImages(size, `${2031 + size}-01-01T00:00:00.000Z`);
      const newestFirst = [...ids].reverse();
      const expected = new Map<string, Usage[]>();
      const use = (id: string, usage: Usage) =>
        expected.set(id, [...(expected.get(id) ?? []), usage]);

      // Mỗi nơi tham chiếu media đều có mặt; một file dùng ở hai nơi.
      const [a, b, c, d, e, f] = ids;
      await db()
        .update(readers)
        .set({ thumbnailId: a!, introAudioId: null, connectionAudioId: null })
        .where(eq(readers.id, 'jane'));
      use(a!, { entity_type: 'reader', entity_id: 'jane', label: 'Jane' });
      await db().insert(readerDeckPhotos).values({ readerId: 'lan-uyen', mediaId: b! });
      use(b!, { entity_type: 'reader', entity_id: 'lan-uyen', label: 'Lan Uyên' });
      await db().insert(toolPhotos).values({ toolId: 'isis-oracle', mediaId: c! });
      use(c!, { entity_type: 'tool', entity_id: 'isis-oracle', label: 'Isis Oracle' });
      await db().insert(drawGuideInfographics).values({ method: 'astrology', mediaId: d! });
      use(d!, { entity_type: 'draw_guide', entity_id: 'astrology', label: 'Bản đồ sao' });
      await db().insert(toolPhotos).values({ toolId: 'tarot-rider', mediaId: e! });
      await db().insert(drawGuideInfographics).values({ method: 'tarot', mediaId: e! });
      use(e!, { entity_type: 'tool', entity_id: 'tarot-rider', label: 'Tarot Rider' });
      use(e!, { entity_type: 'draw_guide', entity_id: 'tarot', label: 'Tarot' });
      expect(f).toBeDefined();

      const { db: counted, counts } = statementCountingDb();
      const page = await list(`kind=image&page=1&page_size=${size}`, counted);
      expect(page.items.map((i) => i.id)).toEqual(newestFirst);
      for (const item of page.items) {
        expect(item.used_in).toEqual(expect.arrayContaining(expected.get(item.id) ?? []));
        expect(item.used_in).toHaveLength((expected.get(item.id) ?? []).length);
      }
      expect(counts.statements).toBeLessThanOrEqual(10);
      expect(counts.batch).toBe(1);

      // Trả lại trạng thái cho ca sau.
      await db().update(readers).set({ thumbnailId: null }).where(eq(readers.id, 'jane'));
      await db().delete(readerDeckPhotos).where(inArray(readerDeckPhotos.mediaId, ids));
      await db().delete(toolPhotos).where(inArray(toolPhotos.mediaId, ids));
      await db().delete(drawGuideInfographics).where(inArray(drawGuideInfographics.mediaId, ids));
    },
  );
});

describe('DELETE /api/admin/media/{id}', () => {
  it('ảnh đang là ảnh công cụ tarot-rider → 409 IN_USE có usages, không xoá gì', async () => {
    const mediaId = await addToolPhoto('tarot-rider');
    const { ctx } = harness();
    const res = await expectNothingWritten(() => handleDeleteMedia(mediaId, ctx, REQUEST_ID));
    expect(res.status).toBe(409);
    const error = await errorOf(res);
    expect(error.code).toBe('IN_USE');
    expect(error.usages?.[0]).toEqual({
      entity_type: 'tool',
      entity_id: 'tarot-rider',
      label: 'Tarot Rider',
    });
    expect(error.fields).toBeUndefined();
  });

  it('file được gán vào công cụ sau khi kiểm tra mà trước khi xoá → 409 IN_USE có usages (không phải 500)', async () => {
    const mediaId = await addMedia('image');
    const racing = interleavedDb(() =>
      db().insert(toolPhotos).values({ toolId: 'tarot-rider', mediaId, sortOrder: 99 }),
    );
    const { ctx, purge } = harness(racing);
    const res = await handleDeleteMedia(mediaId, ctx, REQUEST_ID);
    expect(res.status).toBe(409);
    const error = await errorOf(res);
    expect(error.code).toBe('IN_USE');
    expect(error.usages).toEqual([
      { entity_type: 'tool', entity_id: 'tarot-rider', label: 'Tarot Rider' },
    ]);
    expect(await db().select().from(media).where(eq(media.id, mediaId)).get()).toBeDefined();
    expect(purge).not.toHaveBeenCalled();
    await db().delete(toolPhotos).where(eq(toolPhotos.mediaId, mediaId));
  });

  it('file không dùng → 204, mất dòng D1 lẫn object R2, có audit, xoá cache; không batch đọc', async () => {
    const { ctx: uploadCtx } = harness();
    const created = (await (
      await handleUploadMedia(
        uploadRequest({ file: jpegFile(), kind: 'image' }),
        uploadCtx,
        REQUEST_ID,
      )
    ).json()) as MediaRecord;
    const key = `images/${created.id}.jpg`;
    expect(await env.MEDIA.head(key)).not.toBeNull();

    const { db: counted, counts } = statementCountingDb();
    const { ctx, purge, settle } = harness(counted);
    const res = await handleDeleteMedia(created.id, ctx, REQUEST_ID);
    expect(res.status).toBe(204);
    expect(await res.text()).toBe('');
    // Một batch duy nhất là của commitWrite (DELETE + audit_log).
    expect(counts.batch).toBe(1);

    expect(await db().select().from(media).where(eq(media.id, created.id)).get()).toBeUndefined();
    expect(await env.MEDIA.head(key)).toBeNull();
    const audit = await db()
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.entityId, created.id), eq(auditLog.action, 'delete')));
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ entityType: 'media', afterJson: null });
    expect(JSON.parse(audit[0]!.beforeJson!)).toMatchObject({ id: created.id, r2_key: key });
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);
  });

  it('id không có → 404 NOT_FOUND', async () => {
    const res = await handleDeleteMedia(crypto.randomUUID(), harness().ctx, REQUEST_ID);
    expect(res.status).toBe(404);
    expect((await errorOf(res)).code).toBe('NOT_FOUND');
  });

  it('xoá R2 lỗi → vẫn 204 (đã xoá D1), chỉ ghi log', async () => {
    const [id] = await addImages(1, '2029-01-01T00:00:00.000Z');
    const bucket = {
      delete: () => Promise.reject(new Error('R2 hỏng')),
    } as unknown as R2Bucket;
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await handleDeleteMedia(id!, harness(db(), bucket).ctx, REQUEST_ID);
    expect(res.status).toBe(204);
    expect(await db().select().from(media).where(eq(media.id, id!)).get()).toBeUndefined();
    const logged = errorLog.mock.calls.map(([line]) => JSON.parse(String(line)) as { msg: string });
    expect(logged.map((l) => l.msg)).toContain('media_r2_delete_failed');
  });
});
