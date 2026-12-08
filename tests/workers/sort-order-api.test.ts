// Sắp lại thứ tự (api-specification.md mục 6.7, F45): một request đổi thứ tự cả collection trong một
// batch; `sort_order` = vị trí trong `ids` (từ 0); mỗi id một dòng audit `update`; không đổi
// `updated_at`, nên form đang mở không bị 409 giả; không cần `expected_updated_at`.
import { env } from 'cloudflare:workers';
import { asc, count, eq, inArray, notInArray } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminApiContext } from '../../src/server/api/admin-route';
import { handleCatalogUpdate } from '../../src/server/api/catalog';
import { handleSortOrderUpdate } from '../../src/server/api/sort-order';
import { handleTopicUpdate } from '../../src/server/api/topics';
import { createDb, type Database } from '../../src/server/db/client';
import {
  auditLog,
  categories,
  lineages,
  media,
  offerings,
  packages,
  readers,
  tools,
  topics,
} from '../../src/server/db/schema';
import { loadAboutPage } from '../../src/server/pages/about';
import { loadPackagesIndex } from '../../src/server/pages/packages';
import type { ApiErrorBody } from '../../src/shared/api-types';
import { addActivePackage, addMedia, countingDb, db, testCfg } from './fixtures';

const NOW = new Date('2026-12-07T03:00:00.000Z');
const SITE = 'https://admin.example.test';
const REQUEST_ID = 'req-sort-order';

const USER = {
  id: 1,
  email: 'meo@example.vn',
  displayName: 'Mèo',
  role: 'reader' as const,
  readerId: 'meo',
};

// Dữ liệu khởi tạo (migrations/0001_initial_content.sql), theo sort_order 1, 2, 3…
const SEED = {
  readers: ['meo', 'lan-uyen', 'jane'],
  packages: [
    'tarot-basic',
    'ban-do-sao-co-ban',
    'tarot-chuyen-sau',
    'goi-ten-vong-lap-tam-thuc',
    'giai-ma-su-menh-linh-hon',
  ],
  categories: ['cau-hoi-hien-tai-tuong-lai', 'vong-lap-tam-thuc', 'su-menh-linh-hon'],
  lineages: ['greek', 'egyptian', 'chinese'],
  tools: ['tarot-kinh-dich', 'buddha', 'tarot', 'chiem-tinh', 'tarot-rider', 'isis-oracle'],
  topics: ['self-development', 'work', 'business', 'family', 'relationships', 'finance'],
};

const TABLES = { readers, packages, categories, lineages, tools, topics } as const;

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

/** D1 bọc binding thật, ghi số câu lệnh của từng lượt `batch`. */
function batchSizesDb(): { db: Database; sizes: number[] } {
  const real = env.DB;
  const sizes: number[] = [];
  const d1 = {
    prepare: (query: string) => real.prepare(query),
    batch: (stmts: D1PreparedStatement[]) => {
      sizes.push(stmts.length);
      return real.batch(stmts);
    },
  };
  return { db: createDb(d1 as unknown as D1Database), sizes };
}

/**
 * D1 bọc binding thật: trước lượt `batch` đầu tiên chạy `between` (vd. một lần sắp lại của người
 * khác), tức là sau khi service đã đọc bản ghi và trước khi nó ghi.
 */
function interleavedDb(between: () => Promise<unknown>): Database {
  const real = env.DB;
  let pending = true;
  const d1 = {
    prepare: (query: string) => real.prepare(query),
    batch: async (stmts: D1PreparedStatement[]) => {
      if (pending) {
        pending = false;
        await between();
      }
      return real.batch(stmts);
    },
  };
  return createDb(d1 as unknown as D1Database);
}

