// Route danh mục (T4.7), chủ đề (T4.8), Reader (T4.9), gói (T4.10), sắp thứ tự (T4.11), hướng dẫn và
// nội dung chung (T4.12), cài đặt chung (T4.13), thông điệp vũ trụ (T4.14) trên Worker đã build: nối middleware, `withAdmin`, D1 và audit.
// JWKS của Access được giả lập bằng cách chặn fetch tới /cdn-cgi/access/certs (như admin-media).
import { exports } from 'cloudflare:workers';
import { and, asc, eq } from 'drizzle-orm';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  adminUsers,
  auditLog,
  blessings,
  drawGuides,
  lineages,
  siteContent,
  siteSettings,
} from '../../src/server/db/schema';
import type {
  ApiErrorBody,
  BlessingAdminItem,
  CategoryRecord,
  DrawGuideRecord,
  LineageRecord,
  PackageRecord,
  ReaderRecord,
  SiteContentRecord,
  SiteSettingsRecord,
  TopicRecord,
} from '../../src/shared/api-types';
import { addAdminUser, db } from '../workers/fixtures';

// Khớp vars của wrangler.flows.jsonc.
const teamDomain = 'https://test.cloudflareaccess.com';
const aud = 'test-aud-0000000000000000000000000000000000000000000000000000000';
const SITE = 'https://example.com';

let jwt: string;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'flows', alg: 'RS256', use: 'sig' };
  const jwksBody = JSON.stringify({ keys: [jwk] });
  await db().delete(adminUsers);
  await addAdminUser({ email: 'owner@example.vn', role: 'owner' });
  jwt = await new SignJWT({ email: 'owner@example.vn' })
    .setProtectedHeader({ alg: 'RS256', kid: 'flows' })
    .setAudience(aud)
    .setIssuer(teamDomain)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(pair.privateKey);

  const realFetch = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === `${teamDomain}/cdn-cgi/access/certs`) {
      return Promise.resolve(
        new Response(jwksBody, { headers: { 'Content-Type': 'application/json' } }),
      );
    }
    return realFetch(input, init);
  });
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

