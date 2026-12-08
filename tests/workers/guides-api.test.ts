// API hướng dẫn trải bài (api-specification.md mục 6.6): chỉ PUT cho ba hướng dẫn tạo sẵn
// (`tarot`, `astrology`, `i_ching`; method khác → 404), thay toàn bộ infographic cùng guard
// `updated_at`. Mọi ghi qua commitWrite (audit + xoá cache, AC chung M4). Lưu xong, trang công khai
// đọc nội dung mới ngay; `option_reader_draws = null` thì hướng dẫn bị ẩn.
import { env } from 'cloudflare:workers';
import { and, asc, count, eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import type { AdminApiContext } from '../../src/server/api/admin-route';
import { handleDrawGuideUpdate } from '../../src/server/api/guides';
import { createDb, type Database } from '../../src/server/db/client';
import { auditLog, drawGuideInfographics, drawGuides, media } from '../../src/server/db/schema';
import { getGuideForEdit, listGuidesForAdmin } from '../../src/server/modules/guides/service';
import { loadGuidesPage } from '../../src/server/pages/guides';
import type {
  AdminUser,
  ApiErrorBody,
  DrawGuideRecord,
  GuideEditView,
} from '../../src/shared/api-types';
import type { GuideMethod } from '../../src/shared/enums';
import { addAdminUser, addMedia, countingDb, db, testCfg } from './fixtures';

const NOW = new Date('2026-12-03T02:00:00.000Z');
const NOW_ISO = NOW.toISOString();
const SITE = 'https://admin.example.test';
const REQUEST_ID = 'req-guides';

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

const update = (method: string | undefined, body: unknown, ctx = harness().ctx) =>
  handleDrawGuideUpdate(
    method,
    new Request(`${SITE}/api/admin/draw-guides/${method}`, {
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

const auditRows = (method: GuideMethod) =>
  db()
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.entityType, 'draw_guide'), eq(auditLog.entityId, method)))
    .orderBy(asc(auditLog.id));

async function auditCount(): Promise<number> {
  const [row] = await db().select({ n: count() }).from(auditLog);
  return row?.n ?? 0;
}

const findGuide = (method: GuideMethod) =>
  db().select().from(drawGuides).where(eq(drawGuides.method, method)).get();

async function infographicIdsOf(method: GuideMethod): Promise<string[]> {
  const rows = await db()
    .select()
    .from(drawGuideInfographics)
    .where(eq(drawGuideInfographics.method, method))
    .orderBy(asc(drawGuideInfographics.sortOrder));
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

async function viewOf(method: GuideMethod): Promise<GuideEditView> {
  return getGuideForEdit(db(), testCfg, method);
}

/** Body PUT đầy đủ dựng từ bản ghi hiện tại (như form gửi lên), ghi đè bằng `patch`. */
function putBody(record: DrawGuideRecord, patch: Record<string, unknown> = {}) {
  return {
    title: record.title,
    author: record.author,
    body: record.body,
    option_reader_draws: record.option_reader_draws,
    option_self_draw: record.option_self_draw,
    infographic_ids: record.infographic_ids,
    expected_updated_at: record.updated_at,
    ...patch,
  };
}

/** Cho hướng dẫn `method` một bộ ảnh infographic ban đầu (không ghi audit_log). */
async function seedInfographics(method: GuideMethod, mediaIds: string[]): Promise<void> {
  await db().delete(drawGuideInfographics).where(eq(drawGuideInfographics.method, method));
  for (const [i, mediaId] of mediaIds.entries()) {
    await db()
      .insert(drawGuideInfographics)
      .values({ method, mediaId, sortOrder: i + 1 });
  }
}

const imageIds = (n: number) => Promise.all(Array.from({ length: n }, () => addMedia('image')));

// D1 dùng chung cho mọi test trong file: mỗi test đọc bản ghi hiện tại trước khi sửa.

describe('PUT /api/admin/draw-guides/{method}', () => {
  it('sửa bản đồ sao (đang trống): ba phần Markdown, người viết, infographic theo thứ tự → 200; một dòng audit; xoá cache; trang công khai hiện ngay', async () => {
    const old = await addMedia('image');
    await seedInfographics('astrology', [old]);
    const before = (await viewOf('astrology')).record;
    expect(before.option_reader_draws).toBeNull();
    const [a, b] = await imageIds(2);

    const { ctx, purge, settle } = harness();
    const res = await update(
      'astrology',
      putBody(before, {
        title: { vi: 'Bản đồ sao', en: 'Birth chart' },
        author: '  UP  ',
        body: { vi: 'Phần **mở đầu**' },
        option_reader_draws: { vi: 'Reader xem bản đồ sao cho bạn.' },
        option_self_draw: { vi: 'Bạn gửi ngày, giờ, nơi sinh.' },
        infographic_ids: [b, a],
      }),
      ctx,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const record = (await res.json()) as DrawGuideRecord;
    expect(record).toEqual({
      method: 'astrology',
      title: { vi: 'Bản đồ sao', en: 'Birth chart' },
      author: 'UP',
      body: { vi: 'Phần **mở đầu**' },
      option_reader_draws: { vi: 'Reader xem bản đồ sao cho bạn.' },
      option_self_draw: { vi: 'Bạn gửi ngày, giờ, nơi sinh.' },
      infographic_ids: [b, a],
      updated_at: NOW_ISO,
    });
    expect(await findGuide('astrology')).toMatchObject({ author: 'UP', updatedAt: NOW_ISO });
    expect(await infographicIdsOf('astrology')).toEqual([b, a]);

    const audit = await auditRows('astrology');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      action: 'update',
      entityType: 'draw_guide',
      actorEmail: OWNER.email,
    });
    expect(JSON.parse(String(audit[0]?.beforeJson))).toEqual(before);
    expect(JSON.parse(String(audit[0]?.afterJson))).toEqual(record);
    await settle();
    expect(purge).toHaveBeenCalledWith(['site-html']);

    const page = await loadGuidesPage(db(), testCfg, 'vi');
    const shown = page.guides.find((g) => g.method === 'astrology');
    expect(shown).toMatchObject({
      anchor: 'ban-do-sao',
      title: 'Bản đồ sao',
      author: 'UP',
      optionReaderDrawsHtml: '<p>Reader xem bản đồ sao cho bạn.</p>\n',
      bodyHtml: '<p>Phần <strong>mở đầu</strong></p>\n',
    });
    expect(shown?.infographics.map((i) => i.url)).toEqual([
      `${testCfg.mediaBaseUrl}/images/${b}.webp`,
      `${testCfg.mediaBaseUrl}/images/${a}.webp`,
    ]);

    // Để trống Cách 1 và bỏ hết ảnh: hướng dẫn bị ẩn trên trang công khai; media không bị xoá.
    const emptied = await update(
      'astrology',
      putBody(record, { option_reader_draws: null, author: '', infographic_ids: [] }),
    );
    expect(emptied.status).toBe(200);
    expect(((await emptied.json()) as DrawGuideRecord).author).toBeNull();
    expect(await infographicIdsOf('astrology')).toEqual([]);
    const after = await loadGuidesPage(db(), testCfg, 'vi');
    expect(after.guides.map((g) => g.method)).not.toContain('astrology');
    expect(await db().select().from(media).where(eq(media.id, a))).toHaveLength(1);
  });

  it.each(['kinh_dich', 'ban-do-sao', 'constructor', undefined])(
    'method %o → 404 NOT_FOUND, không ghi',
    async (method) => {
      const before = (await viewOf('i_ching')).record;
      const res = await expectNoWrite((ctx) => update(method, putBody(before), ctx));
      expect(res.status).toBe(404);
      expect((await errorOf(res)).code).toBe('NOT_FOUND');
    },
  );

  it('i_ching thiếu title → 400 required, không ghi; author 121 ký tự, title 121 ký tự, body 20.001 ký tự → too_long', async () => {
    const before = (await viewOf('i_ching')).record;
    const missing: Record<string, unknown> = putBody(before);
    delete missing.title;
    const res = await expectNoWrite((ctx) => update('i_ching', missing, ctx));
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(pairs(error)).toEqual([{ path: 'title', code: 'required' }]);

    const long = await expectNoWrite((ctx) =>
      update(
        'i_ching',
        putBody(before, {
          title: { vi: 'x'.repeat(121) },
          author: 'x'.repeat(121),
          body: { vi: 'x'.repeat(20001) },
        }),
        ctx,
      ),
    );
    expect(long.status).toBe(400);
    expect(pairs(await errorOf(long))).toEqual([
      { path: 'title.vi', code: 'too_long' },
      { path: 'author', code: 'too_long' },
      { path: 'body.vi', code: 'too_long' },
    ]);
    expect(await findGuide('i_ching')).toMatchObject({ updatedAt: before.updated_at });
  });

  it('infographic_ids: audio → wrong_media_kind; không có → not_found; trùng → duplicate; 21 ảnh → too_long; không ghi', async () => {
    const before = (await viewOf('tarot')).record;
    const [image] = await imageIds(1);
    const audio = await addMedia('audio');
    const wrong = await expectNoWrite((ctx) =>
      update('tarot', putBody(before, { infographic_ids: [image, audio, 'khong-co-media'] }), ctx),
    );
    expect(wrong.status).toBe(400);
    expect(pairs(await errorOf(wrong))).toEqual([
      { path: 'infographic_ids.1', code: 'wrong_media_kind' },
      { path: 'infographic_ids.2', code: 'not_found' },
    ]);

    const duplicate = await expectNoWrite((ctx) =>
      update('tarot', putBody(before, { infographic_ids: [image, image] }), ctx),
    );
    expect(duplicate.status).toBe(400);
    expect(pairs(await errorOf(duplicate))).toEqual([
      { path: 'infographic_ids.1', code: 'duplicate' },
    ]);

    const tooMany = await expectNoWrite(async (ctx) =>
      update('tarot', putBody(before, { infographic_ids: await imageIds(21) }), ctx),
    );
    expect(tooMany.status).toBe(400);
    expect(pairs(await errorOf(tooMany))).toEqual([{ path: 'infographic_ids', code: 'too_long' }]);

    // Đúng 20 ảnh → được.
    const twenty = await imageIds(20);
    const ok = await update('tarot', putBody(before, { infographic_ids: twenty }));
    expect(ok.status).toBe(200);
    expect(await infographicIdsOf('tarot')).toEqual(twenty);
  });

  it('expected_updated_at cũ → 409 STALE_WRITE, DB không đổi; thiếu → 400', async () => {
    const [kept] = await imageIds(1);
    await seedInfographics('i_ching', [kept]);
    const before = (await viewOf('i_ching')).record;
    const rowBefore = await findGuide('i_ching');
    const stale = await expectNoWrite((ctx) =>
      update(
        'i_ching',
        putBody(before, {
          title: { vi: 'Đổi tên' },
          infographic_ids: [],
          expected_updated_at: '2000-01-01T00:00:00.000Z',
        }),
        ctx,
      ),
    );
    expect(stale.status).toBe(409);
    expect((await errorOf(stale)).code).toBe('STALE_WRITE');
    expect(await findGuide('i_ching')).toEqual(rowBefore);
    expect(await infographicIdsOf('i_ching')).toEqual([kept]);

    const missing: Record<string, unknown> = putBody(before);
    delete missing.expected_updated_at;
    const res = await expectNoWrite((ctx) => update('i_ching', missing, ctx));
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res))).toEqual([{ path: 'expected_updated_at', code: 'required' }]);
  });

  it('bản ghi đổi sau khi đọc mà trước khi ghi → 409 STALE_WRITE; infographic không bị thay, không audit', async () => {
    const [kept] = await imageIds(1);
    await seedInfographics('i_ching', [kept]);
    const before = (await viewOf('i_ching')).record;
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .update(drawGuides)
          .set({ updatedAt: '2026-12-03T09:00:00.000Z' })
          .where(eq(drawGuides.method, 'i_ching'));
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const auditBefore = (await auditRows('i_ching')).length;
    const res = await update(
      'i_ching',
      putBody(before, { title: { vi: 'Không được lưu' }, infographic_ids: await imageIds(2) }),
      ctx,
    );
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe('STALE_WRITE');
    expect(await infographicIdsOf('i_ching')).toEqual([kept]);
    expect((await findGuide('i_ching'))?.title).toEqual(before.title);
    expect(await auditRows('i_ching')).toHaveLength(auditBefore);
    expect(purge).not.toHaveBeenCalled();
  });

  it('ảnh bị xoá giữa lúc kiểm tra và lúc ghi → 400 not_found, không ghi gì', async () => {
    // Tự dựng trạng thái ban đầu, không dựa vào ảnh test trước để lại.
    const [kept, gone] = await imageIds(2);
    await seedInfographics('i_ching', [kept]);
    const before = (await viewOf('i_ching')).record;
    const rowBefore = await findGuide('i_ching');
    const real = env.DB;
    const racing = createDb({
      prepare: (query: string) => real.prepare(query),
      batch: async (stmts: D1PreparedStatement[]) => {
        await db()
          .delete(media)
          .where(eq(media.id, gone ?? ''));
        return real.batch(stmts);
      },
    } as unknown as D1Database);
    const { ctx, purge } = harness(racing);
    const auditBefore = await auditCount();
    const res = await update('i_ching', putBody(before, { infographic_ids: [gone] }), ctx);
    expect(res.status).toBe(400);
    expect(pairs(await errorOf(res))).toEqual([{ path: 'infographic_ids.0', code: 'not_found' }]);
    expect(await findGuide('i_ching')).toEqual(rowBefore);
    expect(await infographicIdsOf('i_ching')).toEqual([kept]);
    expect(await auditCount()).toBe(auditBefore);
    expect(purge).not.toHaveBeenCalled();
  });

  it('người dùng reader (Mèo) sửa hướng dẫn Kinh Dịch → 200 (Q-A21, không chặn)', async () => {
    const meo: AdminUser = {
      id: 2,
      email: 'meo@example.vn',
      displayName: 'Mèo',
      role: 'reader',
      readerId: 'meo',
    };
    const before = (await viewOf('i_ching')).record;
    const res = await update(
      'i_ching',
      putBody(before, { option_self_draw: { vi: 'Gieo ba đồng xu sáu lần.' } }),
      harness(db(), meo).ctx,
    );
    expect(res.status).toBe(200);
    expect((await auditRows('i_ching')).at(-1)?.actorEmail).toBe('meo@example.vn');
  });
});

