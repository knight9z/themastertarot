// Câu lệnh của Reader (database-design.md mục 5.4–5.6): `readers`, `reader_tools`,
// `reader_deck_photos`. Hàm `find…`, `nextReaderSortOrder`, `findToolsWithPhotoCount` chạy một truy
// vấn đơn; các hàm `…Statement(s)` chỉ dựng câu lệnh, nơi gọi tự chạy (batch đọc của
// `listReadersForAdmin`, `getReaderForEdit` hoặc commitWrite).
import { and, asc, eq, exists, inArray, max, sql } from 'drizzle-orm';
import type { Database } from '../../db/client';
import {
  lineages,
  media,
  offerings,
  readerDeckPhotos,
  readers,
  readerTools,
  toolPhotos,
  tools,
} from '../../db/schema';

export type ReaderRow = typeof readers.$inferSelect;

// --- Đọc từng bản ghi (truy vấn đơn) ---

export function findReader(db: Database, id: string): Promise<ReaderRow | undefined> {
  return db.select().from(readers).where(eq(readers.id, id)).get();
}

/** id công cụ của Reader theo thứ tự hiển thị. */
export async function findReaderToolIds(db: Database, readerId: string): Promise<string[]> {
  const rows = await readerToolIdsStatement(db, readerId);
  return rows.map((r) => r.toolId);
}

/** id ảnh riêng của Reader theo thứ tự hiển thị. */
export async function findReaderDeckPhotoIds(db: Database, readerId: string): Promise<string[]> {
  const rows = await db
    .select({ mediaId: readerDeckPhotos.mediaId })
    .from(readerDeckPhotos)
    .where(eq(readerDeckPhotos.readerId, readerId))
    .orderBy(asc(readerDeckPhotos.sortOrder), asc(readerDeckPhotos.mediaId));
  return rows.map((r) => r.mediaId);
}

/** Công cụ có id trong `ids` kèm số ảnh của mỗi công cụ (VAL-13); id không có thì vắng. */
export async function findToolsWithPhotoCount(
  db: Database,
  ids: readonly string[],
): Promise<{ id: string; photoCount: number }[]> {
  if (ids.length === 0) return [];
  return db
    .select({ id: tools.id, photoCount: sql<number>`count(${toolPhotos.mediaId})` })
    .from(tools)
    .leftJoin(toolPhotos, eq(toolPhotos.toolId, tools.id))
    .where(inArray(tools.id, [...ids]))
    .groupBy(tools.id);
}

/** `sort_order` cho Reader mới: đứng cuối danh sách (lớn nhất + 1; CON-14). */
export async function nextReaderSortOrder(db: Database): Promise<number> {
  const row = await db
    .select({ top: max(readers.sortOrder) })
    .from(readers)
    .get();
  return (row?.top ?? 0) + 1;
}

// --- Ghi ---

export const insertReaderStatement = (db: Database, row: ReaderRow) =>
  db.insert(readers).values(row);

/** Công cụ của Reader mới, `sort_order` theo thứ tự gửi lên (từ 1). */
export function insertReaderToolsStatement(db: Database, readerId: string, toolIds: string[]) {
  return db
    .insert(readerTools)
    .values(toolIds.map((toolId, i) => ({ readerId, toolId, sortOrder: i + 1 })));
}

/** Ảnh riêng của Reader mới, `sort_order` theo thứ tự gửi lên (từ 1). */
export function insertReaderDeckPhotosStatement(
  db: Database,
  readerId: string,
  mediaIds: string[],
) {
  return db
    .insert(readerDeckPhotos)
    .values(mediaIds.map((mediaId, i) => ({ readerId, mediaId, sortOrder: i + 1 })));
}

/** `UPDATE` chỉ đổi dòng khi `updated_at` còn bằng `expected` (guard của commitWrite). */
export function updateReaderStatement(
  db: Database,
  id: string,
  expected: string,
  patch: Omit<ReaderRow, 'id' | 'sortOrder' | 'createdAt'>,
) {
  return db
    .update(readers)
    .set(patch)
    .where(and(eq(readers.id, id), eq(readers.updatedAt, expected)));
}

/**
 * Thay toàn bộ công cụ và ảnh riêng của Reader: xoá rồi chèn lại theo thứ tự gửi lên. Mọi lệnh chỉ
 * chạy khi `readers.updated_at` còn bằng `expected`, nên đặt chúng trước lệnh `UPDATE readers` có
 * guard: ghi đụng độ thì không lệnh nào đổi dữ liệu. Mỗi danh sách đi một tham số JSON (`json_each`).
 */
export function replaceReaderChildrenStatements(
  db: Database,
  readerId: string,
  expected: string,
  next: { toolIds: string[]; deckPhotoIds: string[] },
) {
  const unchanged = and(eq(readers.id, readerId), eq(readers.updatedAt, expected));
  const readerUnchanged = exists(
    db
      .select({ one: sql`1` })
      .from(readers)
      .where(unchanged),
  );
  const items = (ids: string[], name: string) =>
    sql`json_each(${JSON.stringify(ids)}) as ${sql.identifier(name)}`;

  const statements = [
    db.delete(readerTools).where(and(eq(readerTools.readerId, readerId), readerUnchanged)),
    db
      .delete(readerDeckPhotos)
      .where(and(eq(readerDeckPhotos.readerId, readerId), readerUnchanged)),
  ];
  const inserts = [];
  if (next.toolIds.length > 0) {
    inserts.push(
      db.insert(readerTools).select(
        db
          .select({
            readerId: readers.id,
            toolId: sql<string>`tool.value`.as('tool_id'),
            sortOrder: sql<number>`tool.key + 1`.as('sort_order'),
          })
          .from(readers)
          .innerJoin(items(next.toolIds, 'tool'), sql`1 = 1`)
          .where(unchanged),
      ),
    );
  }
  if (next.deckPhotoIds.length > 0) {
    inserts.push(
      db.insert(readerDeckPhotos).select(
        db
          .select({
            readerId: readers.id,
            mediaId: sql<string>`photo.value`.as('media_id'),
            sortOrder: sql<number>`photo.key + 1`.as('sort_order'),
          })
          .from(readers)
          .innerJoin(items(next.deckPhotoIds, 'photo'), sql`1 = 1`)
          .where(unchanged),
      ),
    );
  }
  return [...statements, ...inserts];
}

