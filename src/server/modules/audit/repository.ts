// Câu lệnh ghi audit_log (database-design.md mục 5.17). Chỉ dựng câu lệnh; commitWrite chạy batch.
import { and, desc, eq, getTableColumns, inArray, sql, type Column, type SQL } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import type { LastSaved } from '../../../shared/api-types';
import type { AuditAction, EntityType } from '../../../shared/enums';
import type { Database } from '../../db/client';
import {
  adminUsers,
  auditLog,
  blessings,
  categories,
  drawGuides,
  lineages,
  media,
  packages,
  readers,
  siteContent,
  tools,
  topics,
} from '../../db/schema';

export type NewAuditRow = {
  occurredAt: string;
  actorEmail: string;
  action: (typeof auditLog.$inferInsert)['action'];
  entityType: (typeof auditLog.$inferInsert)['entityType'];
  entityId: string;
  beforeJson: string | null;
  afterJson: string | null;
};

const COLUMNS: Column[] = [
  auditLog.occurredAt,
  auditLog.actorEmail,
  auditLog.action,
  auditLog.entityType,
  auditLog.entityId,
  auditLog.beforeJson,
  auditLog.afterJson,
];

/** D1 nhận tối đa 100 tham số mỗi lệnh; mỗi dòng audit dùng một tham số cho mỗi cột. */
export const AUDIT_ROWS_PER_STATEMENT = Math.floor(99 / COLUMNS.length);

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

// Chỉ chèn khi lệnh ngay trước đổi ít nhất một dòng: changes() của SQLite vẫn là số dòng
// của lệnh hoàn tất gần nhất. Lô sau đọc changes() của lô audit trước, nên cả chuỗi
// cùng chèn hoặc cùng bỏ.
// Dùng insert().select() chứ không dùng db.run(): Drizzle 0.45 không đưa được SQLiteRaw có
// tham số vào batch D1. insert().select() liệt kê mọi cột của bảng theo thứ tự khai báo,
// nên phép chiếu đặt NULL cho `id` (tự tăng) và cột `columnN` của VALUES cho cột còn lại.
function guardedInsert(db: Database, rows: NewAuditRow[]): BatchItem<'sqlite'> {
  const values = sql.join(
    rows.map(
      (r) =>
        sql`(${r.occurredAt}, ${r.actorEmail}, ${r.action}, ${r.entityType}, ${r.entityId}, ${r.beforeJson}, ${r.afterJson})`,
    ),
    sql`, `,
  );
  const projection = sql.join(
    Object.values(getTableColumns(auditLog)).map((column) => {
      const i = COLUMNS.indexOf(column);
      return i < 0 ? sql`null` : sql.identifier(`column${i + 1}`);
    }),
    sql`, `,
  );
  return db
    .insert(auditLog)
    .select(sql`select ${projection} from (values ${values}) where changes() > 0`);
}

/** Lệnh INSERT nhiều dòng vào audit_log, chia lô dưới 100 tham số. */
export function auditInsertStatements(
  db: Database,
  rows: NewAuditRow[],
  opts: { onlyIfPreviousChanged: boolean },
): BatchItem<'sqlite'>[] {
  return chunks(rows, AUDIT_ROWS_PER_STATEMENT).map((chunk) =>
    opts.onlyIfPreviousChanged ? guardedInsert(db, chunk) : db.insert(auditLog).values(chunk),
  );
}

// Chỉ có hàm đọc và chèn: audit_log không có đường sửa hay xoá (AR-07).

export type AuditFilter = { entityType?: EntityType; actorEmail?: string; action?: AuditAction };

// admin_users.email là NOCASE: đặt cột này bên trái để phép so sánh không phân biệt hoa thường.
const actorJoin = eq(adminUsers.email, auditLog.actorEmail);
// Đặt bí danh để batch D1 của Drizzle (ánh xạ cột theo tên) không lẫn cột trùng tên.
const actorName = sql<string | null>`${adminUsers.displayName}`.as('actor_display_name');

function filterWhere(filter: AuditFilter): SQL | undefined {
  const conditions: SQL[] = [];
  if (filter.entityType) conditions.push(eq(auditLog.entityType, filter.entityType));
  // actor_email là text thường (không NOCASE), nên so sánh không phân biệt hoa thường ở đây.
  if (filter.actorEmail) {
    conditions.push(sql`${auditLog.actorEmail} = ${filter.actorEmail} COLLATE NOCASE`);
  }
  if (filter.action) conditions.push(eq(auditLog.action, filter.action));
  return conditions.length > 0 ? and(...conditions) : undefined;
}

