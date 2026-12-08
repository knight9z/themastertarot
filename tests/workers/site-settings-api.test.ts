// API cài đặt chung (api-specification.md mục 6.6): chỉ owner `PUT`, mọi nút "Đặt lịch" đổi ngay
// (EX-20). Phần API của test bắt buộc 1 trong CLAUDE.md. Mọi ghi qua commitWrite (AC chung M4).
import { env } from 'cloudflare:workers';
import { and, asc, count, eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import type { AdminApiContext } from '../../src/server/api/admin-route';
import { handleSiteSettingsUpdate } from '../../src/server/api/site-settings';
import { createDb, type Database } from '../../src/server/db/client';
import { auditLog, siteSettings } from '../../src/server/db/schema';
import { getSiteSettings } from '../../src/server/modules/settings/repository';
import { loadAboutPage } from '../../src/server/pages/about';
import { loadPackagesIndex } from '../../src/server/pages/packages';
import type { AdminUser, ApiErrorBody, SiteSettingsRecord } from '../../src/shared/api-types';
import { addAdminUser, db, testCfg } from './fixtures';

const NOW = new Date('2026-12-05T03:00:00.000Z');
const NOW_ISO = NOW.toISOString();
const SITE = 'https://admin.example.test';
const REQUEST_ID = 'req-site-settings';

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

const update = (body: unknown, ctx = harness().ctx) =>
  handleSiteSettingsUpdate(
    new Request(`${SITE}/api/admin/site-settings`, {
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

const rowOf = () => db().select().from(siteSettings).where(eq(siteSettings.id, 1)).get();

const auditRows = () =>
  db()
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.entityType, 'site_settings'), eq(auditLog.entityId, '1')))
    .orderBy(asc(auditLog.id));

async function auditCount(): Promise<number> {
  const [row] = await db().select({ n: count() }).from(auditLog);
  return row?.n ?? 0;
}

/** Không có dòng audit_log mới, cache không bị xoá và dòng cài đặt không đổi sau `run`. */
async function expectNoWrite(
  run: (ctx: AdminApiContext) => Promise<Response>,
  user: AdminUser = OWNER,
): Promise<Response> {
  const { ctx, purge } = harness(db(), user);
  const rowBefore = await rowOf();
  const before = await auditCount();
  const res = await run(ctx);
  expect(await auditCount()).toBe(before);
  expect(purge).not.toHaveBeenCalled();
  expect(await rowOf()).toEqual(rowBefore);
  return res;
}

/** Thân hợp lệ dựa trên bản hiện tại của D1. */
async function validBody(patch: Record<string, unknown> = {}) {
  const s = await getSiteSettings(db());
  return {
    booking_form_url: s.bookingFormUrl,
    fanpage_url: s.fanpageUrl,
    messenger_url: s.messengerUrl,
    contact_email: s.contactEmail,
    expected_updated_at: s.updatedAt,
    ...patch,
  };
}

// D1 dùng chung cho mọi test trong file: mỗi test đọc bản hiện tại trước khi sửa.

describe('PUT /api/admin/site-settings', () => {
  it('owner đổi link form → 200 bản ghi đầy đủ, getSiteSettings và trang công khai thấy ngay, một dòng audit, xoá cache', async () => {
    const start = await getSiteSettings(db());
    const { ctx, purge, settle } = harness();
    const res = await update(
      await validBody({
        booking_form_url: '  https://forms.gle/new  ',
        fanpage_url: 'https://facebook.com/themasterstarot',
        messenger_url: 'https://m.me/themasterstarot',
        contact_email: ' hello@example.vn ',
      }),
      ctx,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const saved = (await res.json()) as SiteSettingsRecord;
    expect(saved).toEqual({
      booking_form_url: 'https://forms.gle/new',
      fanpage_url: 'https://facebook.com/themasterstarot',
      messenger_url: 'https://m.me/themasterstarot',
      contact_email: 'hello@example.vn',
      updated_at: NOW_ISO,
    });
    expect(await getSiteSettings(db())).toMatchObject({
      bookingFormUrl: 'https://forms.gle/new',
      updatedAt: NOW_ISO,
    });
    // Nút "Đặt lịch" (Reader, gói) đọc link qua toSiteLinks: thấy link mới ngay.
    expect((await loadAboutPage(db(), testCfg, 'vi')).links.bookingFormUrl).toBe(
      'https://forms.gle/new',
    );
    expect((await loadPackagesIndex(db(), testCfg, 'vi')).links).toMatchObject({
      bookingFormUrl: 'https://forms.gle/new',
      messengerUrl: 'https://m.me/themasterstarot',
    });
    await settle();
    expect(purge).toHaveBeenCalledTimes(1);
    expect(purge).toHaveBeenCalledWith(['site-html']);

    const audit = await auditRows();
    expect(audit.map((r) => [r.action, r.actorEmail])).toEqual([['update', OWNER.email]]);
    expect(JSON.parse(String(audit[0]?.beforeJson))).toEqual({
      booking_form_url: start.bookingFormUrl,
      fanpage_url: start.fanpageUrl,
      messenger_url: start.messengerUrl,
      contact_email: start.contactEmail,
      updated_at: start.updatedAt,
    });
    expect(JSON.parse(String(audit[0]?.afterJson))).toEqual(saved);
  });

  it('fanpage_url, messenger_url, contact_email = null → 200 (ẩn link)', async () => {
    const res = await update(
      await validBody({ fanpage_url: null, messenger_url: null, contact_email: null }),
    );
    expect(res.status).toBe(200);
    expect(await rowOf()).toMatchObject({
      fanpageUrl: null,
      messengerUrl: null,
      contactEmail: null,
    });
    expect((await loadAboutPage(db(), testCfg, 'vi')).links).toMatchObject({
      messengerUrl: null,
    });
  });

  it('người dùng reader → 403 FORBIDDEN, DB không đổi, không audit, không xoá cache', async () => {
    const reader = await addAdminUser({
      email: 'jane-settings@example.vn',
      role: 'reader',
      readerId: null,
    });
    const body = await validBody({ booking_form_url: 'https://forms.gle/reader' });
    const res = await expectNoWrite((ctx) => update(body, ctx), reader);
    expect(res.status).toBe(403);
    expect((await errorOf(res)).code).toBe('FORBIDDEN');
  });

  it('người dùng reader gửi body sai → vẫn 403 (kiểm quyền trước khi kiểm dữ liệu), không ghi', async () => {
    const reader = await addAdminUser({
      email: 'jane-settings-bad@example.vn',
      role: 'reader',
      readerId: null,
    });
    const res = await expectNoWrite(
      (ctx) => update({ booking_form_url: 'http://x', contact_email: 'abc' }, ctx),
      reader,
    );
    expect(res.status).toBe(403);
    expect((await errorOf(res)).code).toBe('FORBIDDEN');
  });

  it.each([
    ['rỗng', '', 'required'],
    ['null', null, 'invalid_format'],
    ['http://', 'http://forms.gle/x', 'invalid_format'],
    ['thiếu scheme', 'forms.gle/x', 'invalid_format'],
    ['https:// trống', 'https://', 'invalid_format'],
    ['có khoảng trắng', 'https://forms gle/x', 'invalid_format'],
    ['có ký tự rộng 0', 'https://forms.gle/\u200bx', 'invalid_format'],
    ['có ký tự điều khiển', 'https://forms.gle/x\u0007', 'invalid_format'],
    ['có tên đăng nhập', 'https://user@forms.gle/x', 'invalid_format'],
    ['có tên đăng nhập và mật khẩu', 'https://user:pass@forms.gle/x', 'invalid_format'],
    ['dài hơn 2048 ký tự', `https://forms.gle/${'x'.repeat(2048)}`, 'too_long'],
  ])('booking_form_url %s → 400, không ghi', async (_label, value, code) => {
    const body = await validBody({ booking_form_url: value });
    const res = await expectNoWrite((ctx) => update(body, ctx));
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res))).toEqual([{ path: 'booking_form_url', code }]);
  });

  it('thiếu fanpage_url, messenger_url và contact_email (không gửi, khác null) → 400 required trên cả ba trường', async () => {
    const body = await validBody({
      fanpage_url: undefined,
      messenger_url: undefined,
      contact_email: undefined,
    });
    const res = await expectNoWrite((ctx) => update(body, ctx));
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res))).toEqual([
      { path: 'fanpage_url', code: 'required' },
      { path: 'messenger_url', code: 'required' },
      { path: 'contact_email', code: 'required' },
    ]);
  });

  it('thiếu booking_form_url hoặc expected_updated_at → 400 required', async () => {
    const noForm = await validBody({ booking_form_url: undefined });
    const missingForm = await expectNoWrite((ctx) => update(noForm, ctx));
    expect(missingForm.status).toBe(400);
    expect(pairs(await errorOf(missingForm))).toEqual([
      { path: 'booking_form_url', code: 'required' },
    ]);

    const noStamp = await validBody({ expected_updated_at: undefined });
    const missingStamp = await expectNoWrite((ctx) => update(noStamp, ctx));
    expect(missingStamp.status).toBe(400);
    expect(pairs(await errorOf(missingStamp))).toEqual([
      { path: 'expected_updated_at', code: 'required' },
    ]);
  });

  it.each([
    ['fanpage_url', 'http://facebook.com/x'],
    ['messenger_url', 'm.me/x'],
    ['contact_email', 'abc'],
    ['contact_email', 'a@b'],
    ['contact_email', `${'a'.repeat(250)}@b.vn`],
    ['fanpage_url', 'https://facebook.com/x\u200b'],
    ['messenger_url', 'https://u:p@m.me/x'],
    ['contact_email', ''],
  ])('%s = %o → 400 trên đúng trường, không ghi', async (field, value) => {
    const body = await validBody({ [field]: value });
    const res = await expectNoWrite((ctx) => update(body, ctx));
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res)).map((p) => p.path)).toEqual([field]);
  });

  it('D1 từ chối ghi thẳng http:// và email sai (CHECK)', async () => {
    await expect(
      db()
        .update(siteSettings)
        .set({ bookingFormUrl: 'http://forms.gle/x' })
        .where(eq(siteSettings.id, 1)),
    ).rejects.toThrow();
    await expect(
      db().update(siteSettings).set({ contactEmail: 'abc' }).where(eq(siteSettings.id, 1)),
    ).rejects.toThrow();
  });

  it('expected_updated_at cũ → 409 STALE_WRITE, DB không đổi', async () => {
    const body = await validBody({
      booking_form_url: 'https://forms.gle/stale',
      expected_updated_at: '2000-01-01T00:00:00.000Z',
    });
    const res = await expectNoWrite((ctx) => update(body, ctx));
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('STALE_WRITE');
  });

  it('dòng đổi sau khi đọc mà trước khi ghi → 409 STALE_WRITE, không audit, không xoá cache', async () => {
    const body = await validBody({ booking_form_url: 'https://forms.gle/race' });
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .update(siteSettings)
          .set({ updatedAt: '2026-12-05T09:00:00.000Z' })
          .where(eq(siteSettings.id, 1));
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const auditBefore = await auditCount();
    const res = await update(body, ctx);
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('STALE_WRITE');
    expect((await rowOf())?.bookingFormUrl).not.toBe('https://forms.gle/race');
    expect(await auditCount()).toBe(auditBefore);
    expect(purge).not.toHaveBeenCalled();
  });
});
