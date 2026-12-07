// Câu lệnh của bảng `media` (database-design.md mục 5.15) và cách tính nơi dùng media (D-08,
// database-design.md mục 7). Trừ `findMedia` (một truy vấn đơn), các hàm chỉ dựng câu lệnh; nơi
// gọi tự chạy (batch đọc của `listMedia` hoặc commitWrite).
import { count, desc, eq, inArray, sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import { unionAll } from 'drizzle-orm/sqlite-core';
import type { Usage } from '../../../shared/api-types';
import type { MediaKind } from '../../../shared/enums';
import type { Database } from '../../db/client';
import {
  drawGuideInfographics,
  drawGuides,
  media,
  readerDeckPhotos,
  readers,
  toolPhotos,
  tools,
} from '../../db/schema';

export type MediaRow = typeof media.$inferSelect;

export function insertMediaStatement(db: Database, row: MediaRow) {
  return db.insert(media).values(row);
}

export function deleteMediaStatement(db: Database, id: string) {
  return db.delete(media).where(eq(media.id, id));
}

export async function findMedia(db: Database, id: string): Promise<MediaRow | undefined> {
  return db.select().from(media).where(eq(media.id, id)).get();
}

/** Các dòng media có id trong `ids` (một truy vấn đơn, ≤ 20 tham số); id không có thì vắng. */
export async function findMediaByIds(db: Database, ids: readonly string[]): Promise<MediaRow[]> {
  if (ids.length === 0) return [];
  return db
    .select()
    .from(media)
    .where(inArray(media.id, [...ids]));
}

/** Hai câu lệnh cho một batch đọc: tổng số file khớp `kind` và một trang, mới nhất trước. */
export function mediaPageStatements(
  db: Database,
  query: { kind?: MediaKind; page: number; pageSize: number },
) {
  const where = query.kind ? eq(media.kind, query.kind) : undefined;
  const total = db
    .select({ total: count().as('total') })
    .from(media)
    .where(where);
  const rows = db
    .select()
    .from(media)
    .where(where)
    // `rowid` tách các file cùng `created_at`: file chèn sau đứng trước.
    .orderBy(desc(media.createdAt), desc(sql`rowid`))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize);
  return [total, rows] as const;
}

export type MediaUsageRow = {
  mediaId: string;
  entityType: Usage['entity_type'];
  entityId: string;
  label: string;
};

// Mọi nhánh của UNION ALL có cùng tên và thứ tự cột. Hằng số viết thẳng vào SQL, không có tham số.
function usageColumns(mediaId: SQL, entityType: Usage['entity_type'], entityId: SQL, label: SQL) {
  return {
    mediaId: sql<string>`${mediaId}`.as('media_id'),
    entityType: sql<Usage['entity_type']>`${sql.raw(`'${entityType}'`)}`.as('entity_type'),
    entityId: sql<string>`${entityId}`.as('entity_id'),
    label: sql<string>`${label}`.as('label'),
  };
}

const viOf = (column: SQLWrapper) => sql`json_extract(${column}, '$.vi')`;

// Ba cột media của `readers` trải thành dòng bằng `json_each`, để cả câu lệnh chỉ có bốn nhánh:
// SQLite của workerd giới hạn một câu lệnh ghép ở 5 nhánh (SQLITE_LIMIT_COMPOUND_SELECT).
const readerMedia = sql`json_each(json_array(${readers.thumbnailId}, ${readers.introAudioId}, ${readers.connectionAudioId})) as reader_media`;

/**
 * Một câu lệnh `UNION ALL` qua mọi cột trỏ tới `media` (ba cột của `readers`, `reader_deck_photos`,
 * `tool_photos`, `draw_guide_infographics`). Không có tham số và không lọc theo id: nơi gọi lọc
 * trong bộ nhớ bằng `toMediaUsages`, nên số câu lệnh không phụ thuộc số file (F40, K7).
 * Chỉ dựng câu lệnh, không chạy.
 */
export function mediaUsagesStatement(db: Database) {
  return unionAll(
    db
      .select(
        usageColumns(
          sql`reader_media.value`,
          'reader',
          sql`${readers.id}`,
          sql`${readers.displayName}`,
        ),
      )
      .from(readers)
      .innerJoin(readerMedia, sql`reader_media.value is not null`),
    db
      .select(
        usageColumns(
          sql`${readerDeckPhotos.mediaId}`,
          'reader',
          sql`${readers.id}`,
          sql`${readers.displayName}`,
        ),
      )
      .from(readerDeckPhotos)
      .innerJoin(readers, eq(readers.id, readerDeckPhotos.readerId)),
    db
      .select(usageColumns(sql`${toolPhotos.mediaId}`, 'tool', sql`${tools.id}`, viOf(tools.name)))
      .from(toolPhotos)
      .innerJoin(tools, eq(tools.id, toolPhotos.toolId)),
    db
      .select(
        usageColumns(
          sql`${drawGuideInfographics.mediaId}`,
          'draw_guide',
          sql`${drawGuides.method}`,
          viOf(drawGuides.title),
        ),
      )
      .from(drawGuideInfographics)
      .innerJoin(drawGuides, eq(drawGuides.method, drawGuideInfographics.method)),
  );
}

/**
 * Nơi dùng của từng file trong `mediaIds` (hàm thuần). Dòng của file khác bị bỏ; cùng một thực
 * thể dùng file ở nhiều cột (vd. audio giới thiệu và audio kết nối) chỉ tính một lần.
 */
export function toMediaUsages(
  rows: readonly MediaUsageRow[],
  mediaIds: readonly string[],
): Map<string, Usage[]> {
  const wanted = new Set(mediaIds);
  const out = new Map<string, Usage[]>();
  for (const row of rows) {
    if (!wanted.has(row.mediaId)) continue;
    const usages = out.get(row.mediaId) ?? [];
    const seen = usages.some(
      (u) => u.entity_type === row.entityType && u.entity_id === row.entityId,
    );
    if (!seen) {
      usages.push({ entity_type: row.entityType, entity_id: row.entityId, label: row.label });
    }
    out.set(row.mediaId, usages);
  }
  return out;
}
