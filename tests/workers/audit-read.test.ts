// Đọc audit_log có lọc, phân trang, nhãn thực thể và lần lưu cuối (T4.5).
import { beforeEach, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { auditLog, blessings } from '../../src/server/db/schema';
import {
  existingEntityIds,
  lastSaved,
  listAuditActors,
  referenceLabels,
} from '../../src/server/modules/audit/repository';
import { listAuditLog } from '../../src/server/modules/audit/service';
import { addActiveReader, addAdminUser, addMedia, countingDb, db } from './fixtures';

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
          actorEmail: r.actor ?? 'a@example.vn',
          action: r.action ?? 'update',
          entityType: r.type ?? 'topic',
          entityId: r.id ?? 't1',
          beforeJson: r.before === undefined ? null : JSON.stringify(r.before),
          afterJson: r.after === undefined ? null : JSON.stringify(r.after),
        })),
      );
  }
}

beforeEach(async () => {
  await db().delete(auditLog);
});

describe('listAuditLog', () => {
  it('trang 2 cỡ 30 của 35 dòng có 5 dòng, mới nhất trước', async () => {
    await seed(
      Array.from({ length: 35 }, (_, i) => ({
        at: `2026-12-01T00:${String(i).padStart(2, '0')}:00.000Z`,
        id: `t${i}`,
      })),
    );
    const page = await listAuditLog(db(), { page: 2, pageSize: 30 });
    expect(page.total).toBe(35);
    expect(page.items).toHaveLength(5);
    expect(page.items.map((r) => r.entityId)).toEqual(['t4', 't3', 't2', 't1', 't0']);
  });

  it('cùng occurred_at thì id lớn hơn trước', async () => {
    await seed([
      { at: '2026-12-01T00:00:00.000Z', id: 'first' },
      { at: '2026-12-01T00:00:00.000Z', id: 'second' },
    ]);
    const page = await listAuditLog(db(), { page: 1, pageSize: 30 });
    expect(page.items.map((r) => r.entityId)).toEqual(['second', 'first']);
  });

  it('lọc theo loại, người làm, thao tác', async () => {
    await seed([
      { at: '2026-12-01T00:00:01.000Z', type: 'reader', id: 'r1', actor: 'x@example.vn' },
      { at: '2026-12-01T00:00:02.000Z', type: 'topic', action: 'create' },
      { at: '2026-12-01T00:00:03.000Z', type: 'reader', id: 'r2', action: 'delete' },
    ]);
    const base = { page: 1, pageSize: 30 };
    const byType = await listAuditLog(db(), { ...base, entityType: 'reader' });
    expect(byType.items.map((r) => r.entityType)).toEqual(['reader', 'reader']);
    expect(byType.total).toBe(2);
    expect((await listAuditLog(db(), { ...base, actorEmail: 'x@example.vn' })).total).toBe(1);
    expect((await listAuditLog(db(), { ...base, action: 'create' })).total).toBe(1);
  });

  it('người làm đã bị xoá thì actorDisplayName null, còn người có tài khoản có tên', async () => {
    await addAdminUser({ email: 'owner-t45@example.vn', displayName: 'Chủ dự án', role: 'owner' });
    await seed([
      { at: '2026-12-01T00:00:01.000Z', actor: 'gone@example.vn' },
      { at: '2026-12-01T00:00:02.000Z', actor: 'OWNER-T45@example.vn' },
    ]);
    const { items } = await listAuditLog(db(), { page: 1, pageSize: 30 });
    expect(items[0]).toMatchObject({
      actorEmail: 'OWNER-T45@example.vn',
      actorDisplayName: 'Chủ dự án',
    });
    expect(items[1]).toMatchObject({ actorEmail: 'gone@example.vn', actorDisplayName: null });
  });

  it('Reader đã xoá: entityExists false, nhãn từ before; Reader còn: true', async () => {
    await addActiveReader({ id: 'r-live' });
    await seed([
      {
        at: '2026-12-01T00:00:01.000Z',
        type: 'reader',
        id: 'r-gone',
        action: 'delete',
        before: { display_name: 'Đã xoá' },
      },
      {
        at: '2026-12-01T00:00:02.000Z',
        type: 'reader',
        id: 'r-live',
        after: { display_name: 'Còn' },
      },
      { at: '2026-12-01T00:00:03.000Z', type: 'site_settings', id: '1', after: { a: 1 } },
      { at: '2026-12-01T00:00:04.000Z', type: 'topic', id: 'no-name' },
    ]);
    const { items } = await listAuditLog(db(), { page: 1, pageSize: 30 });
    const byId = Object.fromEntries(items.map((r) => [r.entityId, r]));
    expect(byId['r-gone']).toMatchObject({ entityExists: false, entityLabel: 'Đã xoá' });
    expect(byId['r-gone']?.before).toEqual({ display_name: 'Đã xoá' });
    expect(byId['r-live']).toMatchObject({ entityExists: true, entityLabel: 'Còn' });
    expect(byId['1']).toMatchObject({ entityExists: true, entityLabel: 'Cài đặt chung' });
    expect(byId['no-name']).toMatchObject({ entityExists: false, entityLabel: 'no-name' });
  });

  it('số câu lệnh không tăng theo số dòng', async () => {
    await seed(
      Array.from({ length: 25 }, (_, i) => ({
        at: `2026-12-01T00:${String(i).padStart(2, '0')}:00.000Z`,
        type: (['reader', 'topic', 'package'] as const)[i % 3],
        id: `x${i}`,
        after: { name: { vi: 'N' } },
      })),
    );
    const { db: counted, counts } = countingDb();
    await listAuditLog(counted, { page: 1, pageSize: 30 });
    expect(counts.batch).toBeLessThanOrEqual(2);
    expect(counts.direct).toBe(0);
  });
});

