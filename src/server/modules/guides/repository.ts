// Câu lệnh của hướng dẫn trải bài (database-design.md mục 5.11, 5.12): `draw_guides`,
// `draw_guide_infographics`. Đúng ba dòng tạo sẵn; không có lệnh tạo hay xoá hướng dẫn.
// `findDrawGuide`, `findInfographicIds` chạy một truy vấn đơn; các hàm `…Statement(s)` chỉ dựng câu
// lệnh, nơi gọi tự chạy (batch đọc của `listGuidesForAdmin`, `getGuideForEdit` hoặc commitWrite).
import { and, asc, eq, exists, sql } from 'drizzle-orm';
import type { GuideMethod } from '../../../shared/enums';
import type { Database } from '../../db/client';
import { drawGuideInfographics, drawGuides, media } from '../../db/schema';

export type DrawGuideRow = typeof drawGuides.$inferSelect;

// --- Đọc từng bản ghi (truy vấn đơn) ---

export function findDrawGuide(
  db: Database,
  method: GuideMethod,
): Promise<DrawGuideRow | undefined> {
  return drawGuideStatement(db, method).get();
}

/** id infographic của hướng dẫn theo thứ tự hiển thị. */
export async function findInfographicIds(db: Database, method: GuideMethod): Promise<string[]> {
  const rows = await db
    .select({ mediaId: drawGuideInfographics.mediaId })
    .from(drawGuideInfographics)
    .where(eq(drawGuideInfographics.method, method))
    .orderBy(asc(drawGuideInfographics.sortOrder), asc(drawGuideInfographics.mediaId));
  return rows.map((r) => r.mediaId);
}

// --- Ghi ---

/** `UPDATE` chỉ đổi dòng khi `updated_at` còn bằng `expected` (guard của commitWrite). */
export function updateDrawGuideStatement(
  db: Database,
  method: GuideMethod,
  expected: string,
  patch: Omit<DrawGuideRow, 'method'>,
) {
  return db
    .update(drawGuides)
    .set(patch)
    .where(and(eq(drawGuides.method, method), eq(drawGuides.updatedAt, expected)));
}

/**
 * Thay toàn bộ infographic: xoá rồi chèn lại theo thứ tự gửi lên. Cả hai lệnh chỉ chạy khi
 * `draw_guides.updated_at` còn bằng `expected`, nên đặt chúng trước lệnh `UPDATE draw_guides` có
 * guard: ghi đụng độ thì không lệnh nào đổi dữ liệu. Danh sách ảnh đi một tham số JSON (`json_each`).
 */
export function replaceInfographicsStatements(
  db: Database,
  method: GuideMethod,
  expected: string,
  mediaIds: string[],
) {
  const unchanged = and(eq(drawGuides.method, method), eq(drawGuides.updatedAt, expected));
  const clear = db.delete(drawGuideInfographics).where(
    and(
      eq(drawGuideInfographics.method, method),
      exists(
        db
          .select({ one: sql`1` })
          .from(drawGuides)
          .where(unchanged),
      ),
    ),
  );
  if (mediaIds.length === 0) return [clear] as const;
  const photo = sql`json_each(${JSON.stringify(mediaIds)}) as photo`;
  const insert = db.insert(drawGuideInfographics).select(
    db
      .select({
        method: drawGuides.method,
        mediaId: sql<string>`photo.value`.as('media_id'),
        sortOrder: sql<number>`photo.key + 1`.as('sort_order'),
      })
      .from(drawGuides)
      .innerJoin(photo, sql`1 = 1`)
      .where(unchanged),
  );
  return [clear, insert] as const;
}

// --- Câu lệnh cho batch đọc ---

export function drawGuideStatement(db: Database, method: GuideMethod) {
  return db.select().from(drawGuides).where(eq(drawGuides.method, method));
}

/** Ba hướng dẫn; thứ tự hiển thị (tarot, astrology, i_ching) do service sắp. */
export function drawGuidesStatement(db: Database) {
  return db.select().from(drawGuides);
}

/** id infographic của mọi hướng dẫn, theo hướng dẫn rồi thứ tự hiển thị. */
export function allInfographicIdsStatement(db: Database) {
  return db
    .select({ method: drawGuideInfographics.method, mediaId: drawGuideInfographics.mediaId })
    .from(drawGuideInfographics)
    .orderBy(
      asc(drawGuideInfographics.method),
      asc(drawGuideInfographics.sortOrder),
      asc(drawGuideInfographics.mediaId),
    );
}

/** Ảnh infographic của một hướng dẫn theo thứ tự hiển thị. */
export function infographicsStatement(db: Database, method: GuideMethod) {
  return db
    .select({ media })
    .from(drawGuideInfographics)
    .innerJoin(media, eq(media.id, drawGuideInfographics.mediaId))
    .where(eq(drawGuideInfographics.method, method))
    .orderBy(asc(drawGuideInfographics.sortOrder), asc(drawGuideInfographics.mediaId));
}