const reorder = (collection: string, body: unknown, ctx = harness().ctx) =>
  handleSortOrderUpdate(
    collection,
    new Request(`${SITE}/api/admin/sort-order/${collection}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    ctx,
    REQUEST_ID,
  );

async function errorOf(res: Response): Promise<ApiErrorBody['error']> {
  return ((await res.json()) as ApiErrorBody).error;
}

async function auditCount(): Promise<number> {
  const [row] = await db().select({ n: count() }).from(auditLog);
  return row?.n ?? 0;
}

type Collection = keyof typeof TABLES;

/** id theo thứ tự hiển thị kèm `sort_order` và `updated_at`. */
async function ordered(collection: Collection) {
  const table = TABLES[collection] as typeof topics;
  return db()
    .select({ id: table.id, sortOrder: table.sortOrder, updatedAt: table.updatedAt })
    .from(table)
    .orderBy(asc(table.sortOrder), asc(table.id));
}

const idsOf = async (collection: Collection) => (await ordered(collection)).map((r) => r.id);

/** Bật ba Reader seed: đủ trường `readers_active_complete`. */
async function activateSeedReaders(): Promise<void> {
  for (const id of SEED.readers) {
    await db()
      .update(readers)
      .set({
        shortBio: { vi: `Mô tả ngắn của ${id}` },
        fullBio: { vi: `Mô tả dài của ${id}` },
        specialties: { vi: ['Công việc'] },
        thumbnailId: await addMedia('image'),
        introAudioId: await addMedia('audio'),
        isActive: true,
      })
      .where(eq(readers.id, id));
  }
}

beforeEach(async () => {
  // Storage D1 giữ nguyên giữa các test trong file: trả dữ liệu seed về như ban đầu.
  await db().delete(auditLog);
  await db().delete(offerings).where(notInArray(offerings.packageId, SEED.packages));
  await db().delete(packages).where(notInArray(packages.id, SEED.packages));
  await db().delete(topics).where(notInArray(topics.id, SEED.topics));
  await db()
    .update(readers)
    .set({ isActive: false, thumbnailId: null, introAudioId: null })
    .where(inArray(readers.id, SEED.readers));
  await db().delete(media);
  for (const collection of Object.keys(SEED) as Collection[]) {
    const table = TABLES[collection] as typeof topics;
    for (const [i, id] of SEED[collection].entries()) {
      await db()
        .update(table)
        .set({ sortOrder: i + 1 })
        .where(eq(table.id, id));
    }
  }
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PUT /api/admin/sort-order/readers', () => {
  it("['lan-uyen','meo','jane'] → 200; loader trả thứ tự mới; audit update cho id đổi chỗ; updated_at không đổi; một batch", async () => {
    await activateSeedReaders();
    const before = await ordered('readers');
    const { db: counting, counts } = countingDb();
    const { ctx, purge, settle } = harness(counting);

    const res = await reorder('readers', { ids: ['lan-uyen', 'meo', 'jane'] }, ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ ids: ['lan-uyen', 'meo', 'jane'] });
    expect(counts.batch).toBe(1);

    const page = await loadAboutPage(db(), testCfg, 'vi');
    expect(page.readers.map((r) => r.id)).toEqual(['lan-uyen', 'meo', 'jane']);

    const after = await ordered('readers');
    expect(after.map((r) => [r.id, r.sortOrder])).toEqual([
      ['lan-uyen', 0],
      ['meo', 1],
      ['jane', 2],
    ]);
    const updatedAt = (rows: typeof before) => new Map(rows.map((r) => [r.id, r.updatedAt]));
    expect(updatedAt(after)).toEqual(updatedAt(before));

    const audit = await db().select().from(auditLog).orderBy(asc(auditLog.id));
    // `meo` giữ sort_order 1 nên không có dòng audit (database-design.md mục 5.17).
    expect(audit).toHaveLength(2);
    expect(
      audit.map((r) => ({
        action: r.action,
        entityType: r.entityType,
        entityId: r.entityId,
        actorEmail: r.actorEmail,
        occurredAt: r.occurredAt,
        before: JSON.parse(String(r.beforeJson)),
        after: JSON.parse(String(r.afterJson)),
      })),
    ).toEqual([
      {
        action: 'update',
        entityType: 'reader',
        entityId: 'lan-uyen',
        actorEmail: USER.email,
        occurredAt: NOW.toISOString(),
        before: { sort_order: 2 },
        after: { sort_order: 0 },
      },
      {
        action: 'update',
        entityType: 'reader',
        entityId: 'jane',
        actorEmail: USER.email,
        occurredAt: NOW.toISOString(),
        before: { sort_order: 3 },
        after: { sort_order: 2 },
      },
    ]);
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);
  });

  it('không id nào đổi sort_order → 200; không ghi audit, không xoá cache', async () => {
    expect((await reorder('readers', { ids: SEED.readers })).status).toBe(200);
    await db().delete(auditLog);
    const { ctx, purge, settle } = harness();

    const res = await reorder('readers', { ids: SEED.readers }, ctx);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ids: SEED.readers });
    expect(await auditCount()).toBe(0);
    await settle();
    expect(purge).not.toHaveBeenCalled();
    expect((await ordered('readers')).map((r) => r.sortOrder)).toEqual([0, 1, 2]);
  });

  it('thiếu một id → 400 tại ids; không ghi, không xoá cache, thứ tự giữ nguyên', async () => {
    const { ctx, purge } = harness();
    const res = await reorder('readers', { ids: ['lan-uyen', 'meo'] }, ctx);
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.fields).toEqual([expect.objectContaining({ path: 'ids', code: 'min_items' })]);
    expect(await auditCount()).toBe(0);
    expect(purge).not.toHaveBeenCalled();
    expect(await idsOf('readers')).toEqual(SEED.readers);
  });

  it('thừa id lạ → 400 not_found tại đúng phần tử; không ghi', async () => {
    const { ctx, purge } = harness();
    const res = await reorder('readers', { ids: ['lan-uyen', 'meo', 'jane', 'minh-thu'] }, ctx);
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.fields).toEqual([expect.objectContaining({ path: 'ids.3', code: 'not_found' })]);
    expect(await auditCount()).toBe(0);
    expect(purge).not.toHaveBeenCalled();
    expect(await idsOf('readers')).toEqual(SEED.readers);
  });

  it('id lạ thay cho một id có thật → 400 nêu cả id lạ lẫn chỗ thiếu', async () => {
    const res = await reorder('readers', { ids: ['lan-uyen', 'meo', 'minh-thu'] });
    expect(res.status).toBe(400);
    expect((await errorOf(res)).fields).toEqual([
      expect.objectContaining({ path: 'ids.2', code: 'not_found' }),
      expect.objectContaining({ path: 'ids', code: 'min_items' }),
    ]);
    expect(await auditCount()).toBe(0);
  });

  it('id lặp → 400 duplicate; thiếu ids → 400 required; không ghi', async () => {
    const duplicated = await reorder('readers', { ids: ['meo', 'meo', 'lan-uyen', 'jane'] });
    expect(duplicated.status).toBe(400);
    expect((await errorOf(duplicated)).fields).toEqual([
      expect.objectContaining({ path: 'ids.1', code: 'duplicate' }),
    ]);

    const missing = await reorder('readers', {});
    expect(missing.status).toBe(400);
    expect((await errorOf(missing)).fields).toEqual([
      expect.objectContaining({ path: 'ids', code: 'required' }),
    ]);
    expect(await auditCount()).toBe(0);
  });

  it('không cần expected_updated_at; form đang mở vẫn lưu được sau khi sắp lại (không 409 giả)', async () => {
    const [opened] = await db().select().from(topics).where(eq(topics.id, 'work'));
    const sorted = await reorder('topics', { ids: [...SEED.topics].reverse() });
    expect(sorted.status).toBe(200);

    const saved = await handleTopicUpdate(
      'work',
      new Request(`${SITE}/api/admin/topics/work`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: { vi: 'Công việc' }, expected_updated_at: opened?.updatedAt }),
      }),
      harness().ctx,
      REQUEST_ID,
    );
    expect(saved.status).toBe(200);
  });
});

describe('sửa một mục trong lúc người khác sắp lại', () => {
  const EDITS = {
    topics: { id: 'work', body: { name: { vi: 'Công việc mới' } } },
    lineages: { id: 'greek', body: { name: { vi: 'Hy Lạp' }, figure: { vi: 'Athena' } } },
    tools: { id: 'buddha', body: { name: { vi: 'Buddha' }, type: 'tarot_deck', photo_ids: [] } },
    categories: { id: 'vong-lap-tam-thuc', body: { name: { vi: 'Vòng lặp' } } },
  } as const;

  it.each(Object.keys(EDITS) as (keyof typeof EDITS)[])(
    '%s: PUT với expected_updated_at lúc mở → 200, sort_order giữ thứ tự vừa sắp',
    async (collection) => {
      const { id, body } = EDITS[collection];
      const table = TABLES[collection] as typeof topics;
      const [opened] = await db().select().from(table).where(eq(table.id, id));
      const wanted = [...SEED[collection]].reverse();
      const database = interleavedDb(async () => {
        expect((await reorder(collection, { ids: wanted })).status).toBe(200);
      });
      const request = new Request(`${SITE}/api/admin/${collection}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, expected_updated_at: opened?.updatedAt }),
      });
      const ctx = harness(database).ctx;
      const res =
        collection === 'topics'
          ? await handleTopicUpdate(id, request, ctx, REQUEST_ID)
          : await handleCatalogUpdate(collection, id, request, ctx, REQUEST_ID);
      expect(res.status).toBe(200);
      const after = await ordered(collection);
      expect(after.map((r) => r.id)).toEqual(wanted);
      expect(after.find((r) => r.id === id)?.sortOrder).toBe(wanted.indexOf(id));
    },
  );
});

