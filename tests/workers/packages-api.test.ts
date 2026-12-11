// API gói (api-specification.md mục 6.4): giá, phạm vi, kết quả nhận được, mô tả và Reader nhận gói
// (offerings). Chỉ bật hiện khi đủ `packages_active_complete` (D-11), xoá chỉ khi đang tắt, slug
// `new` bị từ chối (D-20). Mọi ghi qua commitWrite (audit + xoá cache, AC chung M4).
import { env } from 'cloudflare:workers';
import { and, asc, count, eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminApiContext } from '../../src/server/api/admin-route';
import {
  handlePackageCreate,
  handlePackageDelete,
  handlePackageUpdate,
} from '../../src/server/api/packages';
import { createDb, type Database } from '../../src/server/db/client';
import { auditLog, categories, offerings, packages, readers } from '../../src/server/db/schema';
import { getPackageForEdit, listPackagesForAdmin } from '../../src/server/modules/packages/service';
import { loadPackagePage, loadPackagesIndex } from '../../src/server/pages/packages';
import { te } from '../../src/i18n/t';
import type { AdminUser, ApiErrorBody, PackageRecord } from '../../src/shared/api-types';
import {
  addActivePackage,
  addActiveReader,
  addAdminUser,
  countingDb,
  db,
  interleavedDb,
  testCfg,
} from './fixtures';

const NOW = new Date('2026-12-03T02:00:00.000Z');
const NOW_ISO = NOW.toISOString();
const SITE = 'https://admin.example.test';
const REQUEST_ID = 'req-packages';
const CATEGORY = 'cau-hoi-hien-tai-tuong-lai';

const OWNER: AdminUser = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ dự án',
  role: 'owner',
  readerId: null,
};

function harness(database: Database = db()) {
  const pending: Promise<unknown>[] = [];
  const purge = vi.fn<(tags: string[]) => Promise<void>>(async () => {});
  const ctx: AdminApiContext = {
    db: database,
    cfg: testCfg,
    user: OWNER,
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
  handlePackageCreate(jsonRequest('POST', 'packages', body), ctx, REQUEST_ID);

const update = (id: string, body: unknown, ctx = harness().ctx) =>
  handlePackageUpdate(id, jsonRequest('PUT', `packages/${id}`, body), ctx, REQUEST_ID);

const remove = (id: string, ctx = harness().ctx) => handlePackageDelete(id, ctx, REQUEST_ID);

async function errorOf(res: Response): Promise<ApiErrorBody['error']> {
  return ((await res.json()) as ApiErrorBody).error;
}

const pairs = (error: ApiErrorBody['error']) =>
  (error.fields ?? []).map(({ path, code }) => ({ path, code }));

async function auditRows(entityId: string) {
  return db()
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.entityType, 'package'), eq(auditLog.entityId, entityId)))
    .orderBy(asc(auditLog.id));
}

async function auditCount(): Promise<number> {
  const [row] = await db().select({ n: count() }).from(auditLog);
  return row?.n ?? 0;
}

const findPackage = (id: string) => db().select().from(packages).where(eq(packages.id, id)).get();

