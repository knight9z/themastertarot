// API chủ đề (api-specification.md mục 6.5): không bao giờ lưu được chủ đề tình cảm (VAL-15, BR-01;
// test bắt buộc 4, phần 2); xoá tự do; mọi ghi qua commitWrite (audit + xoá cache, AC chung M4).
import { env } from 'cloudflare:workers';
import { count, eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminApiContext } from '../../src/server/api/admin-route';
import {
  handleTopicCreate,
  handleTopicDelete,
  handleTopicUpdate,
} from '../../src/server/api/topics';
import { createDb, type Database } from '../../src/server/db/client';
import { auditLog, topics } from '../../src/server/db/schema';
import { listTopicsForAdmin } from '../../src/server/modules/topics/service';
import type { ApiErrorBody, TopicRecord } from '../../src/shared/api-types';
import { countingDb, db, testCfg } from './fixtures';

const NOW = new Date('2026-12-02T01:00:00.000Z');
const NOW_ISO = NOW.toISOString();
const SITE = 'https://admin.example.test';
const REQUEST_ID = 'req-topics';
const SEEDED = ['self-development', 'work', 'business', 'family', 'relationships', 'finance'];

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

const create = (body: unknown, ctx = harness().ctx) =>
  handleTopicCreate(jsonRequest('POST', 'topics', body), ctx, REQUEST_ID);

const update = (id: string, body: unknown, ctx = harness().ctx) =>
  handleTopicUpdate(id, jsonRequest('PUT', `topics/${id}`, body), ctx, REQUEST_ID);

const remove = (id: string, ctx = harness().ctx) => handleTopicDelete(id, ctx, REQUEST_ID);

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

async function topicsCount(): Promise<number> {
  const [row] = await db().select({ n: count() }).from(topics);
  return row?.n ?? 0;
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

describe('POST /api/admin/topics', () => {
  it("'Các mối quan hệ' → 201 bản ghi đầy đủ ở cuối danh sách; một dòng audit; xoá cache", async () => {
    const { ctx, purge, settle } = harness();
    const res = await create({ id: 'cac-moi-quan-he', name: { vi: 'Các mối quan hệ' } }, ctx);
    expect(res.status).toBe(201);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const record = (await res.json()) as TopicRecord;
    expect(record).toEqual({
      id: 'cac-moi-quan-he',
      name: { vi: 'Các mối quan hệ' },
      // Dữ liệu khởi tạo có 6 chủ đề, sort_order 1–6.
      sort_order: 7,
      created_at: NOW_ISO,
      updated_at: NOW_ISO,
    });
    const audit = await auditRows('cac-moi-quan-he');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      action: 'create',
      entityType: 'topic',
      actorEmail: USER.email,
      beforeJson: null,
    });
    expect(JSON.parse(String(audit[0]?.afterJson))).toEqual(record);
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);
  });

  it.each(['Tình cảm', 'tình yêu', 'Người yêu', 'hẹn hò', 'Love', 'tinh cam'])(
    "name.vi='%s' → 400 romance_topic tại name.vi; không ghi",
    async (vi) => {
      const total = await topicsCount();
      const res = await expectNoWrite((ctx) => create({ id: 'tinh-cam', name: { vi } }, ctx));
      expect(res.status).toBe(400);
      const error = await errorOf(res);
      expect(error.code).toBe('VALIDATION_FAILED');
      expect(error.fields?.[0]).toMatchObject({ path: 'name.vi', code: 'romance_topic' });
      expect(await topicsCount()).toBe(total);
    },
  );

  it("name.en='Dating' (vi hợp lệ) → 400 romance_topic tại name.en", async () => {
    const res = await expectNoWrite((ctx) =>
      create({ id: 'gia-dinh-moi', name: { vi: 'Gia đình', en: 'Dating' } }, ctx),
    );
    expect(res.status).toBe(400);
    expect((await errorOf(res)).fields).toEqual([
      expect.objectContaining({ path: 'name.en', code: 'romance_topic' }),
    ]);
  });

  it('tên có chủ đề tình cảm bị chặn dù id hợp lệ và tên khác chữ hoa, dấu cách thừa', async () => {
    const res = await create({ id: 'x-1', name: { vi: '  CHUYỆN  Tình   Yêu ' } });
    expect(res.status).toBe(400);
    expect((await errorOf(res)).fields?.[0]?.code).toBe('romance_topic');
  });

  it('tạo trùng id → 409 ID_TAKEN, không ghi', async () => {
    const res = await expectNoWrite((ctx) => create({ id: 'family', name: { vi: 'Trùng' } }, ctx));
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('ID_TAKEN');
  });

  it("id='Sai Slug' → 400 invalid_format", async () => {
    const res = await create({ id: 'Sai Slug', name: { vi: 'Hợp lệ' } });
    expect(res.status).toBe(400);
    expect((await errorOf(res)).fields?.[0]).toMatchObject({ path: 'id', code: 'invalid_format' });
  });

  it('người khác tạo cùng id ngay trước khi ghi → vẫn 409 ID_TAKEN', async () => {
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .insert(topics)
          .values({ id: 'dua-nhau', name: { vi: 'Người kia' } });
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const res = await create({ id: 'dua-nhau', name: { vi: 'Của tôi' } }, ctx);
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('ID_TAKEN');
    const row = await db().select().from(topics).where(eq(topics.id, 'dua-nhau')).get();
    expect(row?.name).toEqual({ vi: 'Người kia' });
    expect(await auditRows('dua-nhau')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });
});