describe('bộ lọc người làm không phân biệt hoa thường', () => {
  it('lọc email thường khớp dòng lưu bằng chữ hoa, total đếm cả hai', async () => {
    await seed([
      { at: '2026-12-01T00:00:01.000Z', actor: 'OWNER-T45@example.vn' },
      { at: '2026-12-01T00:00:02.000Z', actor: 'owner-t45@example.vn' },
      { at: '2026-12-01T00:00:03.000Z', actor: 'other@example.vn' },
    ]);
    const page = await listAuditLog(db(), {
      page: 1,
      pageSize: 30,
      actorEmail: 'owner-t45@example.vn',
    });
    expect(page.total).toBe(2);
    expect(page.items).toHaveLength(2);
  });

  it('listAuditActors gộp hai kiểu viết hoa của cùng một email', async () => {
    await seed([
      { at: '2026-12-01T00:00:01.000Z', actor: 'Dup-T45@example.vn' },
      { at: '2026-12-01T00:00:02.000Z', actor: 'dup-t45@example.vn' },
    ]);
    const actors = await listAuditActors(db());
    expect(actors.filter((a) => a.email.toLowerCase() === 'dup-t45@example.vn')).toHaveLength(1);
  });

  it('listAuditActors: email đại diện viết thường; tên lấy từ admin_users, người đã xoá thì null', async () => {
    await addAdminUser({ email: 'Named-T45@example.vn', displayName: 'Có tên', role: 'owner' });
    await seed([
      { at: '2026-12-01T00:00:01.000Z', actor: 'NAMED-T45@example.vn' },
      { at: '2026-12-01T00:00:02.000Z', actor: 'Gone-T45@example.vn' },
    ]);
    const actors = await listAuditActors(db());
    expect(actors.find((a) => a.email === 'named-t45@example.vn')).toEqual({
      email: 'named-t45@example.vn',
      displayName: 'Có tên',
    });
    expect(actors.find((a) => a.email === 'gone-t45@example.vn')).toEqual({
      email: 'gone-t45@example.vn',
      displayName: null,
    });
  });
});

