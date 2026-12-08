// API thông điệp vũ trụ (api-specification.md mục 6.8, PG-20): thêm, sửa, bật/tắt, xoá; luôn còn ít
// nhất một thông điệp đang bật (VAL-17), kể cả khi hai request chạy cùng lúc: điều kiện đếm nằm ngay
// trong câu lệnh được guard của commitWrite (F22). Mọi ghi có một dòng audit và xoá cache (AC chung M4).
import { env } from 'cloudflare:workers';
import { and, count, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminApiContext } from '../../src/server/api/admin-route';
import {
  handleBlessingCreate,
  handleBlessingDelete,
  handleBlessingUpdate,
} from '../../src/server/api/blessings';
import { createDb, type Database } from '../../src/server/db/client';
import { auditLog, blessings } from '../../src/server/db/schema';
import {
  getTodayBlessing,
  listBlessingsForAdmin,
} from '../../src/server/modules/blessings/service';
import type { ApiErrorBody, BlessingAdminItem } from '../../src/shared/api-types';
import { addBlessings, countingDb, db, testCfg } from './fixtures';

const NOW = new Date('2026-12-07T01:00:00.000Z');
const NOW_ISO = NOW.toISOString();
const SITE = 'https://admin.example.test';
const REQUEST_ID = 'req-blessings';

const USER = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ dự án',
  role: 'owner' as const,
  readerId: null,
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

/** D1 chạy `before` ngay trước batch ghi: mô phỏng request khác ghi xong giữa lúc đọc và lúc ghi. */
function racingDb(before: () => Promise<unknown>): Database {
  const real = env.DB;
  return createDb({
    prepare: (query: string) => real.prepare(query),
    batch: async (stmts: D1PreparedStatement[]) => {
      await before();
      return real.batch(stmts);
    },
  } as unknown as D1Database);
}