describe('PUT /api/admin/topics/{id}', () => {
  it('đúng expected_updated_at → 200 bản ghi mới, audit có bản trước và sau; xoá cache', async () => {
    // Chủ đề riêng của test: dữ liệu giữ lại giữa các test trong file.
    await create({ id: 'se-sua', name: { vi: 'Gia đình' } });
    const before = await db().select().from(topics).where(eq(topics.id, 'se-sua')).get();
    const { ctx, purge, settle } = harness();
    const res = await update(
      'se-sua',
      {
        name: { vi: 'Gia đình và bạn bè', en: 'Family' },
        expected_updated_at: before?.updatedAt,
      },
      ctx,
    );
    expect(res.status).toBe(200);
    const record = (await res.json()) as TopicRecord;
    expect(record).toMatchObject({
      id: 'se-sua',
      name: { vi: 'Gia đình và bạn bè', en: 'Family' },
      updated_at: NOW_ISO,
    });
    const audit = (await auditRows('se-sua')).filter((r) => r.action === 'update');
    expect(audit).toHaveLength(1);
    expect(JSON.parse(String(audit[0]?.beforeJson))).toMatchObject({ name: { vi: 'Gia đình' } });
    expect(JSON.parse(String(audit[0]?.afterJson))).toEqual(record);
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);
  });

  it("đổi 'Gia đình' thành 'Hẹn hò' → 400 romance_topic, DB không đổi", async () => {
    const before = await db().select().from(topics).where(eq(topics.id, 'family')).get();
    const res = await expectNoWrite((ctx) =>
      update('family', { name: { vi: 'Hẹn hò' }, expected_updated_at: before?.updatedAt }, ctx),
    );
    expect(res.status).toBe(400);
    expect((await errorOf(res)).fields?.[0]).toMatchObject({
      path: 'name.vi',
      code: 'romance_topic',
    });
    expect(await db().select().from(topics).where(eq(topics.id, 'family')).get()).toEqual(before);
  });

  it("name.en='Romance' khi sửa → 400 tại name.en, DB không đổi", async () => {
    const before = await db().select().from(topics).where(eq(topics.id, 'work')).get();
    const res = await update('work', {
      name: { vi: 'Công việc', en: 'Romance' },
      expected_updated_at: before?.updatedAt,
    });
    expect(res.status).toBe(400);
    expect((await errorOf(res)).fields?.[0]).toMatchObject({
      path: 'name.en',
      code: 'romance_topic',
    });
    expect(await db().select().from(topics).where(eq(topics.id, 'work')).get()).toEqual(before);
  });

  it('sai expected_updated_at → 409 STALE_WRITE; thiếu → 400; không ghi', async () => {
    const body = { name: { vi: 'Không lưu' } };
    const stale = await expectNoWrite((ctx) =>
      update('family', { ...body, expected_updated_at: '2000-01-01T00:00:00.000Z' }, ctx),
    );
    expect(stale.status).toBe(409);
    expect((await errorOf(stale)).code).toBe('STALE_WRITE');

    const missing = await expectNoWrite((ctx) => update('family', body, ctx));
    expect(missing.status).toBe(400);
    expect((await errorOf(missing)).fields?.[0]).toMatchObject({
      path: 'expected_updated_at',
      code: 'required',
    });
    const row = await db().select().from(topics).where(eq(topics.id, 'family')).get();
    expect(row?.name).toEqual({ vi: 'Gia đình' });
  });

  it('bản ghi đổi sau khi đọc mà trước khi ghi → 409 STALE_WRITE, không ghi', async () => {
    const before = await db().select().from(topics).where(eq(topics.id, 'finance')).get();
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .update(topics)
          .set({ updatedAt: '2026-12-02T00:30:00.000Z' })
          .where(eq(topics.id, 'finance'));
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const res = await update(
      'finance',
      { name: { vi: 'Đua nhau' }, expected_updated_at: before?.updatedAt },
      ctx,
    );
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('STALE_WRITE');
    const row = await db().select().from(topics).where(eq(topics.id, 'finance')).get();
    expect(row?.name).toEqual({ vi: 'Tài chính' });
    expect(await auditRows('finance')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('id không có → 404 NOT_FOUND', async () => {
    const res = await update('khong-co', {
      name: { vi: 'X' },
      expected_updated_at: NOW_ISO,
    });
    expect(res.status).toBe(404);
    expect((await errorOf(res)).code).toBe('NOT_FOUND');
  });
});

describe('DELETE /api/admin/topics/{id}', () => {
  it('xoá tự do → 204, mất dòng, một dòng audit có bản trước; xoá cache', async () => {
    await create({ id: 'se-xoa', name: { vi: 'Sẽ xoá' } });
    const { ctx, purge, settle } = harness();
    const res = await remove('se-xoa', ctx);
    expect(res.status).toBe(204);
    expect(await db().select().from(topics).where(eq(topics.id, 'se-xoa')).get()).toBe(undefined);
    const audit = (await auditRows('se-xoa')).filter((r) => r.action === 'delete');
    expect(audit).toHaveLength(1);
    expect(JSON.parse(String(audit[0]?.beforeJson))).toMatchObject({ id: 'se-xoa' });
    expect(audit[0]?.afterJson).toBeNull();
    await settle();
    expect(purge).toHaveBeenCalledOnce();
  });

  it('id không có → 404 NOT_FOUND, không ghi', async () => {
    const res = await expectNoWrite((ctx) => remove('khong-co', ctx));
    expect(res.status).toBe(404);
    expect((await errorOf(res)).code).toBe('NOT_FOUND');
  });
});

describe('listTopicsForAdmin', () => {
  it('sáu chủ đề khởi tạo theo sort_order, đúng dạng TopicRecord; một truy vấn đơn, không batch', async () => {
    const { db: counted, counts } = countingDb();
    const list = await listTopicsForAdmin(counted);
    expect(list.map((t) => t.id).filter((id) => SEEDED.includes(id))).toEqual(SEEDED);
    expect(list.find((t) => t.id === 'self-development')).toEqual({
      id: 'self-development',
      name: { vi: 'Phát triển bản thân' },
      sort_order: 1,
      created_at: expect.any(String),
      updated_at: expect.any(String),
    });
    expect(counts.batch).toBe(0);
  });
});