describe('lastSaved', () => {
  it('trả dòng mới nhất của đúng thực thể', async () => {
    await addAdminUser({ email: 'ls-t45@example.vn', displayName: 'Người lưu', role: 'owner' });
    await seed([
      { at: '2026-12-01T00:00:01.000Z', type: 'reader', id: 'r1', actor: 'ls-t45@example.vn' },
      { at: '2026-12-01T00:00:05.000Z', type: 'reader', id: 'r2' },
      { at: '2026-12-01T00:00:03.000Z', type: 'reader', id: 'r1', actor: 'ls-t45@example.vn' },
    ]);
    expect(await lastSaved(db(), 'reader', 'r1')).toEqual({
      at: '2026-12-01T00:00:03.000Z',
      actor_email: 'ls-t45@example.vn',
      actor_display_name: 'Người lưu',
    });
  });

  it('chưa có dòng thì null; người làm đã xoá thì tên null', async () => {
    expect(await lastSaved(db(), 'reader', 'none')).toBeNull();
    await seed([
      { at: '2026-12-01T00:00:01.000Z', type: 'package', id: 'p1', actor: 'gone@example.vn' },
    ]);
    expect(await lastSaved(db(), 'package', 'p1')).toEqual({
      at: '2026-12-01T00:00:01.000Z',
      actor_email: 'gone@example.vn',
      actor_display_name: null,
    });
  });
});

describe('listAuditActors', () => {
  it('gồm cả email không còn trong admin_users, không trùng', async () => {
    await addAdminUser({ email: 'act-t45@example.vn', displayName: 'Có tên', role: 'owner' });
    await seed([
      { at: '2026-12-01T00:00:01.000Z', actor: 'act-t45@example.vn' },
      { at: '2026-12-01T00:00:02.000Z', actor: 'act-t45@example.vn' },
      { at: '2026-12-01T00:00:03.000Z', actor: 'gone@example.vn' },
    ]);
    const actors = await listAuditActors(db());
    expect(actors).toHaveLength(2);
    expect(actors).toContainEqual({ email: 'act-t45@example.vn', displayName: 'Có tên' });
    expect(actors).toContainEqual({ email: 'gone@example.vn', displayName: null });
  });
});

describe('tra nhiều id qua nhiều lô (D1 nhận tối đa 100 tham số mỗi lệnh)', () => {
  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => String(from + i));

  it('existingEntityIds: id còn và id đã xoá ở cả lô đầu và lô sau đều đúng', async () => {
    await db().delete(blessings);
    await db().run(
      sql`insert into blessings (id, text) values
          (5, json_object('vi', 'năm')), (120, json_object('vi', 'một trăm hai mươi')),
          (140, json_object('vi', 'một trăm bốn mươi'))`,
    );
    const wanted = new Map([
      ['blessing' as const, new Set(range(1, 150))],
      ['reader' as const, new Set(['meo', 'da-xoa'])],
    ]);
    const found = await existingEntityIds(db(), wanted);
    expect(found.get('blessing')).toEqual(new Set(['5', '120', '140']));
    expect(found.get('reader')).toEqual(new Set(['meo']));
  });

  it('referenceLabels: tên của mục còn ở cả hai lô, mục đã xoá không có', async () => {
    const mediaIds = range(1, 130).map((i) => `khong-co-${i}`);
    const kept = [await addMedia('image'), await addMedia('audio')];
    await db().run(sql`update media set original_filename = 'anh.webp' where id = ${kept[0]}`);
    const wanted = {
      reader: new Set(['meo', 'da-xoa']),
      tool: new Set<string>(),
      lineage: new Set(['greek']),
      category: new Set<string>(),
      media: new Set([kept[0]!, ...mediaIds, kept[1]!]),
    };
    const labels = await referenceLabels(db(), wanted);
    expect(labels.reader).toEqual(new Map([['meo', 'Mèo']]));
    expect(labels.lineage.get('greek')).toBeTruthy();
    // Không có tên file gốc thì dùng id.
    expect(labels.media).toEqual(
      new Map([
        [kept[0], 'anh.webp'],
        [kept[1], kept[1]],
      ]),
    );
  });
});
