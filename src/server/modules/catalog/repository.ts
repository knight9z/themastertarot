// Câu lệnh của danh mục (database-design.md mục 5.1–5.3, 5.7): `lineages`, `tools` + `tool_photos`,
// `categories`, và nơi đang dùng từng mục (D-17). Hàm `find…`, `nextSortOrder`,
// `readersLosingDeckPhotos` chạy một truy vấn đơn; các hàm `…Statement(s)` chỉ dựng câu lệnh, nơi
// gọi tự chạy (batch đọc của `listCatalogForAdmin` hoặc commitWrite).
import { and, asc, eq, exists, max, ne, notExists, sql } from 'drizzle-orm';
import { alias, type SQLiteColumn } from 'drizzle-orm/sqlite-core';
import type { Usage } from '../../../shared/api-types';
import type { Database } from '../../db/client';
import {
  categories,
  lineages,
  media,
  packages,
  readerDeckPhotos,
  readers,
  readerTools,
  toolPhotos,
  tools,
} from '../../db/schema';

export type LineageRow = typeof lineages.$inferSelect;
export type ToolRow = typeof tools.$inferSelect;
export type CategoryRow = typeof categories.$inferSelect;

export type CatalogTable = typeof lineages | typeof tools | typeof categories;

// --- Đọc từng bản ghi ---

export function findLineage(db: Database, id: string): Promise<LineageRow | undefined> {
  return db.select().from(lineages).where(eq(lineages.id, id)).get();
}

export function findTool(db: Database, id: string): Promise<ToolRow | undefined> {
  return db.select().from(tools).where(eq(tools.id, id)).get();
}

export function findCategory(db: Database, id: string): Promise<CategoryRow | undefined> {
  return db.select().from(categories).where(eq(categories.id, id)).get();
}

/** id media của một công cụ theo thứ tự hiển thị. */
export async function findToolPhotoIds(db: Database, toolId: string): Promise<string[]> {
  const rows = await db
    .select({ mediaId: toolPhotos.mediaId })
    .from(toolPhotos)
    .where(eq(toolPhotos.toolId, toolId))
    .orderBy(asc(toolPhotos.sortOrder));
  return rows.map((r) => r.mediaId);
}

/** `sort_order` cho mục mới: đứng cuối danh sách (lớn nhất + 1). */
export async function nextSortOrder(db: Database, table: CatalogTable): Promise<number> {
  const row = await db
    .select({ top: max(table.sortOrder) })
    .from(table)
    .get();
  return (row?.top ?? 0) + 1;
}

// --- Ghi ---

export const insertLineageStatement = (db: Database, row: LineageRow) =>
  db.insert(lineages).values(row);

export const insertToolStatement = (db: Database, row: ToolRow) => db.insert(tools).values(row);

export const insertCategoryStatement = (db: Database, row: CategoryRow) =>
  db.insert(categories).values(row);

/**
 * `UPDATE` chỉ đổi dòng khi `updated_at` còn bằng `expected` (dùng làm guard của commitWrite).
 * Chỉ ghi các cột trong `patch`, liệt kê tường minh: nơi gọi có thể truyền cả dòng (TypeScript cho
 * phép), và ghi lại `sort_order` cũ sẽ làm mất lần sắp lại vừa xong của người khác (mục 6.7 không
 * đổi `updated_at` nên guard không bắt được).
 */
export function updateLineageStatement(
  db: Database,
  id: string,
  expected: string,
  patch: Pick<LineageRow, 'name' | 'figure' | 'updatedAt'>,
) {
  return db
    .update(lineages)
    .set({ name: patch.name, figure: patch.figure, updatedAt: patch.updatedAt })
    .where(and(eq(lineages.id, id), eq(lineages.updatedAt, expected)));
}