async function offeringsOf(packageId: string) {
  const rows = await db()
    .select({ readerId: offerings.readerId, isActive: offerings.isActive })
    .from(offerings)
    .where(eq(offerings.packageId, packageId))
    .orderBy(asc(offerings.readerId));
  return rows;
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

/** Body tạo gói tối thiểu (các trường bắt buộc), ghi đè bằng `patch`. */
const minimal = (id: string, patch: Record<string, unknown> = {}) => ({
  id,
  category_id: CATEGORY,
  name: { vi: `Gói ${id}` },
  method: 'tarot',
  ...patch,
});

/** Nội dung đủ để bật hiện (`packages_active_complete`). */
const complete = {
  summary: { vi: 'Tóm tắt gói' },
  description: { vi: 'Giới thiệu **chi tiết**' },
  deliverables: ['audio', 'spread_photo'],
};

/** Body PUT đầy đủ dựng từ bản ghi hiện tại (như form gửi lên), ghi đè bằng `patch`. */
function putBody(record: PackageRecord, patch: Record<string, unknown> = {}) {
  return {
    category_id: record.category_id,
    name: record.name,
    summary: record.summary,
    description: record.description,
    method: record.method,
    price_vnd: record.price_vnd,
    max_questions: record.max_questions,
    deliverables: record.deliverables,
    turnaround_days_min: record.turnaround_days_min,
    turnaround_days_max: record.turnaround_days_max,
    follow_up_scope: record.follow_up_scope,
    offerings: record.offerings.map(({ reader_id, is_active }) => ({ reader_id, is_active })),
    is_active: record.is_active,
    expected_updated_at: record.updated_at,
    ...patch,
  };
}

async function recordOf(id: string): Promise<PackageRecord> {
  const view = await getPackageForEdit(db(), id);
  if (!view) throw new Error(`Không có gói ${id}`);
  return view.record;
}

/** Thêm một gói đang tắt, chưa có nội dung, không ghi audit_log. */
async function addPackage(
  id: string,
  opts: { categoryId?: string; offerings?: { readerId: string; isActive: boolean }[] } = {},
): Promise<void> {
  await db()
    .insert(packages)
    .values({
      id,
      categoryId: opts.categoryId ?? CATEGORY,
      name: { vi: `Gói ${id}` },
      method: 'tarot',
      sortOrder: 50,
    });
  for (const o of opts.offerings ?? []) {
    await db()
      .insert(offerings)
      .values({ readerId: o.readerId, packageId: id, isActive: o.isActive });
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('POST /api/admin/packages', () => {
  it('tối thiểu → 201 gói đang tắt ở cuối danh sách, mặc định 3–5 ngày, giá null; một dòng audit; xoá cache', async () => {
    const { ctx, purge, settle } = harness();
    const res = await create(minimal('goi-moi'), ctx);
    expect(res.status).toBe(201);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const record = (await res.json()) as PackageRecord;
    expect(record).toEqual({
      id: 'goi-moi',
      category_id: CATEGORY,
      name: { vi: 'Gói goi-moi' },
      summary: null,
      description: null,
      method: 'tarot',
      price_vnd: null,
      max_questions: null,
      deliverables: [],
      // Q-A09: mặc định 3 và 5 ngày.
      turnaround_days_min: 3,
      turnaround_days_max: 5,
      follow_up_scope: null,
      offerings: [],
      is_active: false,
      // Dữ liệu khởi tạo có 5 gói, sort_order lớn nhất là 3.
      sort_order: 4,
      created_at: NOW_ISO,
      updated_at: NOW_ISO,
    });
    expect(await findPackage('goi-moi')).toMatchObject({
      isActive: false,
      turnaroundDaysMin: 3,
      turnaroundDaysMax: 5,
      priceVnd: null,
    });

    const audit = await auditRows('goi-moi');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ action: 'create', actorEmail: OWNER.email, beforeJson: null });
    expect(JSON.parse(String(audit[0]?.afterJson))).toMatchObject({
      id: 'goi-moi',
      price_vnd: null,
      offerings: [],
      is_active: false,
    });
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);
  });

  it('đủ nội dung, có Reader nhận gói → 201 bật hiện; offerings kèm display_name theo thứ tự Reader', async () => {
    const res = await create(
      minimal('goi-day-du', {
        ...complete,
        price_vnd: 199000,
        max_questions: 5,
        turnaround_days_min: 2,
        turnaround_days_max: 7,
        follow_up_scope: { vi: 'Hỏi thêm 1 câu trong 7 ngày' },
        offerings: [
          { reader_id: 'jane', is_active: true },
          { reader_id: 'meo', is_active: false },
        ],
        is_active: true,
      }),
    );
    expect(res.status).toBe(201);
    const record = (await res.json()) as PackageRecord;
    expect(record).toMatchObject({
      is_active: true,
      price_vnd: 199000,
      max_questions: 5,
      turnaround_days_min: 2,
      turnaround_days_max: 7,
      deliverables: ['audio', 'spread_photo'],
    });
    // Mèo (sort_order 1) đứng trước Jane (sort_order 3).
    expect(record.offerings).toEqual([
      { reader_id: 'meo', display_name: 'Mèo', is_active: false },
      { reader_id: 'jane', display_name: 'Jane', is_active: true },
    ]);
    expect(await offeringsOf('goi-day-du')).toEqual([
      { readerId: 'jane', isActive: true },
      { readerId: 'meo', isActive: false },
    ]);
    expect(await recordOf('goi-day-du')).toEqual(record);
  });

  it("id='new' → 400 invalid_format (D-20), không ghi", async () => {
    const res = await expectNoWrite((ctx) => create(minimal('new'), ctx));
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.fields).toEqual([
      { path: 'id', code: 'invalid_format', message: te('invalid_format') },
    ]);
  });

  it('40 Reader nhận gói (quá 100 tham số nếu chèn từng dòng) → 201, đủ 40 offering', async () => {
    const ids = Array.from({ length: 40 }, (_, i) => `nhieu-reader-${String(i).padStart(2, '0')}`);
    for (const [i, id] of ids.entries()) {
      await db()
        .insert(readers)
        .values({ id, displayName: id, lineageId: 'greek', sortOrder: 100 + i });
    }
    try {
      const res = await create(
        minimal('nhieu-reader', {
          offerings: ids.map((reader_id) => ({ reader_id, is_active: true })),
        }),
      );
      expect(res.status).toBe(201);
      expect(((await res.json()) as PackageRecord).offerings).toHaveLength(40);
      expect(await offeringsOf('nhieu-reader')).toEqual(
        ids.map((readerId) => ({ readerId, isActive: true })),
      );
    } finally {
      await db().delete(packages).where(eq(packages.id, 'nhieu-reader'));
      for (const id of ids) await db().delete(readers).where(eq(readers.id, id));
    }
  });

  it('id trùng → 409 ID_TAKEN, không ghi', async () => {
    const res = await expectNoWrite((ctx) => create(minimal('tarot-basic'), ctx));
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('ID_TAKEN');
  });

  it('người khác tạo cùng id ngay trước khi ghi → vẫn 409 ID_TAKEN, không có audit', async () => {
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .insert(packages)
          .values({
            id: 'dua-nhau',
            categoryId: CATEGORY,
            name: { vi: 'Của người kia' },
            method: 'other',
          });
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const res = await create(minimal('dua-nhau'), ctx);
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('ID_TAKEN');
    expect((await findPackage('dua-nhau'))?.name).toEqual({ vi: 'Của người kia' });
    expect(await auditRows('dua-nhau')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('price_vnd 0, -1, 99.5 → 400 (VAL-14); null → hợp lệ, website hiện Liên hệ (EX-11)', async () => {
    for (const price of [0, -1, 99.5]) {
      const res = await expectNoWrite((ctx) =>
        create(minimal('gia-sai', { price_vnd: price }), ctx),
      );
      expect(res.status).toBe(400);
      expect(pairs(await errorOf(res))).toEqual([
        { path: 'price_vnd', code: price === 99.5 ? 'invalid_format' : 'out_of_range' },
      ]);
    }
    expect(await findPackage('gia-sai')).toBeUndefined();

    const res = await create(minimal('lien-he', { price_vnd: null }));
    expect(res.status).toBe(201);
    expect(((await res.json()) as PackageRecord).price_vnd).toBeNull();
  });

  it('turnaround_days_min 5 > max 3 → 400 out_of_range (VAL-21); 0 → 400; bằng nhau → hợp lệ', async () => {
    const res = await expectNoWrite((ctx) =>
      create(minimal('ngay-sai', { turnaround_days_min: 5, turnaround_days_max: 3 }), ctx),
    );
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res))).toEqual([
      { path: 'turnaround_days_min', code: 'out_of_range' },
    ]);

    const zero = await expectNoWrite((ctx) =>
      create(minimal('ngay-0', { turnaround_days_min: 0 }), ctx),
    );
    expect(pairs(await errorOf(zero))).toEqual([
      { path: 'turnaround_days_min', code: 'out_of_range' },
    ]);

    const same = await create(
      minimal('cung-ngay', { turnaround_days_min: 4, turnaround_days_max: 4 }),
    );
    expect(same.status).toBe(201);
  });

  it('max_questions 0 → 400 (VAL-22); method i_ching → 400 (Q-C11)', async () => {
    const zero = await expectNoWrite((ctx) =>
      create(minimal('cau-hoi-0', { max_questions: 0 }), ctx),
    );
    expect(zero.status).toBe(400);
    expect(pairs(await errorOf(zero))).toEqual([{ path: 'max_questions', code: 'out_of_range' }]);

    const iChing = await expectNoWrite((ctx) =>
      create(minimal('kinh-dich', { method: 'i_ching' }), ctx),
    );
    expect(iChing.status).toBe(400);
    expect(pairs(await errorOf(iChing))).toEqual([{ path: 'method', code: 'invalid_format' }]);
  });

  it('thiếu `method` → 400 VALIDATION_FAILED, mã `required` ("Không được để trống."), không ghi', async () => {
    const body: Record<string, unknown> = { ...minimal('thieu-phuong-phap') };
    delete body.method;
    const res = await expectNoWrite((ctx) => create(body, ctx));
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.fields).toEqual([{ path: 'method', code: 'required', message: te('required') }]);
  });

  it("deliverables ['audio','audio'] → duplicate; ['video'] → 400 (Q-C05)", async () => {
    const dup = await expectNoWrite((ctx) =>
      create(minimal('ket-qua-trung', { deliverables: ['audio', 'audio'] }), ctx),
    );
    expect(dup.status).toBe(400);
    expect((await errorOf(dup)).fields).toEqual([
      { path: 'deliverables.1', code: 'duplicate', message: te('duplicate') },
    ]);

    const video = await expectNoWrite((ctx) =>
      create(minimal('ket-qua-video', { deliverables: ['video'] }), ctx),
    );
    expect(video.status).toBe(400);
    expect(pairs(await errorOf(video))).toEqual([
      { path: 'deliverables.0', code: 'invalid_format' },
    ]);
  });

  it('offerings trùng reader_id → duplicate (VAL-20); Reader hoặc nhóm không có → not_found', async () => {
    const dup = await expectNoWrite((ctx) =>
      create(
        minimal('reader-trung', {
          offerings: [
            { reader_id: 'meo', is_active: true },
            { reader_id: 'meo', is_active: false },
          ],
        }),
        ctx,
      ),
    );
    expect(dup.status).toBe(400);
    expect(pairs(await errorOf(dup))).toEqual([
      { path: 'offerings.1.reader_id', code: 'duplicate' },
    ]);

    const missing = await expectNoWrite((ctx) =>
      create(
        minimal('reader-khong-co', {
          category_id: 'khong-co',
          offerings: [
            { reader_id: 'meo', is_active: true },
            { reader_id: 'khong-co', is_active: true },
          ],
        }),
        ctx,
      ),
    );
    expect(missing.status).toBe(400);
    expect(pairs(await errorOf(missing))).toEqual([
      { path: 'category_id', code: 'not_found' },
      { path: 'offerings.1.reader_id', code: 'not_found' },
    ]);
    expect(await findPackage('reader-khong-co')).toBeUndefined();
  });

  it('bật hiện khi thiếu summary, description, deliverables → 400 đúng 3 cặp path/code (D-11)', async () => {
    const res = await expectNoWrite((ctx) =>
      create(minimal('thieu-het', { is_active: true }), ctx),
    );
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(pairs(error)).toEqual([
      { path: 'summary.vi', code: 'required' },
      { path: 'description.vi', code: 'required' },
      { path: 'deliverables', code: 'min_items' },
    ]);
    expect(error.fields?.every((f) => f.message.length > 0)).toBe(true);
  });

  it('follow_up_scope 601 ký tự → 400 too_long; 600 → hợp lệ (mục 3.8)', async () => {
    const long = await expectNoWrite((ctx) =>
      create(minimal('dong-hanh-dai', { follow_up_scope: { vi: 'a'.repeat(601) } }), ctx),
    );
    expect(long.status).toBe(400);
    expect((await errorOf(long)).fields).toEqual([
      { path: 'follow_up_scope.vi', code: 'too_long', message: te('too_long', { max: 600 }) },
    ]);

    const exact = await create(
      minimal('dong-hanh-600', { follow_up_scope: { vi: 'a'.repeat(600) } }),
    );
    expect(exact.status).toBe(201);
  });
});

