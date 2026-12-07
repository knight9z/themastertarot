// Câu lệnh ghi audit_log (database-design.md mục 5.17). Chỉ dựng câu lệnh; commitWrite chạy batch.
import { getTableColumns, sql, type Column } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import type { Database } from '../../db/client';
import { auditLog } from '../../db/schema';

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