export function updateToolStatement(
  db: Database,
  id: string,
  expected: string,
  patch: Pick<ToolRow, 'name' | 'type' | 'updatedAt'>,
) {
  return db
    .update(tools)
    .set({ name: patch.name, type: patch.type, updatedAt: patch.updatedAt })
    .where(and(eq(tools.id, id), eq(tools.updatedAt, expected)));
}

export function updateCategoryStatement(
  db: Database,
  id: string,
  expected: string,
  patch: Pick<CategoryRow, 'name' | 'updatedAt'>,
) {
  return db
    .update(categories)
    .set({ name: patch.name, updatedAt: patch.updatedAt })
    .where(and(eq(categories.id, id), eq(categories.updatedAt, expected)));
}

export const deleteLineageStatement = (db: Database, id: string) =>
  db.delete(lineages).where(eq(lineages.id, id));

// `tool_photos` đi theo nhờ ON DELETE CASCADE; media không bị xoá.
export const deleteToolStatement = (db: Database, id: string) =>
  db.delete(tools).where(eq(tools.id, id));

export const deleteCategoryStatement = (db: Database, id: string) =>
  db.delete(categories).where(eq(categories.id, id));

/** Ảnh của công cụ mới tạo, `sort_order` theo thứ tự gửi lên (từ 1). */
export function insertToolPhotosStatement(db: Database, toolId: string, mediaIds: string[]) {
  return db
    .insert(toolPhotos)
    .values(mediaIds.map((mediaId, i) => ({ toolId, mediaId, sortOrder: i + 1 })));
}

/**
 * Thay toàn bộ ảnh của công cụ: xoá rồi chèn lại theo thứ tự gửi lên. Cả hai lệnh chỉ chạy khi
 * `tools.updated_at` còn bằng `expected`, nên đặt chúng trước lệnh `UPDATE tools` có guard: ghi
 * đụng độ thì không lệnh nào đổi dữ liệu. Danh sách ảnh đi một tham số JSON (`json_each`).
 */
export function replaceToolPhotosStatements(
  db: Database,
  toolId: string,
  expected: string,
  mediaIds: string[],
) {
  const unchanged = and(eq(tools.id, toolId), eq(tools.updatedAt, expected));
  const clear = db.delete(toolPhotos).where(
    and(
      eq(toolPhotos.toolId, toolId),
      exists(
        db
          .select({ one: sql`1` })
          .from(tools)
          .where(unchanged),
      ),
    ),
  );
  if (mediaIds.length === 0) return [clear] as const;
  const photo = sql`json_each(${JSON.stringify(mediaIds)}) as photo`;
  const insert = db.insert(toolPhotos).select(
    db
      .select({
        toolId: tools.id,
        mediaId: sql<string>`photo.value`.as('media_id'),
        sortOrder: sql<number>`photo.key + 1`.as('sort_order'),
      })
      .from(tools)
      .innerJoin(photo, sql`1 = 1`)
      .where(unchanged),
  );
  return [clear, insert] as const;
}

// --- Nơi đang dùng (D-17) ---
// Không có `id`: nơi dùng của mọi mục (batch đọc của trang Danh mục); có `id`: của một mục (truy
// vấn đơn trước khi xoá). Mỗi dòng: `owner_id` (mục danh mục), `entity_id`, `label`. Tên cột không
// trùng nhau vì batch D1 của Drizzle ghép cột theo tên.

const ownerIs = (column: SQLiteColumn, id?: string) =>
  id === undefined ? undefined : eq(column, id);

/** Reader dùng dòng chảy, theo thứ tự hiển thị của Reader. */
export function lineageUsagesStatement(db: Database, id?: string) {
  return db
    .select({
      ownerId: sql<string>`${readers.lineageId}`.as('owner_id'),
      entityId: readers.id,
      label: readers.displayName,
    })
    .from(readers)
    .where(ownerIs(readers.lineageId, id))
    .orderBy(asc(readers.sortOrder), asc(readers.id));
}

