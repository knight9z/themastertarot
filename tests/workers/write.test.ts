// Cách ghi duy nhất (T2.5): một batch D1 gồm lệnh nghiệp vụ và audit_log, guard, xoá cache.
import { env } from 'cloudflare:workers';
import { and, eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDb, type Database } from '../../src/server/db/client';
import { auditLog, topics } from '../../src/server/db/schema';
import { ApiError } from '../../src/server/lib/errors';
import {
  assertFresh,
  commitWrite,
  nowIso,
  type AdminContext,
  type AuditEntry,
} from '../../src/server/lib/write';
import { db, testCfg } from './fixtures';

const NOW = new Date('2026-12-02T01:00:00.000Z');
const SEEDED_AT = '2026-12-01T00:00:00.000Z';

type Harness = {
  ctx: AdminContext;
  purge: ReturnType<typeof vi.fn<(tags: string[]) => Promise<void>>>;
  waitUntil: ReturnType<typeof vi.fn<(p: Promise<unknown>) => void>>;
  settle: () => Promise<void>;
};

function harness(database: Database = db()): Harness {
  const pending: Promise<unknown>[] = [];
  const purge = vi.fn<(tags: string[]) => Promise<void>>(async () => {});
  const waitUntil = vi.fn<(p: Promise<unknown>) => void>((p) => {
    pending.push(p);
  });
  const ctx: AdminContext = {
    db: database,
    cfg: testCfg,
    user: { email: 'meo@example.vn' },
    now: () => NOW,
    waitUntil,
    purge,
  };
  return { ctx, purge, waitUntil, settle: async () => void (await Promise.all(pending)) };
}

// Ghi lại số tham số của mỗi câu lệnh gửi tới D1 (D1 giới hạn 100 tham số mỗi lệnh).
function recordingDb(sink: { sql: string; params: number }[]): Database {
  const real = env.DB;
  const d1 = {
    prepare(query: string) {
      const stmt = real.prepare(query);
      const bind = stmt.bind.bind(stmt);
      stmt.bind = (...values: unknown[]) => {
        sink.push({ sql: query, params: values.length });
        return bind(...values);
      };
      return stmt;
    },
    batch: (stmts: D1PreparedStatement[]) => real.batch(stmts),
  };
  return createDb(d1 as unknown as D1Database);
}

const topicEntry = (id: string, before: unknown, after: unknown): AuditEntry => ({
  action: 'update',
  entityType: 'topic',
  entityId: id,
  before,
  after,
});

async function auditRows() {
  return db().select().from(auditLog).orderBy(auditLog.id);
}

async function topicName(id: string) {
  const row = await db().select().from(topics).where(eq(topics.id, id)).get();
  return row?.name;
}

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM audit_log'),
    env.DB.prepare('DELETE FROM topics'),
  ]);
  await db()
    .insert(topics)
    .values({ id: 'cong-viec', name: { vi: 'Công việc' }, updatedAt: SEEDED_AT });
});

