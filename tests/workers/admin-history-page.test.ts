// Dữ liệu trang Nhật ký thay đổi (T5.18, PG-23, CMP-79): đọc `?entity_type`, `?actor_email`, `?action`,
// `?before`, `?page` phía server (giá trị lạ → không lọc, số trang có trần, mốc sai dạng → khung mới
// nhất), nhóm theo ngày giờ Việt Nam, "Xem thêm" giữ bộ lọc, ở trần số trang "Xem các thay đổi cũ hơn"
// mở khung mới từ dòng cuối (keyset), bộ lọc người làm có cả người đã bị xoá, link tới mục (null khi
// mục đã xoá hoặc Cài đặt chung với tài khoản không sửa được), tên trường và giá trị dễ đọc, giá trị Cài
// đặt chung không bao giờ tới Reader.
import { sql } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  auditEntityHref,
  loadHistoryPage,
  parseHistoryQuery,
  type HistoryQuery,
} from '../../src/server/admin/history';
import { adminUsers, auditLog } from '../../src/server/db/schema';
import type { AuditRow } from '../../src/server/modules/audit/service';
import type { AdminUser } from '../../src/shared/api-types';
import { LIMITS } from '../../src/shared/limits';
import { addAdminUser, addMedia, db, snapshotDb } from './fixtures';

const OWNER: AdminUser = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ dự án',
  role: 'owner',
  readerId: null,
};
const MEO: AdminUser = {
  ...OWNER,
  id: 2,
  email: 'meo@example.vn',
  role: 'reader',
  readerId: 'meo',
};

const NOW = new Date('2026-12-02T05:00:00.000Z'); // 12:00 ngày 02/12/2026 giờ Việt Nam
const ALL: HistoryQuery = {
  entityType: null,
  actorEmail: null,
  action: null,
  before: null,
  page: 1,
};
const query = (search: string) => parseHistoryQuery(new URLSearchParams(search));

type Seed = {
  at: string;
  actor?: string;
  action?: 'create' | 'update' | 'delete';
  type?: (typeof auditLog.$inferInsert)['entityType'];
  id?: string;
  before?: unknown;
  after?: unknown;
};

async function seed(rows: Seed[]): Promise<void> {
  for (let i = 0; i < rows.length; i += 10) {
    await db()
      .insert(auditLog)
      .values(
        rows.slice(i, i + 10).map((r) => ({
          occurredAt: r.at,
          actorEmail: r.actor ?? OWNER.email,
          action: r.action ?? 'update',
          entityType: r.type ?? 'topic',
          entityId: r.id ?? 't1',
          beforeJson: r.before === undefined ? null : JSON.stringify(r.before),
          afterJson: r.after === undefined ? null : JSON.stringify(r.after),
        })),
      );
  }
}

const auditRow = (patch: Partial<AuditRow>): AuditRow => ({
  id: 1,
  occurredAt: '2026-12-01T00:00:00.000Z',
  action: 'update',
  entityType: 'reader',
  entityId: 'meo',
  actorEmail: OWNER.email,
  actorDisplayName: 'Chủ dự án',
  entityLabel: 'Mèo',
  entityExists: true,
  before: null,
  after: null,
  ...patch,
});

