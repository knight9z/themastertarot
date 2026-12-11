// API nội dung chung (api-specification.md mục 6.6): chỉ PUT cho 10 khoá tạo sẵn (khoá khác → 404),
// `value` là LocMarkdown hoặc null (ẩn phần đó trên web; riêng `scope_disclaimer` web hiện câu mặc
// định). Mọi ghi qua commitWrite (audit + xoá cache, AC chung M4); trang công khai đọc ngay.
import { env } from 'cloudflare:workers';
import { and, asc, count, eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import type { AdminApiContext } from '../../src/server/api/admin-route';
import { handleSiteContentUpdate } from '../../src/server/api/site-content';
import { createDb, type Database } from '../../src/server/db/client';
import { auditLog, siteContent } from '../../src/server/db/schema';
import {
  getSiteContentForEdit,
  listSiteContentForAdmin,
} from '../../src/server/modules/site-content/service';
import { loadAboutPage } from '../../src/server/pages/about';
import { loadPackagesIndex } from '../../src/server/pages/packages';
import type { AdminUser, ApiErrorBody, SiteContentRecord } from '../../src/shared/api-types';
import { SITE_CONTENT_KEYS, type SiteContentKey } from '../../src/shared/enums';
import { addAdminUser, countingDb, db, setContent, testCfg } from './fixtures';

const NOW = new Date('2026-12-04T03:00:00.000Z');
const NOW_ISO = NOW.toISOString();
const SITE = 'https://admin.example.test';
const REQUEST_ID = 'req-site-content';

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

const update = (key: string | undefined, body: unknown, ctx = harness().ctx) =>
  handleSiteContentUpdate(
    key,
    new Request(`${SITE}/api/admin/site-content/${key}`, {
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

const pairs = (error: ApiErrorBody['error']) =>
  (error.fields ?? []).map(({ path, code }) => ({ path, code }));

const auditRows = (key: SiteContentKey) =>
  db()
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.entityType, 'site_content'), eq(auditLog.entityId, key)))
    .orderBy(asc(auditLog.id));

async function auditCount(): Promise<number> {
  const [row] = await db().select({ n: count() }).from(auditLog);
  return row?.n ?? 0;
}

const findRow = (key: SiteContentKey) =>
  db().select().from(siteContent).where(eq(siteContent.key, key)).get();

/** Không có dòng audit_log mới và cache không bị xoá sau `run`. */
async function expectNoWrite(run: (ctx: AdminApiContext) => Promise<Response>): Promise<Response> {
  const { ctx, purge } = harness();
  const before = await auditCount();
  const res = await run(ctx);
  expect(await auditCount()).toBe(before);
  expect(purge).not.toHaveBeenCalled();
  return res;
}

async function recordOf(key: SiteContentKey): Promise<SiteContentRecord> {
  const view = await getSiteContentForEdit(db(), key);
  if (!view) throw new Error(`Không có khoá ${key}`);
  return view.record;
}

// D1 dùng chung cho mọi test trong file: mỗi test đọc bản ghi hiện tại trước khi sửa.

describe('PUT /api/admin/site-content/{key}', () => {
  it('mission: có nội dung → 200 và trang Về chúng tôi hiện ngay; value null → 200, missionHtml null; mỗi lần một dòng audit, xoá cache', async () => {
    const start = await recordOf('mission');
    const { ctx, purge, settle } = harness();
    const res = await update(
      'mission',
      { value: { vi: '  Phục vụ **bạn**  ' }, expected_updated_at: start.updated_at },
      ctx,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const saved = (await res.json()) as SiteContentRecord;
    expect(saved).toEqual({
      key: 'mission',
      value: { vi: 'Phục vụ **bạn**' },
      updated_at: NOW_ISO,
    });
    expect((await loadAboutPage(db(), testCfg, 'vi')).missionHtml).toBe(
      '<p>Phục vụ <strong>bạn</strong></p>\n',
    );
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);

    const cleared = await update('mission', { value: null, expected_updated_at: saved.updated_at });
    expect(cleared.status).toBe(200);
    expect(await cleared.json()).toEqual({ key: 'mission', value: null, updated_at: NOW_ISO });
    expect(await findRow('mission')).toMatchObject({ value: null });
    expect((await loadAboutPage(db(), testCfg, 'vi')).missionHtml).toBeNull();

    const audit = await auditRows('mission');
    expect(audit.map((r) => r.action)).toEqual(['update', 'update']);
    expect(JSON.parse(String(audit[0]?.beforeJson))).toEqual(start);
    expect(JSON.parse(String(audit[0]?.afterJson))).toEqual(saved);
    expect(JSON.parse(String(audit[1]?.afterJson))).toEqual({
      key: 'mission',
      value: null,
      updated_at: NOW_ISO,
    });
  });

  it('scope_disclaimer value null → 200; loader Danh mục gói trả null (component hiện câu mặc định, T5.3)', async () => {
    await setContent('scope_disclaimer', 'Câu ranh giới riêng');
    const before = await recordOf('scope_disclaimer');
    const res = await update('scope_disclaimer', {
      value: null,
      expected_updated_at: before.updated_at,
    });
    expect(res.status).toBe(200);
    expect((await loadPackagesIndex(db(), testCfg, 'vi')).scopeDisclaimerHtml).toBeNull();
  });

  it.each(['khong-co', 'constructor', 'MISSION', undefined])(
    'key %o → 404 NOT_FOUND, không ghi',
    async (key) => {
      const before = await recordOf('mission');
      const res = await expectNoWrite((ctx) =>
        update(key, { value: { vi: 'x' }, expected_updated_at: before.updated_at }, ctx),
      );
      expect(res.status).toBe(404);
      expect((await errorOf(res)).code).toBe('NOT_FOUND');
    },
  );

  it('value.vi 20.001 ký tự → 400 too_long, không ghi; đúng 20.000 → 200', async () => {
    const before = await recordOf('philosophy');
    const long = await expectNoWrite((ctx) =>
      update(
        'philosophy',
        { value: { vi: 'x'.repeat(20001) }, expected_updated_at: before.updated_at },
        ctx,
      ),
    );
    expect(long.status).toBe(400);
    expect(pairs(await errorOf(long))).toEqual([{ path: 'value.vi', code: 'too_long' }]);
    expect(await findRow('philosophy')).toMatchObject({ updatedAt: before.updated_at });

    const enLong = await expectNoWrite((ctx) =>
      update(
        'philosophy',
        { value: { vi: 'ok', en: 'x'.repeat(20001) }, expected_updated_at: before.updated_at },
        ctx,
      ),
    );
    expect(pairs(await errorOf(enLong))).toEqual([{ path: 'value.en', code: 'too_long' }]);

    const max = await update('philosophy', {
      value: { vi: 'x'.repeat(20000) },
      expected_updated_at: before.updated_at,
    });
    expect(max.status).toBe(200);
  });

  it('thiếu value → 400 required; value.vi trống → required; không ghi', async () => {
    const before = await recordOf('reading_principles');
    const missing = await expectNoWrite((ctx) =>
      update('reading_principles', { expected_updated_at: before.updated_at }, ctx),
    );
    expect(missing.status).toBe(400);
    expect(pairs(await errorOf(missing))).toEqual([{ path: 'value', code: 'required' }]);

    const blank = await expectNoWrite((ctx) =>
      update(
        'reading_principles',
        { value: { vi: '   ' }, expected_updated_at: before.updated_at },
        ctx,
      ),
    );
    expect(pairs(await errorOf(blank))).toEqual([{ path: 'value.vi', code: 'required' }]);
  });

  it('expected_updated_at cũ → 409 STALE_WRITE, DB không đổi; thiếu → 400', async () => {
    const before = await recordOf('tagline');
    const rowBefore = await findRow('tagline');
    const stale = await expectNoWrite((ctx) =>
      update(
        'tagline',
        { value: { vi: 'Câu mới' }, expected_updated_at: '2000-01-01T00:00:00.000Z' },
        ctx,
      ),
    );
    expect(stale.status).toBe(409);
    expect((await errorOf(stale)).code).toBe('STALE_WRITE');
    expect(await findRow('tagline')).toEqual(rowBefore);

    const missing = await expectNoWrite((ctx) => update('tagline', { value: before.value }, ctx));
    expect(missing.status).toBe(400);
    expect(pairs(await errorOf(missing))).toEqual([
      { path: 'expected_updated_at', code: 'required' },
    ]);
  });

  it('bản ghi đổi sau khi đọc mà trước khi ghi → 409 STALE_WRITE, không audit, không xoá cache', async () => {
    const before = await recordOf('payment_summary');
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .update(siteContent)
          .set({ updatedAt: '2026-12-04T09:00:00.000Z' })
          .where(eq(siteContent.key, 'payment_summary'));
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const res = await update(
      'payment_summary',
      { value: { vi: 'Không được lưu' }, expected_updated_at: before.updated_at },
      ctx,
    );
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('STALE_WRITE');
    expect((await findRow('payment_summary'))?.value).toEqual(before.value);
    expect(await auditRows('payment_summary')).toHaveLength(0);
    expect(purge).not.toHaveBeenCalled();
  });

  it('người dùng reader sửa nội dung chung → 200 (Q-A21, không chặn)', async () => {
    const reader: AdminUser = {
      id: 3,
      email: 'jane@example.vn',
      displayName: 'Jane',
      role: 'reader',
      readerId: 'jane',
    };
    const before = await recordOf('energy_connection');
    const res = await update(
      'energy_connection',
      { value: { vi: 'Kết nối năng lượng' }, expected_updated_at: before.updated_at },
      harness(db(), reader).ctx,
    );
    expect(res.status).toBe(200);
    expect((await auditRows('energy_connection')).at(-1)?.actorEmail).toBe('jane@example.vn');
  });
});

describe('getSiteContentForEdit', () => {
  it('bản ghi như PUT trả và last_saved có tên người lưu; khoá chưa lưu → last_saved null', async () => {
    await addAdminUser({ email: OWNER.email, displayName: 'Chủ dự án', role: 'owner' });
    const fresh = await getSiteContentForEdit(db(), 'result_delivery');
    expect(fresh?.last_saved).toBeNull();
    const res = await update('result_delivery', {
      value: { vi: 'Nhận kết quả qua email' },
      expected_updated_at: fresh?.record.updated_at,
    });
    expect(res.status).toBe(200);

    const view = await getSiteContentForEdit(db(), 'result_delivery');
    expect(view?.record).toEqual((await res.json()) as SiteContentRecord);
    expect(view?.last_saved).toEqual({
      at: NOW_ISO,
      actor_email: OWNER.email,
      actor_display_name: 'Chủ dự án',
    });
  });

  it.each(['khong-co', 'toString', ''])(
    'khoá %o không thuộc 10 khoá → null, không truy vấn D1',
    async (key) => {
      const { db: counted, counts } = countingDb();
      expect(await getSiteContentForEdit(counted, key)).toBeNull();
      expect(counts).toEqual({ batch: 0, direct: 0 });
    },
  );
});

describe('listSiteContentForAdmin', () => {
  it('đủ 10 khoá theo thứ tự SITE_CONTENT_KEYS; khoá trống có value null; một truy vấn', async () => {
    await setContent('reading_principles', null);
    const { db: counted, counts } = countingDb();
    const items = await listSiteContentForAdmin(counted);
    expect(counts).toEqual({ batch: 0, direct: 1 });
    expect(items.map((r) => r.key)).toEqual([...SITE_CONTENT_KEYS]);
    for (const item of items) expect(item).toEqual(await recordOf(item.key));
    expect(items.find((r) => r.key === 'reading_principles')?.value).toBeNull();
    expect(items.find((r) => r.key === 'process_steps')?.value?.vi).toMatch(
      /^- Bước 1: Chọn gói trải nghiệm, reader và điền form đăng ký\./,
    );
  });
});
