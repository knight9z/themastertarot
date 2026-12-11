// Câu lệnh sắp thứ tự (api-specification.md mục 6.7, F45). Bảng lấy từ danh sách cố định theo
// collection, không bao giờ ghép tên collection vào SQL. `listSortOrders` chạy một truy vấn đơn;
// `reorderStatement` chỉ dựng câu lệnh cho commitWrite.
import { asc, inArray, sql } from 'drizzle-orm';
import type { SortableCollection } from '../../../shared/schemas/sort-order';
import type { Database } from '../../db/client';
import { categories, lineages, packages, readers, tools, topics } from '../../db/schema';

const TABLES = { readers, packages, categories, lineages, tools, topics } as const;

// Sáu bảng cùng có `id` (TEXT, khoá chính) và `sort_order`; dựng câu lệnh qua một kiểu chung.
const tableOf = (collection: SortableCollection) => TABLES[collection] as typeof topics;

export type SortOrderRow = { id: string; sortOrder: number };

/** Mọi id của collection kèm `sort_order` hiện tại. */
export function listSortOrders(
  db: Database,
  collection: SortableCollection,
): Promise<SortOrderRow[]> {
  const table = tableOf(collection);
  return db
    .select({ id: table.id, sortOrder: table.sortOrder })
    .from(table)
    .orderBy(asc(table.sortOrder), asc(table.id));
}

/**
 * Một lệnh `UPDATE` cho cả danh sách: `ids` gửi thành một tham số mảng JSON, mỗi dòng nhận
 * `sort_order` bằng vị trí (`key`, từ 0) của id trong mảng, đọc bằng `json_each`. Số tham số
 * không tăng theo số id. Không đổi `updated_at` (ngoại lệ của database-design.md mục 2).
 * Dòng không có trong `ids` (vd. vừa được tạo ở nơi khác) giữ nguyên.
 */
export function reorderStatement(db: Database, collection: SortableCollection, ids: string[]) {
  const table = tableOf(collection);
  const list = JSON.stringify(ids);
  return db
    .update(table)
    .set({
      sortOrder: sql<number>`(select position.key from json_each(${list}) as position where position.value = ${table.id})`,
    })
    .where(inArray(table.id, sql`(select value from json_each(${list}))`));
}