/** Reader dùng công cụ (`reader_tools`), theo thứ tự hiển thị của Reader. */
export function toolUsagesStatement(db: Database, id?: string) {
  return db
    .select({
      ownerId: sql<string>`${readerTools.toolId}`.as('owner_id'),
      entityId: readers.id,
      label: readers.displayName,
    })
    .from(readerTools)
    .innerJoin(readers, eq(readers.id, readerTools.readerId))
    .where(ownerIs(readerTools.toolId, id))
    .orderBy(asc(readers.sortOrder), asc(readers.id));
}

/** Gói thuộc nhóm, theo thứ tự hiển thị của gói; nhãn là tên tiếng Việt. */
export function categoryUsagesStatement(db: Database, id?: string) {
  return db
    .select({
      ownerId: sql<string>`${packages.categoryId}`.as('owner_id'),
      entityId: packages.id,
      label: sql<string>`json_extract(${packages.name}, '$.vi')`.as('label'),
    })
    .from(packages)
    .where(ownerIs(packages.categoryId, id))
    .orderBy(asc(packages.sortOrder), asc(packages.id));
}

export type UsageRow = { ownerId: string; entityId: string; label: string };

/** Gom dòng nơi dùng theo mục danh mục (hàm thuần), giữ thứ tự dòng. */
export function groupUsages(
  rows: readonly UsageRow[],
  entityType: Usage['entity_type'],
): Map<string, Usage[]> {
  const out = new Map<string, Usage[]>();
  for (const row of rows) {
    const list = out.get(row.ownerId) ?? [];
    list.push({ entity_type: entityType, entity_id: row.entityId, label: row.label });
    out.set(row.ownerId, list);
  }
  return out;
}

// --- Danh sách cho trang Danh mục ---

export const lineagesStatement = (db: Database) =>
  db.select().from(lineages).orderBy(asc(lineages.sortOrder), asc(lineages.id));

export const toolsStatement = (db: Database) =>
  db.select().from(tools).orderBy(asc(tools.sortOrder), asc(tools.id));

export const categoriesStatement = (db: Database) =>
  db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id));

/** Ảnh của mọi công cụ kèm dòng media, theo công cụ rồi thứ tự hiển thị. */
export function toolPhotosStatement(db: Database) {
  return db
    .select({ toolId: toolPhotos.toolId, media })
    .from(toolPhotos)
    .innerJoin(media, eq(media.id, toolPhotos.mediaId))
    .orderBy(asc(toolPhotos.toolId), asc(toolPhotos.sortOrder));
}

// --- VAL-13 ---

const otherTools = alias(readerTools, 'other_tools');

/**
 * Reader đang hiện sẽ không còn ảnh bộ bài nào nếu công cụ `toolId` hết ảnh (database-design.md
 * mục 5.4, 6): dùng công cụ này, không có ảnh riêng, và không công cụ nào khác của Reader có ảnh.
 */
export function readersLosingDeckPhotos(
  db: Database,
  toolId: string,
): Promise<{ id: string; displayName: string }[]> {
  return db
    .select({ id: readers.id, displayName: readers.displayName })
    .from(readers)
    .innerJoin(
      readerTools,
      and(eq(readerTools.readerId, readers.id), eq(readerTools.toolId, toolId)),
    )
    .where(
      and(
        eq(readers.isActive, true),
        notExists(
          db
            .select({ one: sql`1` })
            .from(readerDeckPhotos)
            .where(eq(readerDeckPhotos.readerId, readers.id)),
        ),
        notExists(
          db
            .select({ one: sql`1` })
            .from(otherTools)
            .innerJoin(toolPhotos, eq(toolPhotos.toolId, otherTools.toolId))
            .where(and(eq(otherTools.readerId, readers.id), ne(otherTools.toolId, toolId))),
        ),
      ),
    )
    .orderBy(asc(readers.sortOrder), asc(readers.id));
}