const send = (method: string, path: string, body?: unknown, origin = SITE) =>
  exports.default.fetch(`${SITE}/api/admin/${path}`, {
    method,
    headers: {
      'Cf-Access-Jwt-Assertion': jwt,
      Origin: origin,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe('/api/admin/{lineages,tools,categories} trên Worker đã build', () => {
  it('dòng chảy: tạo → sửa → xoá: 201, 200, 204; audit ghi người đăng nhập', async () => {
    const created = await send('POST', 'lineages', {
      id: 'flows-dong-chay',
      name: { vi: 'Dòng chảy thử' },
      figure: { vi: 'Thử' },
    });
    expect(created.status).toBe(201);
    expect(created.headers.get('Cache-Control')).toBe('no-store');
    const record = (await created.json()) as LineageRecord;

    const updated = await send('PUT', 'lineages/flows-dong-chay', {
      name: { vi: 'Đã đổi' },
      figure: { vi: 'Thử' },
      expected_updated_at: record.updated_at,
    });
    expect(updated.status).toBe(200);
    expect(((await updated.json()) as LineageRecord).name).toEqual({ vi: 'Đã đổi' });

    const deleted = await send('DELETE', 'lineages/flows-dong-chay');
    expect(deleted.status).toBe(204);
    const audit = await db()
      .select()
      .from(auditLog)
      .where(eq(auditLog.entityId, 'flows-dong-chay'));
    expect(audit.map((r) => [r.action, r.actorEmail])).toEqual([
      ['create', 'owner@example.vn'],
      ['update', 'owner@example.vn'],
      ['delete', 'owner@example.vn'],
    ]);
  });

  it('xoá công cụ còn Reader dùng → 409 IN_USE JSON có usages', async () => {
    const res = await send('DELETE', 'tools/tarot-rider');
    expect(res.status).toBe(409);
    expect(res.headers.get('X-Request-Id')).toBeTruthy();
    const body = (await res.json()) as ApiErrorBody;
    expect(body.error.code).toBe('IN_USE');
    expect(body.error.usages).toContainEqual({
      entity_type: 'reader',
      entity_id: 'jane',
      label: 'Jane',
    });
  });

  it('nhóm dịch vụ: tạo trùng → 409 ID_TAKEN; Origin khác → 403, không ghi', async () => {
    const taken = await send('POST', 'categories', {
      id: 'vong-lap-tam-thuc',
      name: { vi: 'Trùng' },
    });
    expect(taken.status).toBe(409);
    expect(((await taken.json()) as ApiErrorBody).error.code).toBe('ID_TAKEN');

    const forged = await send(
      'POST',
      'categories',
      { id: 'flows-gia-mao', name: { vi: 'Giả mạo' } },
      'https://evil.example',
    );
    expect(forged.status).toBe(403);
    await forged.body?.cancel();
    const created = await send('POST', 'categories', { id: 'flows-that', name: { vi: 'Thật' } });
    expect(((await created.json()) as CategoryRecord).id).toBe('flows-that');
    const audit = await db().select().from(auditLog).where(eq(auditLog.entityId, 'flows-gia-mao'));
    expect(audit).toHaveLength(0);
  });
});

describe('/api/admin/topics trên Worker đã build (T4.8)', () => {
  it('chủ đề tình cảm → 400 romance_topic JSON, không ghi; tạo → sửa → xoá: 201, 200, 204', async () => {
    const romance = await send('POST', 'topics', {
      id: 'flows-tinh-cam',
      name: { vi: 'Tình cảm' },
    });
    expect(romance.status).toBe(400);
    const body = (await romance.json()) as ApiErrorBody;
    expect(body.error.fields?.[0]).toMatchObject({ path: 'name.vi', code: 'romance_topic' });

    const created = await send('POST', 'topics', { id: 'flows-chu-de', name: { vi: 'Sức khoẻ' } });
    expect(created.status).toBe(201);
    const record = (await created.json()) as TopicRecord;

    const rename = await send('PUT', 'topics/flows-chu-de', {
      name: { vi: 'Sức khoẻ', en: 'Dating' },
      expected_updated_at: record.updated_at,
    });
    expect(rename.status).toBe(400);
    await rename.body?.cancel();

    const updated = await send('PUT', 'topics/flows-chu-de', {
      name: { vi: 'Sức khoẻ tinh thần' },
      expected_updated_at: record.updated_at,
    });
    expect(updated.status).toBe(200);
    await updated.body?.cancel();

    expect((await send('DELETE', 'topics/flows-chu-de')).status).toBe(204);
    const audit = await db().select().from(auditLog).where(eq(auditLog.entityId, 'flows-tinh-cam'));
    expect(audit).toHaveLength(0);
  });
});

describe('/api/admin/readers trên Worker đã build (T4.9)', () => {
  it("tạo hồ sơ trống → sửa → xoá: 201, 200, 204; id='new' → 400; bật hiện khi thiếu → 400 có fields", async () => {
    const reserved = await send('POST', 'readers', {
      id: 'new',
      display_name: 'Mới',
      lineage_id: 'greek',
    });
    expect(reserved.status).toBe(400);
    expect(((await reserved.json()) as ApiErrorBody).error.fields?.[0]).toMatchObject({
      path: 'id',
      code: 'invalid_format',
    });

    const created = await send('POST', 'readers', {
      id: 'flows-reader',
      display_name: 'Reader thử',
      lineage_id: 'greek',
    });
    expect(created.status).toBe(201);
    expect(created.headers.get('Cache-Control')).toBe('no-store');
    const record = (await created.json()) as ReaderRecord;
    expect(record.is_active).toBe(false);

    const body = {
      display_name: 'Reader đã sửa',
      lineage_id: 'greek',
      tool_ids: ['tarot'],
      deck_photo_ids: [],
      is_active: false,
      expected_updated_at: record.updated_at,
    };
    const incomplete = await send('PUT', 'readers/flows-reader', { ...body, is_active: true });
    expect(incomplete.status).toBe(400);
    const error = ((await incomplete.json()) as ApiErrorBody).error;
    expect(error.fields?.map((f) => f.path)).toContain('thumbnail_id');

    const updated = await send('PUT', 'readers/flows-reader', body);
    expect(updated.status).toBe(200);
    expect(((await updated.json()) as ReaderRecord).tool_ids).toEqual(['tarot']);

    expect((await send('DELETE', 'readers/flows-reader')).status).toBe(204);
    const audit = await db().select().from(auditLog).where(eq(auditLog.entityId, 'flows-reader'));
    expect(audit.map((r) => [r.action, r.actorEmail])).toEqual([
      ['create', 'owner@example.vn'],
      ['update', 'owner@example.vn'],
      ['delete', 'owner@example.vn'],
    ]);
  });
});

describe('/api/admin/packages trên Worker đã build (T4.10)', () => {
  it("tạo → sửa (bỏ chọn Reader) → xoá: 201, 200, 204; id='new' → 400; bật hiện khi thiếu → 400 có fields", async () => {
    const reserved = await send('POST', 'packages', {
      id: 'new',
      category_id: 'su-menh-linh-hon',
      name: { vi: 'Mới' },
      method: 'other',
    });
    expect(reserved.status).toBe(400);
    expect(((await reserved.json()) as ApiErrorBody).error.fields?.[0]).toMatchObject({
      path: 'id',
      code: 'invalid_format',
    });

    const created = await send('POST', 'packages', {
      id: 'flows-goi',
      category_id: 'su-menh-linh-hon',
      name: { vi: 'Gói thử' },
      method: 'other',
      offerings: [{ reader_id: 'meo', is_active: true }],
    });
    expect(created.status).toBe(201);
    expect(created.headers.get('Cache-Control')).toBe('no-store');
    const record = (await created.json()) as PackageRecord;
    expect(record).toMatchObject({
      is_active: false,
      turnaround_days_min: 3,
      turnaround_days_max: 5,
    });

    const body = {
      category_id: 'su-menh-linh-hon',
      name: { vi: 'Gói đã sửa' },
      method: 'other',
      price_vnd: 120000,
      deliverables: ['pdf'],
      turnaround_days_min: 3,
      turnaround_days_max: 5,
      offerings: [{ reader_id: 'meo', is_active: false }],
      is_active: false,
      expected_updated_at: record.updated_at,
    };
    const incomplete = await send('PUT', 'packages/flows-goi', { ...body, is_active: true });
    expect(incomplete.status).toBe(400);
    const error = ((await incomplete.json()) as ApiErrorBody).error;
    expect(error.fields?.map((f) => f.path)).toEqual(['summary.vi', 'description.vi']);

    const updated = await send('PUT', 'packages/flows-goi', body);
    expect(updated.status).toBe(200);
    expect(((await updated.json()) as PackageRecord).offerings).toEqual([
      { reader_id: 'meo', display_name: 'Mèo', is_active: false },
    ]);

    expect((await send('DELETE', 'packages/flows-goi')).status).toBe(204);
    const audit = await db().select().from(auditLog).where(eq(auditLog.entityId, 'flows-goi'));
    expect(audit.map((r) => [r.action, r.actorEmail])).toEqual([
      ['create', 'owner@example.vn'],
      ['update', 'owner@example.vn'],
      ['delete', 'owner@example.vn'],
    ]);
  });
});

describe('/api/admin/sort-order/{collection} trên Worker đã build (T4.11)', () => {
  it('đảo thứ tự dòng chảy → 200 không cần expected_updated_at; collection media → 404', async () => {
    const current = await db()
      .select({ id: lineages.id })
      .from(lineages)
      .orderBy(asc(lineages.sortOrder), asc(lineages.id));
    const ids = current.map((r) => r.id).reverse();
    const res = await send('PUT', 'sort-order/lineages', { ids });
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ ids });

    const rows = await db()
      .select({ id: lineages.id, sortOrder: lineages.sortOrder })
      .from(lineages)
      .orderBy(asc(lineages.sortOrder));
    expect(rows).toEqual(ids.map((id, i) => ({ id, sortOrder: i })));
    const audit = await db()
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.entityType, 'lineage'), eq(auditLog.afterJson, '{"sort_order":0}')));
    expect(audit.map((r) => [r.entityId, r.action, r.actorEmail])).toEqual([
      [ids[0], 'update', 'owner@example.vn'],
    ]);

    const unknown = await send('PUT', 'sort-order/media', { ids: [] });
    expect(unknown.status).toBe(404);
    expect(((await unknown.json()) as ApiErrorBody).error.code).toBe('NOT_FOUND');
  });
});