describe('PUT /api/admin/packages/{id}', () => {
  it('bỏ chọn một Reader → offering is_active = false, Reader biến mất khỏi trang gói ngay; audit có bản trước và sau', async () => {
    await addActiveReader({ id: 'pk-a', sortOrder: 60 });
    await addActiveReader({ id: 'pk-b', sortOrder: 61 });
    await addActivePackage({ id: 'goi-bo-chon', readerIds: ['pk-a', 'pk-b'] });
    const pageBefore = await loadPackagePage(db(), testCfg, 'goi-bo-chon', 'vi');
    expect(pageBefore?.readers.map((r) => r.id)).toEqual(['pk-a', 'pk-b']);

    const before = await recordOf('goi-bo-chon');
    const { ctx, purge, settle } = harness();
    const res = await update(
      'goi-bo-chon',
      putBody(before, {
        price_vnd: 149000,
        offerings: [
          { reader_id: 'pk-a', is_active: true },
          { reader_id: 'pk-b', is_active: false },
        ],
      }),
      ctx,
    );
    expect(res.status).toBe(200);
    const record = (await res.json()) as PackageRecord;
    expect(record).toMatchObject({
      price_vnd: 149000,
      updated_at: NOW_ISO,
      created_at: before.created_at,
      sort_order: before.sort_order,
    });
    expect(record.offerings).toEqual([
      { reader_id: 'pk-a', display_name: 'Reader pk-a', is_active: true },
      { reader_id: 'pk-b', display_name: 'Reader pk-b', is_active: false },
    ]);
    expect(await offeringsOf('goi-bo-chon')).toEqual([
      { readerId: 'pk-a', isActive: true },
      { readerId: 'pk-b', isActive: false },
    ]);

    const page = await loadPackagePage(db(), testCfg, 'goi-bo-chon', 'vi');
    expect(page?.priceVnd).toBe(149000);
    expect(page?.readers.map((r) => r.id)).toEqual(['pk-a']);
    const index = await loadPackagesIndex(db(), testCfg, 'vi');
    const card = index.categories.flatMap((c) => c.packages).find((p) => p.id === 'goi-bo-chon');
    expect(card?.readers.map((r) => r.id)).toEqual(['pk-a']);

    const audit = await auditRows('goi-bo-chon');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ action: 'update', entityType: 'package' });
    expect(JSON.parse(String(audit[0]?.beforeJson))).toMatchObject({
      price_vnd: 99000,
      offerings: [
        { reader_id: 'pk-a', is_active: true },
        { reader_id: 'pk-b', is_active: true },
      ],
    });
    expect(JSON.parse(String(audit[0]?.afterJson))).toMatchObject({
      price_vnd: 149000,
      offerings: [
        { reader_id: 'pk-a', is_active: true },
        { reader_id: 'pk-b', is_active: false },
      ],
    });
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);

    // Bỏ cả hai khỏi danh sách: không còn offering nào; trang gói không có Reader (EX-10).
    const emptied = await update('goi-bo-chon', putBody(record, { offerings: [] }));
    expect(emptied.status).toBe(200);
    expect(await offeringsOf('goi-bo-chon')).toEqual([]);
    expect((await loadPackagePage(db(), testCfg, 'goi-bo-chon', 'vi'))?.readers).toEqual([]);
  });

  it('gửi kèm id khác → bị bỏ qua, slug không đổi', async () => {
    await addPackage('giu-slug');
    const before = await recordOf('giu-slug');
    const res = await update('giu-slug', { ...putBody(before), id: 'slug-moi' });
    expect(res.status).toBe(200);
    expect(((await res.json()) as PackageRecord).id).toBe('giu-slug');
    expect(await findPackage('slug-moi')).toBeUndefined();
  });

  it('expected_updated_at cũ → 409 STALE_WRITE, DB không đổi; thiếu → 400', async () => {
    await addPackage('cu', { offerings: [{ readerId: 'meo', isActive: true }] });
    const before = await recordOf('cu');
    const rowBefore = await findPackage('cu');
    const stale = await expectNoWrite((ctx) =>
      update(
        'cu',
        putBody(before, {
          price_vnd: 1000,
          offerings: [{ reader_id: 'jane', is_active: true }],
          expected_updated_at: '2000-01-01T00:00:00.000Z',
        }),
        ctx,
      ),
    );
    expect(stale.status).toBe(409);
    expect((await errorOf(stale)).code).toBe('STALE_WRITE');
    expect(await findPackage('cu')).toEqual(rowBefore);
    expect(await offeringsOf('cu')).toEqual([{ readerId: 'meo', isActive: true }]);

    const missing: Record<string, unknown> = putBody(before);
    delete missing.expected_updated_at;
    const res = await expectNoWrite((ctx) => update('cu', missing, ctx));
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res))).toEqual([{ path: 'expected_updated_at', code: 'required' }]);
  });

  it('bản ghi đổi sau khi đọc mà trước khi ghi → 409 STALE_WRITE; offerings không bị thay', async () => {
    await addPackage('dua-sua', {
      offerings: [
        { readerId: 'meo', isActive: true },
        { readerId: 'lan-uyen', isActive: true },
      ],
    });
    const before = await recordOf('dua-sua');
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .update(packages)
          .set({ updatedAt: '2026-12-03T09:00:00.000Z' })
          .where(eq(packages.id, 'dua-sua'));
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const res = await update(
      'dua-sua',
      putBody(before, { offerings: [{ reader_id: 'jane', is_active: true }] }),
      ctx,
    );
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('STALE_WRITE');
    expect(await offeringsOf('dua-sua')).toEqual([
      { readerId: 'lan-uyen', isActive: true },
      { readerId: 'meo', isActive: true },
    ]);
    expect(await auditRows('dua-sua')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('gói bị xoá sau khi đọc mà trước khi ghi → 404 NOT_FOUND, không ghi', async () => {
    await addPackage('bi-xoa-giua-chung');
    const before = await recordOf('bi-xoa-giua-chung');
    const racing = interleavedDb(() =>
      db().delete(packages).where(eq(packages.id, 'bi-xoa-giua-chung')),
    );
    const { ctx, purge } = harness(racing);
    const res = await update('bi-xoa-giua-chung', putBody(before), ctx);
    expect(res.status).toBe(404);
    expect((await errorOf(res)).code).toBe('NOT_FOUND');
    expect(await auditRows('bi-xoa-giua-chung')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('Reader bị xoá sau khi kiểm tra mà trước khi ghi → 400 not_found, gói không đổi', async () => {
    await addPackage('reader-bi-xoa');
    await db()
      .insert(readers)
      .values({ id: 'sap-xoa', displayName: 'Sắp xoá', lineageId: 'greek' });
    const before = await recordOf('reader-bi-xoa');
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db().delete(readers).where(eq(readers.id, 'sap-xoa'));
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const res = await update(
      'reader-bi-xoa',
      putBody(before, { offerings: [{ reader_id: 'sap-xoa', is_active: true }] }),
      ctx,
    );
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res))).toEqual([
      { path: 'offerings.0.reader_id', code: 'not_found' },
    ]);
    expect(await findPackage('reader-bi-xoa')).toMatchObject({ updatedAt: before.updated_at });
    expect(await auditRows('reader-bi-xoa')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('bật gói thiếu description → 400 (D-11), không ghi; đủ → 200 và lên trang gói ngay', async () => {
    await addPackage('bat-hien');
    const before = await recordOf('bat-hien');
    const missing = await expectNoWrite((ctx) =>
      update('bat-hien', putBody(before, { ...complete, description: null, is_active: true }), ctx),
    );
    expect(missing.status).toBe(400);
    expect(pairs(await errorOf(missing))).toEqual([{ path: 'description.vi', code: 'required' }]);
    expect(await findPackage('bat-hien')).toMatchObject({ isActive: false });
    expect(await loadPackagePage(db(), testCfg, 'bat-hien', 'vi')).toBeNull();

    const res = await update('bat-hien', putBody(before, { ...complete, is_active: true }));
    expect(res.status).toBe(200);
    const page = await loadPackagePage(db(), testCfg, 'bat-hien', 'vi');
    expect(page?.summary).toBe('Tóm tắt gói');
    // Không có Reader nhận gói: vẫn lưu được, trang gói ghi Sắp ra mắt (EX-10, cảnh báo không chặn).
    expect(page?.readers).toEqual([]);
  });

  it('PUT chỉ sai thứ tự ngày (6 > 2) → 400, đúng một lỗi out_of_range ở turnaround_days_min', async () => {
    await addPackage('put-nguoc-ngay');
    const before = await recordOf('put-nguoc-ngay');
    const res = await expectNoWrite((ctx) =>
      update(
        'put-nguoc-ngay',
        putBody(before, { turnaround_days_min: 6, turnaround_days_max: 2 }),
        ctx,
      ),
    );
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res))).toEqual([
      { path: 'turnaround_days_min', code: 'out_of_range' },
    ]);
  });

  it('một ô ngày đã sai thì không báo thêm lỗi thứ tự ngày', async () => {
    const res = await expectNoWrite((ctx) =>
      create(minimal('ngay-max-0', { turnaround_days_min: 5, turnaround_days_max: 0 }), ctx),
    );
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res))).toEqual([
      { path: 'turnaround_days_max', code: 'out_of_range' },
    ]);
  });

  it('PUT cũng kiểm tra giá, số ngày và lists bắt buộc như POST', async () => {
    await addPackage('put-sai');
    const before = await recordOf('put-sai');
    const res = await expectNoWrite((ctx) =>
      update(
        'put-sai',
        putBody(before, { price_vnd: 0, turnaround_days_min: 6, turnaround_days_max: 2 }),
        ctx,
      ),
    );
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res)).map((p) => p.path)).toContain('price_vnd');

    const noLists: Record<string, unknown> = putBody(before);
    delete noLists.offerings;
    delete noLists.deliverables;
    const lists = await expectNoWrite((ctx) => update('put-sai', noLists, ctx));
    expect(pairs(await errorOf(lists))).toEqual([
      { path: 'deliverables', code: 'required' },
      { path: 'offerings', code: 'required' },
    ]);
  });

  it('id không có → 404 NOT_FOUND', async () => {
    const before = await recordOf('tarot-basic');
    const res = await expectNoWrite((ctx) => update('khong-co', putBody(before), ctx));
    expect(res.status).toBe(404);
    expect((await errorOf(res)).code).toBe('NOT_FOUND');
  });
});