describe('parseHistoryQuery', () => {
  it('không có tham số → không lọc, trang 1', () => {
    expect(query('')).toEqual(ALL);
  });

  it('đọc đúng ba bộ lọc và số trang', () => {
    expect(query('entity_type=reader&actor_email=meo%40example.vn&action=delete&page=3')).toEqual({
      entityType: 'reader',
      actorEmail: 'meo@example.vn',
      action: 'delete',
      before: null,
      page: 3,
    });
  });

  it('before: mốc `<occurred_at>_<id>` đúng dạng; sai dạng → bỏ qua', () => {
    expect(query('before=2026-12-01T00%3A00%3A00.000Z_42').before).toEqual({
      occurredAt: '2026-12-01T00:00:00.000Z',
      id: 42,
    });
    for (const bad of [
      // Giờ thiếu phần nghìn giây so sai thứ tự với giá trị lưu `…SS.sssZ` khi so dạng chữ
      // ('…00Z' > '…00.500Z'): chỉ nhận đúng dạng của cột occurred_at.
      '2026-12-01T00:00:00Z_7',
      '2026-12-01T00:00:00.5Z_7',
      '2026-12-01T00:00:00.50Z_7',
      '',
      '42',
      '2026-12-01T00:00:00.000Z',
      '2026-12-01T00:00:00.000Z_0',
      '2026-12-01T00:00:00.000Z_-1',
      '2026-12-01T00:00:00.000Z_1.5',
      '2026-13-45T99:00:00.000Z_1',
      "2026-12-01T00:00:00.000Z_1' OR 1=1",
      '2026-12-01 00:00:00_1',
    ]) {
      expect(query(`before=${encodeURIComponent(bad)}`).before).toBeNull();
    }
  });

  it('giá trị lạ → không lọc (viết hoa, rỗng, khoá của object, có dấu cách)', () => {
    for (const bad of ['READER', '', 'toString', '__proto__', 'reader ', 'admin_users']) {
      expect(query(`entity_type=${encodeURIComponent(bad)}`).entityType).toBeNull();
    }
    for (const bad of ['CREATE', '', 'constructor', 'restore']) {
      expect(query(`action=${encodeURIComponent(bad)}`).action).toBeNull();
    }
    expect(query('actor_email=').actorEmail).toBeNull();
    expect(query(`actor_email=${'a'.repeat(400)}%40x.vn`).actorEmail).toBeNull();
  });

  it('page không phải số nguyên dương → 1; quá lớn → trần', () => {
    for (const bad of ['abc', '0', '-1', '2.5', ' 2', '', '1e3', '+2']) {
      expect(query(`page=${encodeURIComponent(bad)}`).page).toBe(1);
    }
    expect(query(`page=${LIMITS.historyMaxPages + 1}`).page).toBe(LIMITS.historyMaxPages);
    expect(query('page=999999999999999999999999').page).toBe(LIMITS.historyMaxPages);
  });
});

describe('auditEntityHref', () => {
  it('Reader còn → trang sửa; Reader đã xoá → null', () => {
    expect(auditEntityHref(auditRow({}), OWNER)).toBe('/admin/readers/meo');
    expect(auditEntityHref(auditRow({ entityExists: false }), OWNER)).toBeNull();
  });

  it('site_settings: viewer reader → null, owner → /admin/settings', () => {
    const row = auditRow({ entityType: 'site_settings', entityId: '1' });
    expect(auditEntityHref(row, MEO)).toBeNull();
    expect(auditEntityHref(row, OWNER)).toBe('/admin/settings');
  });

  it('hướng dẫn theo GUIDE_ANCHORS, nội dung chung theo khoá, các loại khác theo trang danh sách', () => {
    const href = (entityType: AuditRow['entityType'], entityId: string) =>
      auditEntityHref(auditRow({ entityType, entityId }), MEO);
    expect(href('draw_guide', 'astrology')).toBe('/admin/guides/ban-do-sao');
    expect(href('draw_guide', 'la')).toBe('/admin/guides');
    expect(href('site_content', 'mission')).toBe('/admin/content/mission');
    expect(href('site_content', 'la')).toBe('/admin/content');
    expect(href('package', 'tarot-basic')).toBe('/admin/packages/tarot-basic');
    expect(href('lineage', 'greek')).toBe('/admin/catalog#dong-chay');
    expect(href('tool', 'rider')).toBe('/admin/catalog#cong-cu');
    expect(href('category', 'tarot')).toBe('/admin/catalog#nhom-dich-vu');
    expect(href('topic', 'gia-dinh')).toBe('/admin/topics');
    expect(href('blessing', '7')).toBe('/admin/blessings');
    expect(href('media', 'f1')).toBe('/admin/media');
  });
});

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
  await db().delete(auditLog);
  await db().delete(adminUsers);
});