describe('/api/admin/draw-guides/{method} và /api/admin/site-content/{key} trên Worker đã build (T4.12)', () => {
  it('sửa hướng dẫn Kinh Dịch → 200; slug quản trị kinh-dich → 404; không có POST hay DELETE', async () => {
    const row = await db().select().from(drawGuides).where(eq(drawGuides.method, 'i_ching')).get();
    const body = {
      title: { vi: 'Kinh Dịch' },
      author: 'Mèo',
      option_reader_draws: { vi: 'Mèo gieo quẻ cho bạn.' },
      infographic_ids: [],
      expected_updated_at: row?.updatedAt,
    };
    const res = await send('PUT', 'draw-guides/i_ching', body);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(((await res.json()) as DrawGuideRecord).author).toBe('Mèo');

    const adminSlug = await send('PUT', 'draw-guides/kinh-dich', body);
    expect(adminSlug.status).toBe(404);
    expect(((await adminSlug.json()) as ApiErrorBody).error.code).toBe('NOT_FOUND');

    for (const method of ['POST', 'DELETE']) {
      const other = await send(method, 'draw-guides/i_ching', method === 'POST' ? body : undefined);
      expect(other.status).toBeGreaterThanOrEqual(400);
    }
    expect(await db().select().from(drawGuides)).toHaveLength(3);

    const audit = await db()
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.entityType, 'draw_guide'), eq(auditLog.entityId, 'i_ching')));
    expect(audit.map((r) => [r.action, r.actorEmail])).toEqual([['update', 'owner@example.vn']]);
  });

  it('sửa khoá mission → 200, để trống → 200 value null; khoá lạ → 404; không có POST hay DELETE', async () => {
    const row = await db().select().from(siteContent).where(eq(siteContent.key, 'mission')).get();
    const saved = await send('PUT', 'site-content/mission', {
      value: { vi: 'Mục đích phục vụ' },
      expected_updated_at: row?.updatedAt,
    });
    expect(saved.status).toBe(200);
    const record = (await saved.json()) as SiteContentRecord;
    const cleared = await send('PUT', 'site-content/mission', {
      value: null,
      expected_updated_at: record.updated_at,
    });
    expect(cleared.status).toBe(200);
    expect(((await cleared.json()) as SiteContentRecord).value).toBeNull();

    const unknown = await send('PUT', 'site-content/khong-co', {
      value: null,
      expected_updated_at: record.updated_at,
    });
    expect(unknown.status).toBe(404);
    expect(((await unknown.json()) as ApiErrorBody).error.code).toBe('NOT_FOUND');

    for (const method of ['POST', 'DELETE']) {
      const other = await send(method, 'site-content/mission', method === 'POST' ? {} : undefined);
      expect(other.status).toBeGreaterThanOrEqual(400);
    }
    expect(await db().select().from(siteContent)).toHaveLength(10);
  });
});

