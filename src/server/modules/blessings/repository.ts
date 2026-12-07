// Câu lệnh của thông điệp vũ trụ (database-design.md mục 5.13). `find…`, `activeBlessingIds`,
// `nextBlessingId` chạy một truy vấn đơn; các hàm `…Statement(s)` chỉ dựng câu lệnh cho commitWrite
// hoặc batch đọc.
import { and, asc, count, desc, eq, sql, type SQL } from 'drizzle-orm';
import type { BlessingFilter } from '../../../shared/enums';
import type { Database } from '../../db/client';
import { blessings } from '../../db/schema';
import { log } from '../../lib/logger';

export type BlessingRow = typeof blessings.$inferSelect;
export type { BlessingFilter };

export function findBlessing(db: Database, id: number): Promise<BlessingRow | undefined> {
  return db.select().from(blessings).where(eq(blessings.id, id)).get();
}

/** Id các thông điệp đang bật, tăng dần (dùng `idx_blessings_active`), cho `pickBlessing`. */
export async function activeBlessingIds(db: Database): Promise<number[]> {
  const rows = await db
    .select({ id: blessings.id })
    .from(blessings)
    .where(eq(blessings.isActive, true))
    .orderBy(asc(blessings.id));
  return rows.map((row) => row.id);
}

/** Chữ của thông điệp nếu nó còn đang bật (có thể vừa bị tắt giữa hai lần đọc). */
export async function findActiveBlessingText(
  db: Database,
  id: number,
): Promise<BlessingRow['text'] | undefined> {
  const row = await db
    .select({ text: blessings.text })
    .from(blessings)
    .where(and(eq(blessings.id, id), eq(blessings.isActive, true)))
    .get();
  return row?.text;
}

let warnedSequenceFallback = false;

/**
 * Id cho thông điệp sắp thêm: lớn hơn mọi id từng cấp (`sqlite_sequence` của AUTOINCREMENT), nên
 * không dùng lại id đã xoá. Biết id trước khi ghi để dòng audit cùng batch mang đúng `entity_id`.
 * Nếu D1 không cho đọc `sqlite_sequence` thì lấy `max(id) + 1` (cảnh báo một lần mỗi isolate).
 */
export async function nextBlessingId(db: Database): Promise<number> {
  try {
    const row = await db.get<{ next: number }>(
      sql`select coalesce((select seq from sqlite_sequence where name = 'blessings'), 0) + 1 as next`,
    );
    return Number(row.next);
  } catch (err) {
    if (!warnedSequenceFallback) {
      warnedSequenceFallback = true;
      log('warn', 'blessing_id_sequence_unavailable', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
    const row = await db
      .select({ next: sql<number>`coalesce(max(${blessings.id}), 0) + 1` })
      .from(blessings)
      .get();
    return Number(row?.next ?? 1);
  }
}

export const insertBlessingStatement = (db: Database, row: BlessingRow) =>
  db.insert(blessings).values(row);

/** Ngoài dòng `id`, còn ít nhất một thông điệp đang bật, tính lúc câu lệnh chạy (VAL-17). */
const othersActive = (id: number): SQL =>
  sql`(select count(*) from ${blessings} as other where other.is_active = 1 and other.id <> ${id}) >= 1`;

/**
 * `UPDATE` chỉ đổi dòng khi `updated_at` còn bằng `expected`; `keepOneActive` (tắt thông điệp đang
 * bật) thêm điều kiện còn thông điệp khác đang bật ngay trong câu lệnh. Không dùng `.returning()`:
 * guard của commitWrite đọc `meta.changes`.
 */
export function updateBlessingStatement(
  db: Database,
  id: number,
  expected: string,
  patch: Pick<BlessingRow, 'text' | 'isActive' | 'updatedAt'>,
  opts: { keepOneActive: boolean },
) {
  return db
    .update(blessings)
    .set(patch)
    .where(
      and(
        eq(blessings.id, id),
        eq(blessings.updatedAt, expected),
        opts.keepOneActive ? othersActive(id) : undefined,
      ),
    );
}

/** `DELETE` chỉ khớp khi dòng đang tắt hoặc còn thông điệp khác đang bật (VAL-17). */
export function deleteBlessingStatement(db: Database, id: number) {
  return db
    .delete(blessings)
    .where(and(eq(blessings.id, id), sql`(${blessings.isActive} = 0 or ${othersActive(id)})`));
}

/**
 * Hai câu lệnh cho một batch đọc: số đếm không phụ thuộc bộ lọc (tất cả, đang bật) và một trang
 * khớp bộ lọc, mới nhất trước (id AUTOINCREMENT tăng theo thứ tự thêm).
 */
export function blessingPageStatements(
  db: Database,
  query: { filter: BlessingFilter; page: number; pageSize: number },
) {
  const counts = db
    .select({
      all: count().as('all_count'),
      active: sql<number>`coalesce(sum(${blessings.isActive}), 0)`.as('active_count'),
    })
    .from(blessings);
  const where =
    query.filter === 'all' ? undefined : eq(blessings.isActive, query.filter === 'active');
  const rows = db
    .select()
    .from(blessings)
    .where(where)
    .orderBy(desc(blessings.id))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize);
  return [counts, rows] as const;
}