const jsonRequest = (method: string, path: string, body: unknown) =>
  new Request(`${SITE}/api/admin/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const create = (body: unknown, ctx = harness().ctx) =>
  handleBlessingCreate(jsonRequest('POST', 'blessings', body), ctx, REQUEST_ID);

const update = (id: number | string, body: unknown, ctx = harness().ctx) =>
  handleBlessingUpdate(String(id), jsonRequest('PUT', `blessings/${id}`, body), ctx, REQUEST_ID);

const remove = (id: number | string, ctx = harness().ctx) =>
  handleBlessingDelete(String(id), ctx, REQUEST_ID);

async function errorOf(res: Response): Promise<ApiErrorBody['error']> {
  return ((await res.json()) as ApiErrorBody).error;
}

const pairs = (error: ApiErrorBody['error']) =>
  (error.fields ?? []).map(({ path, code }) => ({ path, code }));

const findRow = (id: number) => db().select().from(blessings).where(eq(blessings.id, id)).get();

async function auditRows(id: number) {
  return db()
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.entityType, 'blessing'), eq(auditLog.entityId, String(id))));
}

async function auditCount(): Promise<number> {
  const [row] = await db().select({ n: count() }).from(auditLog);
  return row?.n ?? 0;
}

async function activeCount(): Promise<number> {
  const [row] = await db()
    .select({ n: count() })
    .from(blessings)
    .where(eq(blessings.isActive, true));
  return row?.n ?? 0;
}

/** Không có dòng audit_log mới và cache không bị xoá sau `run`. */
async function expectNoWrite(run: (ctx: AdminApiContext) => Promise<Response>): Promise<Response> {
  const { ctx, purge, settle } = harness();
  const before = await auditCount();
  const res = await run(ctx);
  await settle();
  expect(await auditCount()).toBe(before);
  expect(purge).not.toHaveBeenCalled();
  return res;
}

beforeEach(async () => {
  await db().delete(blessings);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('POST /api/admin/blessings', () => {
  it('text.vi đúng 1.000 ký tự → 201 bản ghi đầy đủ, mặc định đang bật; một dòng audit; xoá cache', async () => {
    const { ctx, purge, settle } = harness();
    const text = 'á'.repeat(1000);
    const res = await create({ text: { vi: text } }, ctx);
    expect(res.status).toBe(201);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const record = (await res.json()) as BlessingAdminItem;
    expect(record).toEqual({
      id: expect.any(Number),
      text: { vi: text },
      is_active: true,
      created_at: NOW_ISO,
      updated_at: NOW_ISO,
    });
    expect(await findRow(record.id)).toMatchObject({ text: { vi: text }, isActive: true });

    const audit = await auditRows(record.id);
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      action: 'create',
      actorEmail: USER.email,
      occurredAt: NOW_ISO,
      beforeJson: null,
    });
    expect(JSON.parse(String(audit[0]?.afterJson))).toEqual(record);
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);
  });

  it('is_active false và bản tiếng Anh → 201, lưu đúng; en trống coi như không có', async () => {
    const off = (await (
      await create({ text: { vi: 'Tắt', en: 'Off' }, is_active: false })
    ).json()) as BlessingAdminItem;
    expect(off).toMatchObject({ text: { vi: 'Tắt', en: 'Off' }, is_active: false });
    expect((await findRow(off.id))?.isActive).toBe(false);

    const blankEn = (await (
      await create({ text: { vi: '  Bật  ', en: '  ' } })
    ).json()) as BlessingAdminItem;
    expect(blankEn.text).toEqual({ vi: 'Bật' });
  });

  it('text.vi 1.001 ký tự → 400 too_long; chỉ khoảng trắng → 400 required; thiếu → required; không ghi', async () => {
    const long = await expectNoWrite((ctx) => create({ text: { vi: 'a'.repeat(1001) } }, ctx));
    expect(long.status).toBe(400);
    expect(pairs(await errorOf(long))).toEqual([{ path: 'text.vi', code: 'too_long' }]);

    const blank = await expectNoWrite((ctx) => create({ text: { vi: ' \n\t ' } }, ctx));
    expect(blank.status).toBe(400);
    expect(pairs(await errorOf(blank))).toEqual([{ path: 'text.vi', code: 'required' }]);

    const missing = await expectNoWrite((ctx) => create({}, ctx));
    expect(missing.status).toBe(400);
    expect(pairs(await errorOf(missing))).toEqual([{ path: 'text', code: 'required' }]);

    expect(await db().select().from(blessings)).toHaveLength(0);
  });

  it('không dùng lại id của thông điệp đã xoá (AUTOINCREMENT, database-design.md mục 5.13)', async () => {
    const first = (await (await create({ text: { vi: 'Một' } })).json()) as BlessingAdminItem;
    await create({ text: { vi: 'Hai' } });
    expect((await remove(first.id)).status).toBe(204);
    const [last] = await addBlessings([{ text: 'Ba' }]);
    expect((await remove(last ?? 0)).status).toBe(204);
    const next = (await (await create({ text: { vi: 'Bốn' } })).json()) as BlessingAdminItem;
    expect(next.id).toBeGreaterThan(last ?? 0);
  });

  it('người khác thêm thông điệp ngay trước khi ghi → vẫn 201 với id mới, cả hai còn nguyên', async () => {
    let otherId = 0;
    const racing = racingDb(async () => {
      // Chỉ chen một lần: lần ghi lại sau đụng độ không bị chen nữa.
      if (otherId === 0) otherId = (await addBlessings([{ text: 'Người kia' }]))[0] ?? -1;
    });
    const { ctx, purge, settle } = harness(racing);
    const res = await create({ text: { vi: 'Của tôi' } }, ctx);
    expect(res.status).toBe(201);
    const record = (await res.json()) as BlessingAdminItem;
    expect(record.id).not.toBe(otherId);
    expect((await findRow(otherId))?.text).toEqual({ vi: 'Người kia' });
    expect((await findRow(record.id))?.text).toEqual({ vi: 'Của tôi' });
    const audit = await auditRows(record.id);
    expect(audit).toHaveLength(1);
    expect(JSON.parse(String(audit[0]?.afterJson))).toEqual(record);
    await settle();
    expect(purge).toHaveBeenCalledOnce();
  });

  it('đọc sqlite_sequence bị chặn → id = max(id) + 1, vẫn 201; cảnh báo một lần', async () => {
    const [, last = 0] = await addBlessings([{ text: 'A' }, { text: 'B' }]);
    const real = env.DB;
    const blocked = createDb({
      // Câu đọc sqlite_sequence chạy thành câu lỗi (bảng không có), như khi D1 chặn bảng hệ thống.
      prepare: (query: string) =>
        real.prepare(query.includes('sqlite_sequence') ? 'select * from blocked_table' : query),
      batch: (stmts: D1PreparedStatement[]) => real.batch(stmts),
    } as unknown as D1Database);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { ctx } = harness(blocked);

    const first = await create({ text: { vi: 'Một' } }, ctx);
    expect(first.status).toBe(201);
    expect(((await first.json()) as BlessingAdminItem).id).toBe(last + 1);
    const second = await create({ text: { vi: 'Hai' } }, ctx);
    expect(second.status).toBe(201);
    expect(((await second.json()) as BlessingAdminItem).id).toBe(last + 2);

    const warnings = warn.mock.calls.filter(([line]) =>
      String(line).includes('blessing_id_sequence_unavailable'),
    );
    expect(warnings).toHaveLength(1);
  });

  it('batch đã ghi nhưng D1 báo lỗi → không thêm lần nữa: đúng một dòng, 201, một dòng audit; xoá cache', async () => {
    const real = env.DB;
    let failed = false;
    const flaky = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        const results = await real.batch(stmts);
        if (!failed) {
          failed = true;
          throw new Error('D1_ERROR: Network connection lost.');
        }
        return results;
      },
    } as unknown as D1Database);
    const { ctx, purge, settle } = harness(flaky);
    const res = await create({ text: { vi: 'Một lần' } }, ctx);
    expect(res.status).toBe(201);
    const record = (await res.json()) as BlessingAdminItem;
    const rows = await db().select().from(blessings);
    expect(rows.map((r) => [r.id, r.text])).toEqual([[record.id, { vi: 'Một lần' }]]);
    expect(await auditRows(record.id)).toHaveLength(1);
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);
  });

  it('lỗi D1 không phải đụng khoá chính và chưa ghi → không thử lại, 500 INTERNAL_ERROR', async () => {
    const real = env.DB;
    let batches = 0;
    const broken = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async () => {
        batches++;
        throw new Error('D1_ERROR: Network connection lost.');
      },
    } as unknown as D1Database);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await expectNoWrite((ctx) =>
      create({ text: { vi: 'Không ghi' } }, { ...ctx, db: broken }),
    );
    expect(res.status).toBe(500);
    expect((await errorOf(res)).code).toBe('INTERNAL_ERROR');
    expect(batches).toBe(1);
    expect(await db().select().from(blessings)).toHaveLength(0);
  });

  it('batch lỗi rồi đọc lại cũng lỗi → 500, log giữ lỗi gốc của batch (không bị lỗi đọc lại che)', async () => {
    const real = env.DB;
    let batched = false;
    const broken = createDb({
      prepare: (query: string) => {
        if (batched) throw new Error('D1_ERROR: lookup broken');
        return real.prepare(query);
      },
      batch: async () => {
        batched = true;
        throw new Error('D1_ERROR: Network connection lost.');
      },
    } as unknown as D1Database);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warns = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const res = await expectNoWrite((ctx) =>
      create({ text: { vi: 'Không ghi' } }, { ...ctx, db: broken }),
    );
    expect(res.status).toBe(500);
    const failed = errors.mock.calls
      .map(([line]) => JSON.parse(String(line)) as Record<string, unknown>)
      .find((l) => l.msg === 'admin_api_failed');
    expect(failed?.error).toBe('D1_ERROR: Network connection lost.');
    const lookup = warns.mock.calls
      .map(([line]) => JSON.parse(String(line)) as Record<string, unknown>)
      .find((l) => l.msg === 'blessing_create_recheck_failed');
    expect(lookup?.error).toBe('D1_ERROR: lookup broken');
  });

  it('thêm thông điệp mới → getTodayBlessing chọn trong danh sách mới ngay (không cache phía server)', async () => {
    await addBlessings([{ text: 'Đang tắt', isActive: false }]);
    const opts = { now: NOW, seed: 'seed-1', mode: 'per_visitor' as const, locale: 'vi' as const };
    expect((await getTodayBlessing(db(), opts)).blessing).toBeNull();

    const added = (await (await create({ text: { vi: 'Mới' } })).json()) as BlessingAdminItem;
    expect((await getTodayBlessing(db(), opts)).blessing).toEqual({ id: added.id, text: 'Mới' });

    // Thêm cái thứ hai: với các seed khác nhau, cả hai id đều được chọn.
    const second = (await (await create({ text: { vi: 'Mới nữa' } })).json()) as BlessingAdminItem;
    const picked = new Set<number | undefined>();
    for (let i = 0; i < 40; i++) {
      picked.add((await getTodayBlessing(db(), { ...opts, seed: `seed-${i}` })).blessing?.id);
    }
    expect([...picked].sort()).toEqual([added.id, second.id].sort());
  });
});

describe('PUT /api/admin/blessings/{id}', () => {
  it('sửa chữ của thông điệp đang bật duy nhất (vẫn bật) → 200; audit có bản trước và sau; xoá cache', async () => {
    const [id = 0] = await addBlessings([{ text: 'Cũ' }]);
    const before = await findRow(id);
    const { ctx, purge, settle } = harness();
    const res = await update(
      id,
      { text: { vi: 'Mới', en: 'New' }, is_active: true, expected_updated_at: before?.updatedAt },
      ctx,
    );
    expect(res.status).toBe(200);
    const record = (await res.json()) as BlessingAdminItem;
    expect(record).toEqual({
      id,
      text: { vi: 'Mới', en: 'New' },
      is_active: true,
      created_at: before?.createdAt,
      updated_at: NOW_ISO,
    });
    const audit = await auditRows(id);
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ action: 'update', actorEmail: USER.email });
    expect(JSON.parse(String(audit[0]?.beforeJson))).toMatchObject({
      text: { vi: 'Cũ' },
      is_active: true,
    });
    expect(JSON.parse(String(audit[0]?.afterJson))).toEqual(record);
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);
  });

  it('tắt thông điệp đang bật cuối cùng → 409 LAST_ACTIVE_BLESSING; không ghi; vẫn bật', async () => {
    const [id = 0] = await addBlessings([{ text: 'Duy nhất' }, { text: 'Tắt', isActive: false }]);
    const before = await findRow(id);
    const res = await expectNoWrite((ctx) =>
      update(
        id,
        { text: { vi: 'Duy nhất' }, is_active: false, expected_updated_at: before?.updatedAt },
        ctx,
      ),
    );
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('LAST_ACTIVE_BLESSING');
    expect(await findRow(id)).toEqual(before);
  });

  it('có hai thông điệp đang bật thì tắt một → 200; còn đúng một đang bật', async () => {
    const [a = 0] = await addBlessings([{ text: 'A' }, { text: 'B' }]);
    const before = await findRow(a);
    const res = await update(a, {
      text: { vi: 'A' },
      is_active: false,
      expected_updated_at: before?.updatedAt,
    });
    expect(res.status).toBe(200);
    expect(((await res.json()) as BlessingAdminItem).is_active).toBe(false);
    expect((await findRow(a))?.isActive).toBe(false);
    expect(await activeCount()).toBe(1);
  });

  it('bật thông điệp đang tắt → 200; sửa thông điệp đang tắt khi không còn cái nào bật → 200', async () => {
    const [off = 0, other = 0] = await addBlessings([
      { text: 'Tắt 1', isActive: false },
      { text: 'Tắt 2', isActive: false },
    ]);
    const edit = await update(other, {
      text: { vi: 'Tắt 2 đã sửa' },
      is_active: false,
      expected_updated_at: (await findRow(other))?.updatedAt,
    });
    expect(edit.status).toBe(200);

    const on = await update(off, {
      text: { vi: 'Tắt 1' },
      is_active: true,
      expected_updated_at: (await findRow(off))?.updatedAt,
    });
    expect(on.status).toBe(200);
    expect((await findRow(off))?.isActive).toBe(true);
  });

  it('sai expected_updated_at → 409 STALE_WRITE; thiếu → 400 required; thiếu is_active → 400; không ghi', async () => {
    const [id = 0] = await addBlessings([{ text: 'A' }, { text: 'B' }]);
    const body = { text: { vi: 'Không lưu' }, is_active: true };
    const stale = await expectNoWrite((ctx) =>
      update(id, { ...body, expected_updated_at: '2000-01-01T00:00:00.000Z' }, ctx),
    );
    expect(stale.status).toBe(409);
    expect((await errorOf(stale)).code).toBe('STALE_WRITE');

    const missing = await expectNoWrite((ctx) => update(id, body, ctx));
    expect(missing.status).toBe(400);
    expect(pairs(await errorOf(missing))).toEqual([
      { path: 'expected_updated_at', code: 'required' },
    ]);

    const noActive = await expectNoWrite((ctx) =>
      update(id, { text: body.text, expected_updated_at: NOW_ISO }, ctx),
    );
    expect(noActive.status).toBe(400);
    expect(pairs(await errorOf(noActive))).toEqual([{ path: 'is_active', code: 'required' }]);

    const long = await expectNoWrite((ctx) =>
      update(id, { ...body, text: { vi: 'x'.repeat(1001) }, expected_updated_at: NOW_ISO }, ctx),
    );
    expect(long.status).toBe(400);
    expect(pairs(await errorOf(long))).toEqual([{ path: 'text.vi', code: 'too_long' }]);
    expect((await findRow(id))?.text).toEqual({ vi: 'A' });
  });

  it('bản ghi đổi sau khi đọc mà trước khi ghi → 409 STALE_WRITE (không phải LAST_ACTIVE), không ghi', async () => {
    const [id = 0] = await addBlessings([{ text: 'Một mình' }]);
    const before = await findRow(id);
    const racing = racingDb(() =>
      db()
        .update(blessings)
        .set({ updatedAt: '2026-12-07T00:30:00.000Z' })
        .where(eq(blessings.id, id)),
    );
    const { ctx, purge } = harness(racing);
    const res = await update(
      id,
      { text: { vi: 'Đua' }, is_active: false, expected_updated_at: before?.updatedAt },
      ctx,
    );
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('STALE_WRITE');
    expect((await findRow(id))?.isActive).toBe(true);
    expect(await auditRows(id)).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('id không có hoặc không phải số nguyên dương → 404 NOT_FOUND', async () => {
    const body = { text: { vi: 'X' }, is_active: true, expected_updated_at: NOW_ISO };
    for (const id of ['999999', 'abc', '0', '-1', '1.5', '1e3']) {
      const res = await update(id, body);
      expect(res.status, id).toBe(404);
      expect((await errorOf(res)).code).toBe('NOT_FOUND');
    }
  });
});

describe('VAL-17 khi hai request chạy cùng lúc', () => {
  it('request kia tắt A giữa lúc đọc và lúc ghi của request tắt B → B 409, không audit cho B, còn đúng một đang bật', async () => {
    const [a = 0, b = 0] = await addBlessings([{ text: 'A' }, { text: 'B' }]);
    const rowA = await findRow(a);
    const rowB = await findRow(b);
    // Lúc request B đọc, còn hai thông điệp đang bật: kiểm tra đọc trước rồi mới ghi sẽ cho qua.
    const racing = racingDb(async () => {
      const winner = await update(a, {
        text: { vi: 'A' },
        is_active: false,
        expected_updated_at: rowA?.updatedAt,
      });
      expect(winner.status).toBe(200);
    });
    const { ctx, purge, settle } = harness(racing);
    const loser = await update(
      b,
      { text: { vi: 'B' }, is_active: false, expected_updated_at: rowB?.updatedAt },
      ctx,
    );
    expect(loser.status).toBe(409);
    expect((await errorOf(loser)).code).toBe('LAST_ACTIVE_BLESSING');
    await settle();
    expect(purge).not.toHaveBeenCalled();
    expect(await auditRows(b)).toHaveLength(0);
    expect(await auditRows(a)).toHaveLength(1);
    expect(await activeCount()).toBe(1);
    expect((await findRow(b))?.isActive).toBe(true);
  });

  it('hai request tắt hai thông điệp cuối song song → đúng một 200, một 409; còn đúng một đang bật', async () => {
    const [a = 0, b = 0] = await addBlessings([{ text: 'A' }, { text: 'B' }]);
    const rows = [await findRow(a), await findRow(b)];
    const before = await auditCount();
    const results = await Promise.all(
      [a, b].map((id, i) =>
        update(id, {
          text: { vi: i === 0 ? 'A' : 'B' },
          is_active: false,
          expected_updated_at: rows[i]?.updatedAt,
        }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const loser = results.find((r) => r.status === 409);
    expect((await errorOf(loser as Response)).code).toBe('LAST_ACTIVE_BLESSING');
    expect(await auditCount()).toBe(before + 1);
    expect(await activeCount()).toBe(1);
  });

  it('xoá B trong khi request kia xoá A giữa lúc đọc và lúc ghi → B 409, B còn nguyên', async () => {
    const [a = 0, b = 0] = await addBlessings([{ text: 'A' }, { text: 'B' }]);
    const racing = racingDb(async () => expect((await remove(a)).status).toBe(204));
    const { ctx, purge } = harness(racing);
    const res = await remove(b, ctx);
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('LAST_ACTIVE_BLESSING');
    expect(purge).not.toHaveBeenCalled();
    expect(await findRow(b)).toBeDefined();
    expect(await auditRows(b)).toHaveLength(0);
    expect(await activeCount()).toBe(1);
  });
});

describe('DELETE /api/admin/blessings/{id}', () => {
  it('xoá thông điệp đang bật cuối cùng → 409 LAST_ACTIVE_BLESSING; không ghi', async () => {
    const [id = 0] = await addBlessings([{ text: 'Duy nhất' }, { text: 'Tắt', isActive: false }]);
    const res = await expectNoWrite((ctx) => remove(id, ctx));
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('LAST_ACTIVE_BLESSING');
    expect(await findRow(id)).toBeDefined();
  });

  it('xoá thông điệp đang tắt khi chỉ còn một cái bật → 204; một dòng audit có bản trước; xoá cache', async () => {
    const [, off = 0] = await addBlessings([{ text: 'Bật' }, { text: 'Tắt', isActive: false }]);
    const before = await findRow(off);
    const { ctx, purge, settle } = harness();
    const res = await remove(off, ctx);
    expect(res.status).toBe(204);
    expect(await findRow(off)).toBeUndefined();
    const audit = await auditRows(off);
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ action: 'delete', actorEmail: USER.email, afterJson: null });
    expect(JSON.parse(String(audit[0]?.beforeJson))).toEqual({
      id: off,
      text: { vi: 'Tắt' },
      is_active: false,
      created_at: before?.createdAt,
      updated_at: before?.updatedAt,
    });
    await settle();
    expect(purge).toHaveBeenCalledOnce();
  });

  it('thông điệp bị sửa sau khi đọc mà trước khi xoá → 409 STALE_WRITE, không xoá (ảnh chụp không cũ)', async () => {
    const [a = 0] = await addBlessings([{ text: 'A' }, { text: 'B' }]);
    const racing = racingDb(() =>
      db()
        .update(blessings)
        .set({ text: { vi: 'A đã sửa' }, updatedAt: '2026-12-02T09:00:00.000Z' })
        .where(eq(blessings.id, a)),
    );
    const { ctx, purge } = harness(racing);
    const res = await remove(a, ctx);
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('STALE_WRITE');
    expect(await findRow(a)).toBeDefined();
    expect(await auditRows(a)).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('có hai thông điệp đang bật thì xoá một → 204', async () => {
    const [a = 0] = await addBlessings([{ text: 'A' }, { text: 'B' }]);
    expect((await remove(a)).status).toBe(204);
    expect(await activeCount()).toBe(1);
  });

  it('id không có → 404 NOT_FOUND, không ghi', async () => {
    const res = await expectNoWrite((ctx) => remove(999999, ctx));
    expect(res.status).toBe(404);
    expect((await errorOf(res)).code).toBe('NOT_FOUND');
    expect((await remove('abc')).status).toBe(404);
  });
});

describe('listBlessingsForAdmin', () => {
  it('3 thông điệp, 2 đang bật, lọc inactive → total 1, all_count 3, active_count 2', async () => {
    const [, off = 0] = await addBlessings([
      { text: 'A' },
      { text: 'B', isActive: false },
      { text: 'C' },
    ]);
    const row = await findRow(off);
    const page = await listBlessingsForAdmin(db(), { filter: 'inactive', page: 1, pageSize: 30 });
    expect(page).toEqual({
      items: [
        {
          id: off,
          text: { vi: 'B' },
          is_active: false,
          created_at: row?.createdAt,
          updated_at: row?.updatedAt,
        },
      ],
      page: 1,
      page_size: 30,
      total: 1,
      all_count: 3,
      active_count: 2,
    });
    const active = await listBlessingsForAdmin(db(), { filter: 'active', page: 1, pageSize: 30 });
    expect([active.total, active.all_count, active.active_count]).toEqual([2, 3, 2]);
    expect(active.items.every((item) => item.is_active)).toBe(true);
  });

  it('mới nhất trước, phân trang theo page/pageSize; một batch đọc, không truy vấn riêng', async () => {
    const ids = await addBlessings([{ text: '1' }, { text: '2' }, { text: '3' }, { text: '4' }]);
    const { db: counted, counts } = countingDb();
    const second = await listBlessingsForAdmin(counted, { filter: 'all', page: 2, pageSize: 3 });
    expect(counts).toEqual({ batch: 1, direct: 0 });
    expect(second.items.map((item) => item.id)).toEqual([ids[0]]);
    expect([second.page, second.page_size, second.total, second.all_count]).toEqual([2, 3, 4, 4]);
    const first = await listBlessingsForAdmin(db(), { filter: 'all', page: 1, pageSize: 3 });
    expect(first.items.map((item) => item.id)).toEqual([ids[3], ids[2], ids[1]]);
  });

  it('danh sách trống → items rỗng, mọi số đếm bằng 0', async () => {
    expect(await listBlessingsForAdmin(db(), { filter: 'all', page: 1, pageSize: 30 })).toEqual({
      items: [],
      page: 1,
      page_size: 30,
      total: 0,
      all_count: 0,
      active_count: 0,
    });
  });
});