describe('DELETE /api/admin/packages/{id}', () => {
  it('gói đang bật → 409 ACTIVE_CANNOT_DELETE, không ghi', async () => {
    await addActivePackage({ id: 'dang-hien', readerIds: ['meo'] });
    const res = await expectNoWrite((ctx) => remove('dang-hien', ctx));
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('ACTIVE_CANNOT_DELETE');
    expect(await findPackage('dang-hien')).toBeDefined();
  });

  it('gói tắt → 204; offering bị xoá theo, Reader còn nguyên; audit có bản trước', async () => {
    await addPackage('xoa-di', {
      offerings: [
        { readerId: 'meo', isActive: true },
        { readerId: 'jane', isActive: false },
      ],
    });
    const { ctx, purge, settle } = harness();
    const res = await remove('xoa-di', ctx);
    expect(res.status).toBe(204);
    expect(await findPackage('xoa-di')).toBeUndefined();
    expect(await offeringsOf('xoa-di')).toEqual([]);
    expect(await db().select().from(readers).where(eq(readers.id, 'meo'))).toHaveLength(1);

    const audit = await auditRows('xoa-di');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ action: 'delete', afterJson: null });
    expect(JSON.parse(String(audit[0]?.beforeJson))).toMatchObject({
      id: 'xoa-di',
      offerings: [
        { reader_id: 'meo', is_active: true },
        { reader_id: 'jane', is_active: false },
      ],
    });
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);
  });

  it('gói được sửa sau khi đọc mà trước khi xoá → 409 STALE_WRITE, không xoá (ảnh chụp audit không cũ)', async () => {
    await addPackage('sua-giua-chung');
    const racing = interleavedDb(() =>
      db()
        .update(packages)
        .set({ name: { vi: 'Tên mới' }, updatedAt: '2026-12-03T09:00:00.000Z' })
        .where(eq(packages.id, 'sua-giua-chung')),
    );
    const { ctx, purge } = harness(racing);
    const res = await remove('sua-giua-chung', ctx);
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('STALE_WRITE');
    expect(await findPackage('sua-giua-chung')).toBeDefined();
    expect(await auditRows('sua-giua-chung')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('gói được bật ngay trước khi xoá → vẫn 409 ACTIVE_CANNOT_DELETE, không xoá', async () => {
    await addActivePackage({ id: 'bat-giua-chung' });
    await db().update(packages).set({ isActive: false }).where(eq(packages.id, 'bat-giua-chung'));
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .update(packages)
          .set({ isActive: true })
          .where(eq(packages.id, 'bat-giua-chung'));
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const res = await remove('bat-giua-chung', ctx);
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('ACTIVE_CANNOT_DELETE');
    expect(await findPackage('bat-giua-chung')).toBeDefined();
    expect(await auditRows('bat-giua-chung')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('id không có → 404 NOT_FOUND', async () => {
    const res = await expectNoWrite((ctx) => remove('khong-co', ctx));
    expect(res.status).toBe(404);
  });
});

describe('getPackageForEdit', () => {
  it('sau một lần lưu → last_saved có tên hiển thị; record giống response của PUT; một batch đọc', async () => {
    await addAdminUser({ email: OWNER.email, displayName: 'Chủ dự án', role: 'owner' });
    await addPackage('doc-sua', { offerings: [{ readerId: 'lan-uyen', isActive: true }] });
    const before = await recordOf('doc-sua');
    const res = await update('doc-sua', putBody(before, { max_questions: 2 }));
    expect(res.status).toBe(200);

    const { db: counted, counts } = countingDb();
    const view = await getPackageForEdit(counted, 'doc-sua');
    // Một batch cho gói và offerings; một truy vấn lần lưu cuối.
    expect(counts).toEqual({ batch: 1, direct: 1 });
    expect(view?.last_saved).toEqual({
      at: NOW_ISO,
      actor_email: OWNER.email,
      actor_display_name: 'Chủ dự án',
    });
    expect(view?.record).toEqual((await res.json()) as PackageRecord);
    expect(view?.record.offerings).toEqual([
      { reader_id: 'lan-uyen', display_name: 'Lan Uyên', is_active: true },
    ]);
  });

  it('chưa lưu lần nào → last_saved null; id không có → null', async () => {
    await addPackage('chua-luu');
    expect((await getPackageForEdit(db(), 'chua-luu'))?.last_saved).toBeNull();
    expect(await getPackageForEdit(db(), 'khong-co')).toBeNull();
  });
});

describe('listPackagesForAdmin', () => {
  it('nhóm theo categories (cả nhóm chưa có gói), gói theo sort_order, Reader đang nhận, số mục thiếu, hasNoReaders; một batch đọc', async () => {
    await db()
      .insert(categories)
      .values({ id: 'nhom-trong', name: { vi: 'Nhóm trống' }, sortOrder: 99 });
    await db()
      .insert(categories)
      .values({ id: 'nhom-ds', name: { vi: 'Nhóm DS' }, sortOrder: 98 });
    await addActiveReader({ id: 'ds-hien', sortOrder: 80 });
    await db()
      .insert(readers)
      .values({ id: 'ds-an', displayName: 'Ẩn', lineageId: 'greek', sortOrder: 79 });
    // Có Reader đang hiện nhận gói.
    await addActivePackage({
      id: 'ds-co-reader',
      categoryId: 'nhom-ds',
      readerIds: ['ds-hien', 'ds-an'],
      sortOrder: 2,
    });
    // Đang hiện, chỉ có Reader đang ẩn và offering đang tắt: website hiện Sắp ra mắt.
    await addActivePackage({
      id: 'ds-sap-ra-mat',
      categoryId: 'nhom-ds',
      priceVnd: null,
      readerIds: ['ds-an'],
      inactiveReaderIds: ['ds-hien'],
      sortOrder: 1,
    });
    await addPackage('ds-trong', { categoryId: 'nhom-ds' });

    const { db: counted, counts } = countingDb();
    const groups = await listPackagesForAdmin(counted);
    expect(counts).toEqual({ batch: 1, direct: 0 });

    expect(groups.map((g) => g.id).slice(0, 3)).toEqual([
      'cau-hoi-hien-tai-tuong-lai',
      'vong-lap-tam-thuc',
      'su-menh-linh-hon',
    ]);
    expect(groups.slice(-2).map((g) => [g.id, g.name])).toEqual([
      ['nhom-ds', { vi: 'Nhóm DS' }],
      ['nhom-trong', { vi: 'Nhóm trống' }],
    ]);
    expect(groups.at(-1)?.packages).toEqual([]);

    const ds = groups.find((g) => g.id === 'nhom-ds');
    expect(ds?.packages.map((p) => p.id)).toEqual(['ds-sap-ra-mat', 'ds-co-reader', 'ds-trong']);
    const [sapRaMat, coReader, trong] = ds?.packages ?? [];
    expect(coReader).toEqual({
      id: 'ds-co-reader',
      name: { vi: 'Gói ds-co-reader' },
      priceVnd: 99000,
      isActive: true,
      sortOrder: 2,
      // Offering đang bật, theo readers.sort_order; kèm cờ hồ sơ đang hiện.
      readers: [
        { id: 'ds-an', displayName: 'Ẩn', isActive: false },
        { id: 'ds-hien', displayName: 'Reader ds-hien', isActive: true },
      ],
      missingCount: 0,
      hasNoReaders: false,
    });
    expect(sapRaMat).toMatchObject({
      priceVnd: null,
      readers: [{ id: 'ds-an', displayName: 'Ẩn', isActive: false }],
      hasNoReaders: true,
      missingCount: 0,
    });
    expect(trong).toMatchObject({
      isActive: false,
      readers: [],
      hasNoReaders: true,
      missingCount: 3,
    });

    // Dữ liệu khởi tạo: Tarot basic thiếu mô tả chi tiết; Bản đồ sao cơ bản thiếu cả 3 mục.
    const seed = groups[0]?.packages ?? [];
    expect(seed.find((p) => p.id === 'tarot-basic')?.missingCount).toBe(1);
    expect(seed.find((p) => p.id === 'ban-do-sao-co-ban')?.missingCount).toBe(3);
  });
});
