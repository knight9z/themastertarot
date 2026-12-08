// Câu lệnh của gói (database-design.md mục 5.8, 5.9): `packages`, `offerings`. Hàm `find…`,
// `nextPackageSortOrder` chạy một truy vấn đơn; các hàm `…Statement(s)` chỉ dựng câu lệnh, nơi gọi tự
// chạy (batch đọc của `listPackagesForAdmin`, `getPackageForEdit` hoặc commitWrite).
import { and, asc, eq, exists, max, sql, type SQL } from 'drizzle-orm';
import type { Database } from '../../db/client';
import { offerings, packages, readers } from '../../db/schema';

export type PackageRow = typeof packages.$inferSelect;
export type OfferingInput = { readerId: string; isActive: boolean };
/** Một offering kèm tên Reader, theo thứ tự Reader (`readers.sort_order`). */
export type OfferingRow = OfferingInput & { displayName: string };

// --- Đọc từng bản ghi (truy vấn đơn) ---

export function findPackage(db: Database, id: string): Promise<PackageRow | undefined> {
  return db.select().from(packages).where(eq(packages.id, id)).get();
}

export async function findPackageOfferings(
  db: Database,
  packageId: string,
): Promise<OfferingRow[]> {
  return await packageOfferingsStatement(db, packageId);
}

/**
 * Reader có id trong `ids` (id không có thì vắng), kèm tên và thứ tự hiển thị. Danh sách đi một
 * tham số JSON (`json_each`) nên số Reader không bị giới hạn tham số của D1.
 */
export function findReadersByIds(
  db: Database,
  ids: readonly string[],
): Promise<{ id: string; displayName: string; sortOrder: number }[]> {
  if (ids.length === 0) return Promise.resolve([]);
  return db
    .select({ id: readers.id, displayName: readers.displayName, sortOrder: readers.sortOrder })
    .from(readers)
    .where(sql`${readers.id} in (select value from json_each(${JSON.stringify(ids)}))`);
}

/** `sort_order` cho gói mới: đứng cuối danh sách (lớn nhất + 1), nên cũng cuối nhóm của nó. */
export async function nextPackageSortOrder(db: Database): Promise<number> {
  const row = await db
    .select({ top: max(packages.sortOrder) })
    .from(packages)
    .get();
  return (row?.top ?? 0) + 1;
}

// --- Ghi ---

export const insertPackageStatement = (db: Database, row: PackageRow) =>
  db.insert(packages).values(row);

/**
 * `INSERT … SELECT` offering từ một tham số JSON (`json_each`), chỉ cho gói khớp `where`: số tham số
 * không tăng theo số Reader (giới hạn 100 tham số của D1). Dùng cho cả tạo và sửa gói.
 */
function insertOfferingsFromJson(db: Database, items: OfferingInput[], where: SQL | undefined) {
  const json = JSON.stringify(items.map((o) => ({ reader_id: o.readerId, is_active: o.isActive })));
  return db.insert(offerings).select(
    db
      .select({
        readerId: sql<string>`json_extract(item.value, '$.reader_id')`.as('reader_id'),
        packageId: packages.id,
        // JSON true/false → 1/0.
        isActive: sql<boolean>`json_extract(item.value, '$.is_active')`.as('is_active'),
      })
      .from(packages)
      .innerJoin(sql`json_each(${json}) as item`, sql`1 = 1`)
      .where(where),
  );
}

/** Offering của gói vừa chèn ở lệnh trước trong cùng batch. */
export function insertOfferingsStatement(db: Database, packageId: string, items: OfferingInput[]) {
  return insertOfferingsFromJson(db, items, eq(packages.id, packageId));
}

/** `UPDATE` chỉ đổi dòng khi `updated_at` còn bằng `expected` (guard của commitWrite). */
export function updatePackageStatement(
  db: Database,
  id: string,
  expected: string,
  patch: Omit<PackageRow, 'id' | 'sortOrder' | 'createdAt'>,
) {
  return db
    .update(packages)
    .set(patch)
    .where(and(eq(packages.id, id), eq(packages.updatedAt, expected)));
}

/**
 * Thay toàn bộ offering của gói: xoá rồi chèn lại theo body. Cả hai lệnh chỉ chạy khi
 * `packages.updated_at` còn bằng `expected`, nên đặt chúng trước lệnh `UPDATE packages` có guard:
 * ghi đụng độ thì không lệnh nào đổi dữ liệu. Danh sách đi một tham số JSON (`json_each`).
 */
export function replaceOfferingsStatements(
  db: Database,
  packageId: string,
  expected: string,
  items: OfferingInput[],
) {
  const unchanged = and(eq(packages.id, packageId), eq(packages.updatedAt, expected));
  const statements = [
    db.delete(offerings).where(
      and(
        eq(offerings.packageId, packageId),
        exists(
          db
            .select({ one: sql`1` })
            .from(packages)
            .where(unchanged),
        ),
      ),
    ),
  ];
  if (items.length === 0) return statements;
  return [...statements, insertOfferingsFromJson(db, items, unchanged)];
}

/**
 * Xoá gói chỉ khi đang tắt và `updated_at` còn bằng `expected` (dùng làm guard): ảnh chụp audit
 * đọc trước đó đúng là bản bị xoá. `offerings` đi theo nhờ ON DELETE CASCADE.
 */
export const deleteInactivePackageStatement = (db: Database, id: string, expected: string) =>
  db
    .delete(packages)
    .where(
      and(eq(packages.id, id), eq(packages.isActive, false), eq(packages.updatedAt, expected)),
    );

// --- Câu lệnh cho batch đọc ---

export function packageStatement(db: Database, id: string) {
  return db.select().from(packages).where(eq(packages.id, id));
}

/** Mọi offering của gói (cả đang tắt) kèm tên Reader, theo thứ tự Reader. */
export function packageOfferingsStatement(db: Database, packageId: string) {
  return db
    .select({
      readerId: offerings.readerId,
      displayName: readers.displayName,
      isActive: offerings.isActive,
    })
    .from(offerings)
    .innerJoin(readers, eq(readers.id, offerings.readerId))
    .where(eq(offerings.packageId, packageId))
    .orderBy(asc(readers.sortOrder), asc(readers.id));
}

/** Mọi gói theo thứ tự hiển thị, đủ cột cho danh sách quản trị và số mục thiếu (PG-13). */
export function packageListStatement(db: Database) {
  return db
    .select({
      id: packages.id,
      categoryId: packages.categoryId,
      name: packages.name,
      summary: packages.summary,
      description: packages.description,
      priceVnd: packages.priceVnd,
      deliverables: packages.deliverables,
      isActive: packages.isActive,
      sortOrder: packages.sortOrder,
    })
    .from(packages)
    .orderBy(asc(packages.sortOrder), asc(packages.id));
}

/**
 * Offering đang bật của mọi gói kèm tên và cờ hiện của Reader, theo thứ tự Reader. `offerings` và
 * `readers` cùng có cột `is_active`: cờ của Reader mang tên riêng (batch D1 ghép cột theo tên).
 */
export function activeOfferingReadersStatement(db: Database) {
  return db
    .select({
      packageId: offerings.packageId,
      readerId: offerings.readerId,
      displayName: readers.displayName,
      readerIsActive: sql`${readers.isActive}`.mapWith(readers.isActive).as('reader_is_active'),
    })
    .from(offerings)
    .innerJoin(readers, eq(readers.id, offerings.readerId))
    .where(eq(offerings.isActive, true))
    .orderBy(asc(readers.sortOrder), asc(readers.id));
}