describe('/api/admin/site-settings trên Worker đã build (T4.13)', () => {
  it('owner đổi link form → 200 và D1 có link mới; http:// → 400; chỉ có PUT', async () => {
    const row = await db().select().from(siteSettings).where(eq(siteSettings.id, 1)).get();
    const body = {
      booking_form_url: 'https://forms.gle/flows',
      fanpage_url: null,
      messenger_url: null,
      contact_email: null,
      expected_updated_at: row?.updatedAt,
    };
    const saved = await send('PUT', 'site-settings', body);
    expect(saved.status).toBe(200);
    expect(saved.headers.get('Cache-Control')).toBe('no-store');
    const record = (await saved.json()) as SiteSettingsRecord;
    expect(record.booking_form_url).toBe('https://forms.gle/flows');
    const after = await db().select().from(siteSettings).where(eq(siteSettings.id, 1)).get();
    expect(after?.bookingFormUrl).toBe('https://forms.gle/flows');

    const bad = await send('PUT', 'site-settings', {
      ...body,
      booking_form_url: 'http://forms.gle/x',
      expected_updated_at: record.updated_at,
    });
    expect(bad.status).toBe(400);

    for (const method of ['POST', 'DELETE']) {
      const other = await send(method, 'site-settings', method === 'POST' ? {} : undefined);
      expect(other.status).toBeGreaterThanOrEqual(400);
    }
  });
});

describe('/api/admin/blessings trên Worker đã build (T4.14)', () => {
  it('thêm → tắt cái đang bật cuối cùng 409 → thêm cái thứ hai → tắt 200 → xoá 204; không có GET', async () => {
    await db().delete(blessings);
    const first = await send('POST', 'blessings', { text: { vi: 'Thông điệp thử' } });
    expect(first.status).toBe(201);
    expect(first.headers.get('Cache-Control')).toBe('no-store');
    const a = (await first.json()) as BlessingAdminItem;
    expect(a).toMatchObject({ text: { vi: 'Thông điệp thử' }, is_active: true });

    const off = { text: a.text, is_active: false, expected_updated_at: a.updated_at };
    const last = await send('PUT', `blessings/${a.id}`, off);
    expect(last.status).toBe(409);
    expect(((await last.json()) as ApiErrorBody).error.code).toBe('LAST_ACTIVE_BLESSING');
    expect((await send('DELETE', `blessings/${a.id}`)).status).toBe(409);

    expect((await send('POST', 'blessings', { text: { vi: 'Cái thứ hai' } })).status).toBe(201);
    const disabled = await send('PUT', `blessings/${a.id}`, off);
    expect(disabled.status).toBe(200);
    expect(((await disabled.json()) as BlessingAdminItem).is_active).toBe(false);
    expect((await send('DELETE', `blessings/${a.id}`)).status).toBe(204);
    expect((await send('DELETE', 'blessings/abc')).status).toBe(404);
    expect((await send('GET', 'blessings')).status).toBeGreaterThanOrEqual(400);

    const audit = await db()
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.entityType, 'blessing'), eq(auditLog.entityId, String(a.id))))
      .orderBy(asc(auditLog.id));
    expect(audit.map((r) => [r.action, r.actorEmail])).toEqual([
      ['create', 'owner@example.vn'],
      ['update', 'owner@example.vn'],
      ['delete', 'owner@example.vn'],
    ]);
  });
});