/** Hai lệnh cho một batch: tổng số dòng khớp bộ lọc và một trang, mới nhất trước (F38). */
export function auditPageStatements(
  db: Database,
  filter: AuditFilter,
  paging: { page: number; pageSize: number },
) {
  const where = filterWhere(filter);
  const count = db
    .select({ total: sql<number>`count(*)`.as('total') })
    .from(auditLog)
    .where(where);
  const rows = db
    .select({ ...getTableColumns(auditLog), actorDisplayName: actorName })
    .from(auditLog)
    .leftJoin(adminUsers, actorJoin)
    .where(where)
    .orderBy(desc(auditLog.occurredAt), desc(auditLog.id))
    .limit(paging.pageSize)
    .offset((paging.page - 1) * paging.pageSize);
  return [count, rows] as const;
}

// Cột khoá của bảng nguồn ứng với từng loại thực thể (site_settings luôn có đúng một dòng).
const ENTITY_KEY = {
  reader: readers.id,
  package: packages.id,
  lineage: lineages.id,
  tool: tools.id,
  category: categories.id,
  topic: topics.id,
  draw_guide: drawGuides.method,
  blessing: blessings.id,
  site_content: siteContent.key,
  media: media.id,
} as const;

/** Số id trong một `IN (…)`: D1 nhận tối đa 100 tham số mỗi lệnh. */
const IDS_PER_STATEMENT = 99;

/**
 * Các id còn tồn tại, theo từng loại: một batch, mỗi loại có mặt một truy vấn cho mỗi lô
 * IDS_PER_STATEMENT id (trang nhật ký cộng dồn có thể có hàng trăm id một loại).
 */
export async function existingEntityIds(
  db: Database,
  wanted: Map<EntityType, Set<string>>,
): Promise<Map<EntityType, Set<string>>> {
  const out = new Map<EntityType, Set<string>>();
  const types: (keyof typeof ENTITY_KEY)[] = [];
  const queries: BatchItem<'sqlite'>[] = [];
  for (const [type, ids] of wanted) {
    if (type === 'site_settings' || ids.size === 0) continue;
    const column = ENTITY_KEY[type];
    const key = sql<string>`cast(${column} as text)`;
    out.set(type, new Set());
    for (const chunk of chunks([...ids], IDS_PER_STATEMENT)) {
      types.push(type);
      queries.push(
        db
          .select({ id: key.as('entity_id') })
          .from(column.table as typeof readers)
          .where(inArray(key, chunk)),
      );
    }
  }
  const [first, ...rest] = queries;
  if (!first) return out;
  const results = (await db.batch([first, ...rest])) as unknown as { id: string }[][];
  types.forEach((type, i) => {
    for (const { id } of results[i] ?? []) out.get(type)?.add(id);
  });
  return out;
}

/** Lần lưu cuối của một thực thể; người làm đã bị xoá khỏi admin_users thì tên là null. */
export async function lastSaved(
  db: Database,
  entityType: EntityType,
  entityId: string,
): Promise<LastSaved | null> {
  const [row] = await db
    .select({ at: auditLog.occurredAt, email: auditLog.actorEmail, name: actorName })
    .from(auditLog)
    .leftJoin(adminUsers, actorJoin)
    .where(and(eq(auditLog.entityType, entityType), eq(auditLog.entityId, entityId)))
    .orderBy(desc(auditLog.occurredAt), desc(auditLog.id))
    .limit(1);
  return row ? { at: row.at, actor_email: row.email, actor_display_name: row.name } : null;
}

/** Người đã từng ghi nhật ký, gồm cả người đã bị xoá khỏi admin_users (bộ lọc "Người làm"). */
export async function listAuditActors(
  db: Database,
): Promise<{ email: string; displayName: string | null }[]> {
  // Gộp theo email không phân biệt hoa thường; giữ một kiểu viết đại diện.
  return db
    .select({
      email: sql<string>`min(${auditLog.actorEmail})`.as('email'),
      displayName: sql<string | null>`max(${adminUsers.displayName})`.as('display_name'),
    })
    .from(auditLog)
    .leftJoin(adminUsers, actorJoin)
    .groupBy(sql`lower(${auditLog.actorEmail})`)
    .orderBy(sql`lower(${auditLog.actorEmail})`);
}