describe('PUT /api/admin/sort-order/{collection}', () => {
  it.each(['media', 'blessings', 'readers_tools', 'site_settings'])(
    'collection %s → 404 NOT_FOUND; không ghi',
    async (collection) => {
      const { ctx, purge } = harness();
      const res = await reorder(collection, { ids: ['meo'] }, ctx);
      expect(res.status).toBe(404);
      expect((await errorOf(res)).code).toBe('NOT_FOUND');
      expect(await auditCount()).toBe(0);
      expect(purge).not.toHaveBeenCalled();
    },
  );

  it('40 chủ đề trong một request → 200; một batch dưới 50 câu lệnh; audit cho 39 id đổi chỗ', async () => {
    const extra = Array.from({ length: 34 }, (_, i) => `chu-de-${String(i).padStart(2, '0')}`);
    for (const [i, id] of extra.entries()) {
      await db()
        .insert(topics)
        .values({ id, name: { vi: `Chủ đề ${id}` }, sortOrder: 7 + i });
    }
    const wanted = [...SEED.topics, ...extra].reverse();
    expect(wanted).toHaveLength(40);
    const { db: sizing, sizes } = batchSizesDb();

    const res = await reorder('topics', { ids: wanted }, harness(sizing).ctx);
    expect(res.status).toBe(200);
    expect(sizes).toHaveLength(1);
    expect(sizes[0]).toBeLessThan(50);

    const rows = await ordered('topics');
    expect(rows.map((r) => r.id)).toEqual(wanted);
    expect(rows.map((r) => r.sortOrder)).toEqual(wanted.map((_, i) => i));
    const audit = await db().select().from(auditLog).orderBy(asc(auditLog.id));
    // Chủ đề ở vị trí 20 có sort_order cũ 20 (= 40 - 20), không đổi nên không có dòng audit.
    expect(audit.map((r) => r.entityId)).toEqual(wanted.filter((_, i) => i !== 20));
    expect(new Set(audit.map((r) => `${r.action}:${r.entityType}`))).toEqual(
      new Set(['update:topic']),
    );

    const index = await loadPackagesIndex(db(), testCfg, 'vi');
    expect(index.topics.slice(0, 2)).toEqual([`Chủ đề ${extra[33]}`, `Chủ đề ${extra[32]}`]);
    expect(index.topics.at(-1)).toBe('Phát triển bản thân');
  });

  it('gói và nhóm dịch vụ: thứ tự mới hiện ở loader trang Dịch vụ', async () => {
    await activateSeedReaders();
    await addActivePackage({ id: 'goi-a', readerIds: ['meo'] });
    await addActivePackage({ id: 'goi-b', readerIds: ['meo'] });
    await addActivePackage({ id: 'goi-c', categoryId: 'vong-lap-tam-thuc', readerIds: ['meo'] });

    const packagesRes = await reorder('packages', {
      ids: ['goi-c', 'goi-b', ...SEED.packages, 'goi-a'],
    });
    expect(packagesRes.status).toBe(200);
    const categoriesRes = await reorder('categories', { ids: [...SEED.categories].reverse() });
    expect(categoriesRes.status).toBe(200);

    const index = await loadPackagesIndex(db(), testCfg, 'vi');
    expect(index.categories.map((c) => [c.id, c.packages.map((p) => p.id)])).toEqual([
      ['vong-lap-tam-thuc', ['goi-c']],
      ['cau-hoi-hien-tai-tuong-lai', ['goi-b', 'goi-a']],
    ]);
    const audit = await db().select().from(auditLog);
    // `goi-c` đã có sort_order 0 nên không có dòng audit.
    expect(audit.filter((r) => r.entityType === 'package')).toHaveLength(7);
    expect(audit.filter((r) => r.entityType === 'category')).toHaveLength(3);
  });

  it.each([
    ['lineages', 'lineage'],
    ['tools', 'tool'],
  ] as const)(
    '%s đảo ngược → 200; sort_order từ 0; audit entity_type %s',
    async (collection, type) => {
      const wanted = [...SEED[collection]].reverse();
      const before = await ordered(collection);
      const res = await reorder(collection, { ids: wanted });
      expect(res.status).toBe(200);

      const after = await ordered(collection);
      expect(after.map((r) => [r.id, r.sortOrder])).toEqual(wanted.map((id, i) => [id, i]));
      const updatedAt = (rows: typeof before) => new Map(rows.map((r) => [r.id, r.updatedAt]));
      expect(updatedAt(after)).toEqual(updatedAt(before));
      // Chỉ id đổi sort_order có dòng audit (công cụ ở giữa danh sách giữ nguyên chỗ).
      const moved = wanted.filter((id, i) => before.find((r) => r.id === id)?.sortOrder !== i);
      const audit = await db().select().from(auditLog).orderBy(asc(auditLog.id));
      expect(audit.map((r) => r.entityId)).toEqual(moved);
      expect(audit.every((r) => r.entityType === type && r.action === 'update')).toBe(true);
    },
  );

  it('gửi lại cùng thứ tự → vẫn 200, thứ tự gửi sau cùng được giữ', async () => {
    expect((await reorder('lineages', { ids: ['chinese', 'greek', 'egyptian'] })).status).toBe(200);
    expect((await reorder('lineages', { ids: ['egyptian', 'chinese', 'greek'] })).status).toBe(200);
    expect(await idsOf('lineages')).toEqual(['egyptian', 'chinese', 'greek']);
  });
});