describe('getGuideForEdit', () => {
  it('chưa lưu lần nào → last_saved null; sau khi lưu → bản ghi như PUT trả, ảnh theo thứ tự, last_saved có tên người lưu; một batch đọc', async () => {
    await addAdminUser({ email: OWNER.email, displayName: 'Chủ dự án', role: 'owner' });
    const [first, second] = await imageIds(2);
    await seedInfographics('tarot', [first ?? '', second ?? '']);
    // Hướng dẫn tarot có thể đã được test trước sửa: xoá nhật ký của nó để có trạng thái "chưa lưu".
    await db()
      .delete(auditLog)
      .where(and(eq(auditLog.entityType, 'draw_guide'), eq(auditLog.entityId, 'tarot')));
    const fresh = await viewOf('tarot');
    expect(fresh.last_saved).toBeNull();
    expect(fresh.record.infographic_ids).toEqual([first, second]);
    expect(fresh.infographics.map((m) => m.id)).toEqual([first, second]);

    const res = await update('tarot', putBody(fresh.record, { infographic_ids: [second, first] }));
    expect(res.status).toBe(200);

    const { db: counted, counts } = countingDb();
    const view = await getGuideForEdit(counted, testCfg, 'tarot');
    // Một batch cho bản ghi và ảnh; một truy vấn lần lưu cuối.
    expect(counts).toEqual({ batch: 1, direct: 1 });
    expect(view.record).toEqual((await res.json()) as DrawGuideRecord);
    expect(view.last_saved).toEqual({
      at: NOW_ISO,
      actor_email: OWNER.email,
      actor_display_name: 'Chủ dự án',
    });
    expect(view.infographics.map((m) => m.id)).toEqual([second, first]);
    expect(view.infographics[0]).toEqual({
      id: second,
      url: `${testCfg.mediaBaseUrl}/images/${second}.webp`,
      kind: 'image',
      original_filename: null,
      content_type: 'image/webp',
      size_bytes: 1024,
      width: 800,
      height: 1200,
    });
  });
});

describe('listGuidesForAdmin', () => {
  it('đúng ba hướng dẫn theo thứ tự tarot, astrology, i_ching, kèm infographic_ids; một batch đọc', async () => {
    const [only] = await imageIds(1);
    await seedInfographics('astrology', [only ?? '']);
    const { db: counted, counts } = countingDb();
    const items = await listGuidesForAdmin(counted);
    expect(counts).toEqual({ batch: 1, direct: 0 });
    expect(items.map((g) => g.method)).toEqual(['tarot', 'astrology', 'i_ching']);
    for (const item of items) {
      expect(item).toEqual((await viewOf(item.method)).record);
    }
    expect(items[1]?.infographic_ids).toEqual([only]);
  });
});
