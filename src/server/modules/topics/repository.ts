// Câu lệnh của chủ đề (database-design.md mục 5.10). `findTopic`, `nextTopicSortOrder`,
// `listTopics` chạy một truy vấn đơn; các hàm `…Statement` chỉ dựng câu lệnh cho commitWrite.
import { and, asc, eq, max } from 'drizzle-orm';
import type { Database } from '../../db/client';
import { topics } from '../../db/schema';

export type TopicRow = typeof topics.$inferSelect;

export function findTopic(db: Database, id: string): Promise<TopicRow | undefined> {
  return db.select().from(topics).where(eq(topics.id, id)).get();
}

export function listTopics(db: Database): Promise<TopicRow[]> {
  return db.select().from(topics).orderBy(asc(topics.sortOrder), asc(topics.id));
}

/** `sort_order` cho chủ đề mới: đứng cuối danh sách (lớn nhất + 1). */
export async function nextTopicSortOrder(db: Database): Promise<number> {
  const row = await db
    .select({ top: max(topics.sortOrder) })
    .from(topics)
    .get();
  return (row?.top ?? 0) + 1;
}

export const insertTopicStatement = (db: Database, row: TopicRow) => db.insert(topics).values(row);

/**
 * `UPDATE` chỉ đổi dòng khi `updated_at` còn bằng `expected` (guard của commitWrite). Chỉ ghi
 * `name`, `updated_at`: ghi lại `sort_order` cũ sẽ làm mất lần sắp lại vừa xong của người khác.
 */
export function updateTopicStatement(
  db: Database,
  id: string,
  expected: string,
  patch: Pick<TopicRow, 'name' | 'updatedAt'>,
) {
  return db
    .update(topics)
    .set({ name: patch.name, updatedAt: patch.updatedAt })
    .where(and(eq(topics.id, id), eq(topics.updatedAt, expected)));
}

export const deleteTopicStatement = (db: Database, id: string) =>
  db.delete(topics).where(eq(topics.id, id));