/**
 * Xoá Reader chỉ khi đang tắt và `updated_at` còn bằng `expected` (dùng làm guard). `reader_tools`, `reader_deck_photos`, `offerings`
 * đi theo nhờ ON DELETE CASCADE; `admin_users.reader_id` về NULL; media không bị xoá.
 */
export const deleteInactiveReaderStatement = (db: Database, id: string, expected: string) =>
  db
    .delete(readers)
    .where(and(eq(readers.id, id), eq(readers.isActive, false), eq(readers.updatedAt, expected)));

/** Gói Reader đang có offering (cả đang tắt), theo id gói: ảnh chụp audit khi xoá Reader. */
export async function findReaderOfferings(
  db: Database,
  readerId: string,
): Promise<{ packageId: string; isActive: boolean }[]> {
  return db
    .select({ packageId: offerings.packageId, isActive: offerings.isActive })
    .from(offerings)
    .where(eq(offerings.readerId, readerId))
    .orderBy(asc(offerings.packageId));
}

// --- Câu lệnh cho batch đọc ---

export function readerStatement(db: Database, id: string) {
  return db.select().from(readers).where(eq(readers.id, id));
}

export function readerToolIdsStatement(db: Database, readerId: string) {
  return db
    .select({ toolId: readerTools.toolId })
    .from(readerTools)
    .where(eq(readerTools.readerId, readerId))
    .orderBy(asc(readerTools.sortOrder), asc(readerTools.toolId));
}

/** Ba media của Reader (ảnh đại diện, hai audio); thứ tự không quan trọng. */
export function readerMediaStatement(db: Database, readerId: string) {
  return db
    .select()
    .from(media)
    .where(
      exists(
        db
          .select({ one: sql`1` })
          .from(readers)
          .where(
            and(
              eq(readers.id, readerId),
              sql`${media.id} in (${readers.thumbnailId}, ${readers.introAudioId}, ${readers.connectionAudioId})`,
            ),
          ),
      ),
    );
}

/** Ảnh của các công cụ Reader dùng: theo thứ tự công cụ, rồi thứ tự ảnh. */
export function readerToolPhotosStatement(db: Database, readerId: string) {
  return db
    .select({ media })
    .from(readerTools)
    .innerJoin(toolPhotos, eq(toolPhotos.toolId, readerTools.toolId))
    .innerJoin(media, eq(media.id, toolPhotos.mediaId))
    .where(eq(readerTools.readerId, readerId))
    .orderBy(
      asc(readerTools.sortOrder),
      asc(readerTools.toolId),
      asc(toolPhotos.sortOrder),
      asc(toolPhotos.mediaId),
    );
}

/** Ảnh riêng của Reader theo thứ tự hiển thị. */
export function readerDeckPhotosStatement(db: Database, readerId: string) {
  return db
    .select({ media })
    .from(readerDeckPhotos)
    .innerJoin(media, eq(media.id, readerDeckPhotos.mediaId))
    .where(eq(readerDeckPhotos.readerId, readerId))
    .orderBy(asc(readerDeckPhotos.sortOrder), asc(readerDeckPhotos.mediaId));
}

/**
 * Mọi Reader theo thứ tự hiển thị, kèm dòng chảy và tổng ảnh bộ bài (ảnh công cụ + ảnh riêng; VAL-13).
 * Tên cột không trùng nhau vì batch D1 của Drizzle ghép cột theo tên.
 */
export function readerListStatement(db: Database) {
  const toolPhotoCount = sql`(select count(*) from ${readerTools} inner join ${toolPhotos} on ${toolPhotos.toolId} = ${readerTools.toolId} where ${readerTools.readerId} = ${readers.id})`;
  const ownPhotoCount = sql`(select count(*) from ${readerDeckPhotos} where ${readerDeckPhotos.readerId} = ${readers.id})`;
  return db
    .select({
      id: readers.id,
      displayName: readers.displayName,
      lineageName: lineages.name,
      lineageFigure: lineages.figure,
      shortBio: readers.shortBio,
      fullBio: readers.fullBio,
      specialties: readers.specialties,
      thumbnailId: readers.thumbnailId,
      introAudioId: readers.introAudioId,
      isActive: readers.isActive,
      sortOrder: readers.sortOrder,
      deckPhotoCount: sql<number>`${toolPhotoCount} + ${ownPhotoCount}`.as('deck_photo_count'),
    })
    .from(readers)
    .innerJoin(lineages, eq(lineages.id, readers.lineageId))
    .orderBy(asc(readers.sortOrder), asc(readers.id));
}

/** Công cụ của mọi Reader, theo Reader rồi thứ tự hiển thị. */
export function allReaderToolsStatement(db: Database) {
  return db
    .select({ readerId: readerTools.readerId, toolId: readerTools.toolId })
    .from(readerTools)
    .orderBy(asc(readerTools.readerId), asc(readerTools.sortOrder), asc(readerTools.toolId));
}

/** Ảnh đại diện của mọi Reader. */
export function readerThumbnailsStatement(db: Database) {
  return db
    .select()
    .from(media)
    .where(inArray(media.id, db.select({ id: readers.thumbnailId }).from(readers)));
}