describe('loadHistoryPage (PG-23)', () => {
  it('nhóm theo ngày giờ Việt Nam: 2026-12-01T17:30:00Z nằm dưới 02/12/2026 (Hôm nay), giờ 00:30', async () => {
    await seed([
      { at: '2026-12-01T17:30:00.000Z', id: 'a' },
      { at: '2026-12-01T16:59:00.000Z', id: 'b' },
      { at: '2026-11-29T03:00:00.000Z', id: 'c' },
    ]);
    const view = await loadHistoryPage(db(), OWNER, ALL, NOW);
    expect(view.days.map((d) => d.label)).toEqual([
      'Hôm nay, 02/12/2026',
      'Hôm qua, 01/12/2026',
      '29/11/2026',
    ]);
    expect(view.days[0]?.items.map((r) => [r.time, r.iso])).toEqual([
      ['00:30', '2026-12-01T17:30:00.000Z'],
    ]);
    expect(view.days[1]?.items[0]?.time).toBe('23:59');
    expect(view.total).toBe(3);
  });

  it('"Xem thêm" giữ entity_type, actor_email, action và nhảy tới dòng đầu tiên mới hiện', async () => {
    await addAdminUser({ email: MEO.email, displayName: 'Mèo', role: 'reader' });
    await seed(
      Array.from({ length: 35 }, (_, i) => ({
        at: `2026-12-01T00:${String(i).padStart(2, '0')}:00.000Z`,
        type: 'reader' as const,
        id: 'meo',
        actor: MEO.email,
      })),
    );
    await seed([{ at: '2026-12-01T01:00:00.000Z', type: 'topic' }]);
    const view = await loadHistoryPage(
      db(),
      OWNER,
      query('entity_type=reader&actor_email=MEO%40example.vn&action=update'),
      NOW,
    );
    expect(view.filters).toEqual({ entityType: 'reader', actorEmail: MEO.email, action: 'update' });
    expect(view.total).toBe(35);
    expect(view.shown).toBe(30);
    const rows = view.days.flatMap((d) => d.items);
    expect(rows).toHaveLength(30);
    const { id: nextId } = (
      await db()
        .select({ id: auditLog.id })
        .from(auditLog)
        .where(sql`${auditLog.occurredAt} = '2026-12-01T00:04:00.000Z'`)
    )[0]!;
    expect(view.moreHref).toBe(
      `/admin/history?entity_type=reader&actor_email=meo%40example.vn&action=update&page=2#log-${nextId}`,
    );

    const page2 = await loadHistoryPage(
      db(),
      OWNER,
      { ...view.filters, before: null, page: 2 },
      NOW,
    );
    expect(page2.shown).toBe(35);
    expect(page2.moreHref).toBeNull();
  });

  it('bộ lọc người làm có cả người đã bị xoá khỏi admin_users (chỉ có email); email lạ → không lọc', async () => {
    await addAdminUser({ email: MEO.email, displayName: 'Mèo', role: 'reader' });
    await seed([
      { at: '2026-12-01T00:00:01.000Z', actor: MEO.email },
      { at: '2026-12-01T00:00:02.000Z', actor: 'da-xoa@example.vn' },
    ]);
    const view = await loadHistoryPage(db(), OWNER, ALL, NOW);
    expect(view.actors).toEqual([
      { email: 'da-xoa@example.vn', label: 'da-xoa@example.vn' },
      { email: MEO.email, label: 'Mèo' },
    ]);
    const gone = await loadHistoryPage(
      db(),
      OWNER,
      { ...ALL, actorEmail: 'da-xoa@example.vn' },
      NOW,
    );
    expect(gone.total).toBe(1);
    expect(gone.days[0]?.items[0]).toMatchObject({
      actorEmail: 'da-xoa@example.vn',
      actorName: null,
    });
    const unknown = await loadHistoryPage(
      db(),
      OWNER,
      { ...ALL, actorEmail: 'la@example.vn' },
      NOW,
    );
    expect(unknown.filters.actorEmail).toBeNull();
    expect(unknown.total).toBe(2);
  });

  it('dòng (Reader meo có sẵn trong seed): thao tác, loại, tên mục, link, "(đã xoá)", các trường đổi có nhãn, bỏ updated_at', async () => {
    await seed([
      {
        at: '2026-12-01T00:00:01.000Z',
        type: 'reader',
        id: 'meo',
        before: { display_name: 'Mèo', short_bio: { vi: 'Cũ' }, updated_at: 'x' },
        after: { display_name: 'Mèo', short_bio: { vi: 'Mới' }, updated_at: 'y' },
      },
      {
        at: '2026-12-01T00:00:02.000Z',
        action: 'delete',
        type: 'reader',
        id: 'da-xoa',
        before: { display_name: 'Jane' },
      },
    ]);
    const view = await loadHistoryPage(db(), MEO, ALL, NOW);
    const [deleted, updated] = view.days.flatMap((d) => d.items);
    expect(updated).toMatchObject({
      action: 'update',
      entityType: 'reader',
      entityLabel: 'Mèo',
      href: '/admin/readers/meo',
      gone: false,
      changes: [{ label: 'Mô tả ngắn', before: 'Cũ', after: 'Mới' }],
      ownerOnly: false,
    });
    expect(deleted).toMatchObject({
      action: 'delete',
      entityLabel: 'Jane',
      href: null,
      gone: true,
      changes: [{ label: 'Tên hiển thị', before: 'Jane', after: null }],
    });
  });

  it('Cài đặt chung: Reader không nhận giá trị trước/sau (không có trong dữ liệu trang), chủ dự án thì có', async () => {
    const url = 'https://forms.gle/bi-mat-chi-chu-du-an';
    await seed([
      {
        at: '2026-12-01T00:00:01.000Z',
        type: 'site_settings',
        id: '1',
        before: { booking_form_url: 'https://forms.gle/cu' },
        after: { booking_form_url: url },
      },
    ]);
    const reader = await loadHistoryPage(db(), MEO, ALL, NOW);
    const row = reader.days[0]?.items[0];
    expect(row).toMatchObject({
      entityType: 'site_settings',
      entityLabel: 'Cài đặt chung',
      href: null,
      changes: [],
      ownerOnly: true,
    });
    expect(JSON.stringify(reader)).not.toContain('forms.gle');

    const owner = await loadHistoryPage(db(), OWNER, ALL, NOW);
    expect(owner.days[0]?.items[0]).toMatchObject({
      href: '/admin/settings',
      ownerOnly: false,
      changes: [{ label: 'Link form đặt lịch', before: 'https://forms.gle/cu', after: url }],
    });
  });

  it('log trống: hasAny false; có dòng nhưng bộ lọc không khớp: hasAny true, total 0', async () => {
    expect(await loadHistoryPage(db(), OWNER, ALL, NOW)).toMatchObject({
      hasAny: false,
      total: 0,
      days: [],
    });
    await seed([{ at: '2026-12-01T00:00:01.000Z' }]);
    expect(await loadHistoryPage(db(), OWNER, { ...ALL, action: 'delete' }, NOW)).toMatchObject({
      hasAny: true,
      total: 0,
      days: [],
    });
  });

  it(`?page quá lớn: D1 trả nhiều nhất ${LIMITS.historyMaxPages} × ${LIMITS.historyPage} dòng; dòng thứ ${LIMITS.historyMaxPages * LIMITS.historyPage + 1} trở đi tới được qua "Xem các thay đổi cũ hơn" (cùng occurred_at, không trùng, không sót)`, async () => {
    const cap = LIMITS.historyMaxPages * LIMITS.historyPage;
    // Mỗi dòng một thông điệp khác nhau: kiểm cả truy vấn "mục còn tồn tại" với hơn 100 id một loại.
    await db().run(
      sql`with recursive n(i) as (select 1 union all select i + 1 from n where i < ${cap + 5})
          insert into audit_log (occurred_at, actor_email, action, entity_type, entity_id, after_json)
          select '2026-12-01T00:00:00.000Z', ${OWNER.email}, 'create', 'blessing', cast(i as text),
                 json_object('text', json_object('vi', 'Thông điệp ' || i)) from n`,
    );
    const view = await loadHistoryPage(db(), OWNER, query('page=999999'), NOW);
    expect(view.shown).toBe(cap);
    expect(view.total).toBe(cap + 5);
    expect(view.moreHref).toBeNull();
    expect(view.window).toBeNull();
    const firstIds = view.days.flatMap((d) => d.items.map((r) => r.id));
    const lastShown = firstIds.at(-1)!;
    expect(view.olderHref).toBe(`/admin/history?before=2026-12-01T00%3A00%3A00.000Z_${lastShown}`);

    const olderQuery = parseHistoryQuery(new URL(view.olderHref!, 'https://x.vn').searchParams);
    const older = await loadHistoryPage(db(), OWNER, olderQuery, NOW);
    const olderIds = older.days.flatMap((d) => d.items.map((r) => r.id));
    expect(older.total).toBe(5);
    expect(older.shown).toBe(5);
    expect(older.olderHref).toBeNull();
    expect(older.moreHref).toBeNull();
    expect(older.window).toEqual({ since: '01/12/2026 07:00', newestHref: '/admin/history' });

    const all = (await db().select({ id: auditLog.id }).from(auditLog)).map((r) => r.id);
    const seen = [...firstIds, ...olderIds];
    expect(new Set(seen).size).toBe(seen.length);
    expect([...seen].sort((a, b) => a - b)).toEqual([...all].sort((a, b) => a - b));
    // Thứ tự liên tục qua mốc: id giảm dần (cùng occurred_at).
    expect(seen).toEqual([...seen].sort((a, b) => b - a));
  });

  it('khung cũ hơn giữ bộ lọc; "Xem thêm" trong khung giữ cả mốc', async () => {
    await seed(
      Array.from({ length: 40 }, (_, i) => ({
        at: `2026-12-01T00:${String(i).padStart(2, '0')}:00.000Z`,
        type: 'reader' as const,
        id: 'meo',
      })),
    );
    await seed([{ at: '2026-11-30T00:00:00.000Z', type: 'topic' }]);
    const [pivot] = await db()
      .select({ id: auditLog.id })
      .from(auditLog)
      .where(sql`${auditLog.occurredAt} = '2026-12-01T00:39:00.000Z'`);
    const view = await loadHistoryPage(
      db(),
      OWNER,
      query(`entity_type=reader&before=2026-12-01T00%3A39%3A00.000Z_${pivot!.id}`),
      NOW,
    );
    expect(view.total).toBe(39);
    expect(view.shown).toBe(30);
    expect(view.days.flatMap((d) => d.items).every((r) => r.entityType === 'reader')).toBe(true);
    expect(view.moreHref).toMatch(
      new RegExp(
        `^/admin/history\\?entity_type=reader&before=2026-12-01T00%3A39%3A00\\.000Z_${pivot!.id}&page=2#log-\\d+$`,
      ),
    );
    expect(view.window?.newestHref).toBe('/admin/history?entity_type=reader');
  });

  it('giá trị đọc được: Reader nhận gói theo tên (đã xoá có id), file media theo tên, giá', async () => {
    const thumb = await addMedia('image');
    await db().run(
      sql`update media set original_filename = 'meo-dai-dien.webp' where id = ${thumb}`,
    );
    await seed([
      {
        at: '2026-12-01T00:00:01.000Z',
        type: 'package',
        id: 'tarot-basic',
        before: {
          name: { vi: 'Tarot basic' },
          price_vnd: 99000,
          offerings: [{ reader_id: 'meo', is_active: true }],
        },
        after: {
          name: { vi: 'Tarot basic' },
          price_vnd: 120000,
          offerings: [
            { reader_id: 'meo', is_active: true },
            { reader_id: 'jane', is_active: false },
            { reader_id: 'da-xoa', is_active: true },
          ],
        },
      },
      {
        at: '2026-12-01T00:00:02.000Z',
        type: 'reader',
        id: 'meo',
        before: { thumbnail_id: 'media-da-xoa' },
        after: { thumbnail_id: thumb },
      },
    ]);
    const [reader, pkg] = (await loadHistoryPage(db(), OWNER, ALL, NOW)).days.flatMap(
      (d) => d.items,
    );
    expect(pkg?.changes).toEqual([
      { label: 'Giá (đồng)', before: '99.000đ', after: '120.000đ' },
      { label: 'Reader nhận gói', before: 'Mèo', after: 'Mèo\nJane (đang tắt)\nda-xoa (đã xoá)' },
    ]);
    expect(reader?.changes).toEqual([
      {
        label: 'Ảnh đại diện',
        before: 'media-da-xoa (đã xoá)',
        after: 'meo-dai-dien.webp',
      },
    ]);
  });
});