describe('commitWrite', () => {
  it('một lệnh vi phạm CHECK: cả batch huỷ, không có audit_log, không purge', async () => {
    const h = harness();
    const d = h.ctx.db;
    const write = commitWrite(
      h.ctx,
      [
        d.insert(topics).values({ id: 'tai-chinh', name: { vi: 'Tài chính' } }),
        d.insert(topics).values({ id: 'Sai Slug', name: { vi: 'Sai' } }),
      ],
      { action: 'create', entityType: 'topic', entityId: 'tai-chinh', before: null, after: {} },
    );

    await expect(write).rejects.toThrow(/CHECK constraint failed: topics_id_slug/);
    await h.settle();
    const ids = await db().select({ id: topics.id }).from(topics);
    expect(ids).toEqual([{ id: 'cong-viec' }]);
    expect(await auditRows()).toEqual([]);
    expect(h.waitUntil).not.toHaveBeenCalled();
    expect(h.purge).not.toHaveBeenCalled();
  });

  it('thành công: đúng một dòng audit_log từ ctx, rồi purge site-html', async () => {
    const h = harness();
    const before = { id: 'cong-viec', name: { vi: 'Công việc' } };
    const after = { id: 'cong-viec', name: { vi: 'Công việc và sự nghiệp' } };

    const results = await commitWrite(
      h.ctx,
      [
        h.ctx.db
          .update(topics)
          .set({ name: after.name, updatedAt: nowIso(NOW) })
          .where(eq(topics.id, 'cong-viec')),
      ],
      topicEntry('cong-viec', before, after),
    );
    await h.settle();

    expect(results).toHaveLength(1);
    expect(results[0]?.meta.changes).toBe(1);
    expect(await topicName('cong-viec')).toEqual(after.name);
    const rows = await auditRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      occurredAt: '2026-12-02T01:00:00.000Z',
      actorEmail: 'meo@example.vn',
      action: 'update',
      entityType: 'topic',
      entityId: 'cong-viec',
    });
    expect(JSON.parse(rows[0]?.beforeJson ?? 'null')).toEqual(before);
    expect(JSON.parse(rows[0]?.afterJson ?? 'null')).toEqual(after);
    expect(h.purge).toHaveBeenCalledTimes(1);
    expect(h.purge).toHaveBeenCalledWith(['site-html']);
  });

  it('create ghi before_json NULL, delete ghi after_json NULL', async () => {
    const h = harness();
    const d = h.ctx.db;
    await commitWrite(
      h.ctx,
      [
        d.insert(topics).values({ id: 'tai-chinh', name: { vi: 'Tài chính' } }),
        d.delete(topics).where(eq(topics.id, 'cong-viec')),
      ],
      [
        { action: 'create', entityType: 'topic', entityId: 'tai-chinh', before: null, after: {} },
        { action: 'delete', entityType: 'topic', entityId: 'cong-viec', before: {}, after: null },
      ],
    );

    const rows = await auditRows();
    expect(rows.map((r) => [r.action, r.beforeJson, r.afterJson])).toEqual([
      ['create', null, '{}'],
      ['delete', '{}', null],
    ]);
  });

  it('40 dòng audit: đủ 40 dòng, mỗi lệnh INSERT dưới 100 tham số', async () => {
    const sink: { sql: string; params: number }[] = [];
    const h = harness(recordingDb(sink));
    const entries = Array.from({ length: 40 }, (_, i) =>
      topicEntry(`topic-${i}`, { sort_order: i }, { sort_order: 39 - i }),
    );

    await commitWrite(
      h.ctx,
      [h.ctx.db.update(topics).set({ sortOrder: 1 }).where(eq(topics.id, 'cong-viec'))],
      entries,
    );

    const rows = await auditRows();
    expect(rows.map((r) => r.entityId)).toEqual(entries.map((e) => e.entityId));
    const auditInserts = sink.filter((s) => /insert into "audit_log"/i.test(s.sql));
    expect(auditInserts.length).toBeGreaterThan(1);
    for (const s of sink) expect(s.params).toBeLessThan(100);
  });

  describe('guard', () => {
    const staleError = new ApiError(409, 'STALE_WRITE');
    const conditionalUpdate = (d: Database, expectedUpdatedAt: string) =>
      d
        .update(topics)
        .set({ name: { vi: 'Đã sửa' }, updatedAt: nowIso(NOW) })
        .where(and(eq(topics.id, 'cong-viec'), eq(topics.updatedAt, expectedUpdatedAt)));

    it('lệnh được canh khớp 0 dòng: không đổi dữ liệu, không audit, không purge, ném guard.error', async () => {
      const h = harness();
      const entries = Array.from({ length: 20 }, (_, i) => topicEntry(`t-${i}`, {}, {}));

      const write = commitWrite(h.ctx, [conditionalUpdate(h.ctx.db, 'khac')], entries, {
        guard: { index: 0, error: staleError },
      });

      await expect(write).rejects.toBe(staleError);
      await h.settle();
      expect(await topicName('cong-viec')).toEqual({ vi: 'Công việc' });
      expect(await auditRows()).toEqual([]);
      expect(h.waitUntil).not.toHaveBeenCalled();
      expect(h.purge).not.toHaveBeenCalled();
    });

    it('lệnh được canh đổi dòng: audit đặt ngay sau nó, kết quả trả về theo thứ tự statements', async () => {
      const h = harness();
      const d = h.ctx.db;
      const entries = Array.from({ length: 20 }, (_, i) =>
        topicEntry(`t-${i}`, { i, name: 'cũ' }, { i, name: 'mới' }),
      );

      const results = await commitWrite(
        h.ctx,
        [
          conditionalUpdate(d, SEEDED_AT),
          // Lệnh sau guard đổi 0 dòng; nếu audit đứng sau nó thì changes() = 0 và mất audit.
          d.delete(topics).where(eq(topics.id, 'khong-co')),
        ],
        entries,
        { guard: { index: 0, error: staleError } },
      );
      await h.settle();

      expect(results.map((r) => r.meta.changes)).toEqual([1, 0]);
      expect(await topicName('cong-viec')).toEqual({ vi: 'Đã sửa' });
      // Đủ mọi cột của từng dòng (trừ id tự tăng), không chỉ entity_id.
      expect(await auditRows()).toEqual(
        entries.map((e) => ({
          id: expect.any(Number),
          occurredAt: '2026-12-02T01:00:00.000Z',
          actorEmail: 'meo@example.vn',
          action: 'update',
          entityType: 'topic',
          entityId: e.entityId,
          beforeJson: JSON.stringify(e.before),
          afterJson: JSON.stringify(e.after),
        })),
      );
      expect(h.purge).toHaveBeenCalledWith(['site-html']);
    });

    it('actor_email ghi viết thường dù email đăng nhập có chữ hoa', async () => {
      const h = harness();
      await commitWrite(
        { ...h.ctx, user: { email: 'Owner@Example.VN' } },
        [conditionalUpdate(h.ctx.db, SEEDED_AT)],
        topicEntry('cong-viec', {}, {}),
      );
      expect((await auditRows()).map((r) => r.actorEmail)).toEqual(['owner@example.vn']);
    });

    it('mảng audit rỗng thì ném RangeError trước khi ghi (mọi thao tác ghi đều có nhật ký)', async () => {
      const h = harness();
      const write = commitWrite(h.ctx, [conditionalUpdate(h.ctx.db, SEEDED_AT)], []);
      await expect(write).rejects.toThrow(RangeError);
      expect(await topicName('cong-viec')).toEqual({ vi: 'Công việc' });
      expect(await auditRows()).toEqual([]);
      expect(h.purge).not.toHaveBeenCalled();
    });

    it('chỉ số guard ngoài phạm vi statements thì ném lỗi trước khi ghi', async () => {
      const h = harness();
      const write = commitWrite(
        h.ctx,
        [conditionalUpdate(h.ctx.db, SEEDED_AT)],
        topicEntry('cong-viec', {}, {}),
        { guard: { index: 1, error: staleError } },
      );

      await expect(write).rejects.toThrow(RangeError);
      expect(await topicName('cong-viec')).toEqual({ vi: 'Công việc' });
      expect(await auditRows()).toEqual([]);
    });
  });
});

describe('assertFresh', () => {
  it('khác updated_at thì ném 409 STALE_WRITE', () => {
    let caught: unknown;
    try {
      assertFresh('2026-12-02T01:00:00.000Z', '2026-12-02T00:59:59.000Z');
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect(caught).toMatchObject({ status: 409, code: 'STALE_WRITE' });
  });

  it('trùng updated_at thì không ném', () => {
    expect(() => assertFresh(SEEDED_AT, SEEDED_AT)).not.toThrow();
  });
});

describe('nowIso', () => {
  it('ISO 8601 UTC có mili giây, cùng dạng với mặc định của D1', async () => {
    expect(nowIso(new Date(Date.UTC(2026, 11, 2, 1, 0, 0, 0)))).toBe('2026-12-02T01:00:00.000Z');
    const row = await db().get<{ v: string }>(
      sql`select strftime('%Y-%m-%dT%H:%M:%fZ', 'now') as v`,
    );
    expect(nowIso(new Date(row.v))).toBe(row.v);
  });
});
