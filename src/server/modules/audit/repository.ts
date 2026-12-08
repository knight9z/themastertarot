// Câu lệnh ghi audit_log (database-design.md mục 5.17). Chỉ dựng câu lệnh; commitWrite chạy batch.
import { and, desc, eq, getTableColumns, inArray, sql, type Column, type SQL } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import type { LastSaved } from '../../../shared/api-types';
import type { AuditRefType } from '../../../shared/audit-diff';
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
  // Cùng danh sách cột Drizzle ghi cho INSERT: bỏ cột generated (như shouldDisableInsert của
  // Drizzle; cột `byDefault` vẫn ghi được).
  const projection = sql.join(
    Object.values(getTableColumns(auditLog))
      .filter((column) => column.generated === undefined || column.generated.type === 'byDefault')
      .map((column) => {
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

/** Mốc keyset theo đúng thứ tự sắp xếp (occurred_at giảm dần, rồi id giảm dần). */
export type AuditCursor = { occurredAt: string; id: number };

export type AuditFilter = {
  entityType?: EntityType;
  actorEmail?: string;
  action?: AuditAction;
  /** Chỉ các dòng đứng sau mốc này trong thứ tự sắp xếp (cũ hơn). */
  before?: AuditCursor;
};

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
  if (filter.before) {
    const { occurredAt, id } = filter.before;
    conditions.push(
      sql`(${auditLog.occurredAt} < ${occurredAt} OR (${auditLog.occurredAt} = ${occurredAt} AND ${auditLog.id} < ${id}))`,
    );
  }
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

// Cột id và cột tên của các mục được ảnh chụp tham chiếu (tên như trang quản trị hiện).
const REF_SOURCES = {
  reader: { id: readers.id, label: sql<string>`${readers.displayName}` },
  tool: { id: tools.id, label: sql<string>`json_extract(${tools.name}, '$.vi')` },
  lineage: { id: lineages.id, label: sql<string>`json_extract(${lineages.name}, '$.vi')` },
  category: { id: categories.id, label: sql<string>`json_extract(${categories.name}, '$.vi')` },
  media: { id: media.id, label: sql<string>`coalesce(${media.originalFilename}, ${media.id})` },
} as const satisfies Record<AuditRefType, unknown>;

/**
 * Tên hiện tại của các mục được tham chiếu, theo từng loại: một batch, mỗi loại một truy vấn cho mỗi
 * lô IDS_PER_STATEMENT id. Id không có trong kết quả là mục đã bị xoá.
 */
export async function referenceLabels(
  db: Database,
  wanted: Record<AuditRefType, Set<string>>,
): Promise<Record<AuditRefType, Map<string, string>>> {
  const out: Record<AuditRefType, Map<string, string>> = {
    reader: new Map(),
    tool: new Map(),
    lineage: new Map(),
    category: new Map(),
    media: new Map(),
  };
  const types: AuditRefType[] = [];
  const queries: BatchItem<'sqlite'>[] = [];
  for (const type of Object.keys(REF_SOURCES) as AuditRefType[]) {
    const source = REF_SOURCES[type];
    for (const chunk of chunks([...wanted[type]], IDS_PER_STATEMENT)) {
      types.push(type);
      queries.push(
        db
          .select({
            id: sql<string>`${source.id}`.as('ref_id'),
            label: source.label.as('ref_label'),
          })
          .from(source.id.table as typeof readers)
          .where(inArray(source.id, chunk)),
      );
    }
  }
  const [first, ...rest] = queries;
  if (!first) return out;
  const results = (await db.batch([first, ...rest])) as unknown as {
    id: string;
    label: string;
  }[][];
  types.forEach((type, i) => {
    for (const { id, label } of results[i] ?? []) out[type].set(id, label);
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
  // Gộp theo email không phân biệt hoa thường; đại diện là bản viết thường (như commitWrite ghi).
  return db
    .select({
      email: sql<string>`lower(${auditLog.actorEmail})`.as('email'),
      displayName: sql<string | null>`max(${adminUsers.displayName})`.as('display_name'),
    })
    .from(auditLog)
    .leftJoin(adminUsers, actorJoin)
    .groupBy(sql`lower(${auditLog.actorEmail})`)
    .orderBy(sql`lower(${auditLog.actorEmail})`);
}
