// Đọc nhật ký thay đổi cho trang /admin/history (PG-23).
import { auditRefIds, type AuditRefs } from '../../../shared/audit-diff';
import { auditEntityLabel } from '../../../shared/audit-label';
import type { AuditAction, EntityType } from '../../../shared/enums';
import type { Database } from '../../db/client';
import {
  auditPageStatements,
  existingEntityIds,
  listAuditActors as listActorRows,
  referenceLabels,
  type AuditFilter,
} from './repository';

export type { AuditCursor, AuditFilter } from './repository';

export type AuditRow = {
  id: number;
  occurredAt: string;
  action: AuditAction;
  entityType: EntityType;
  entityId: string;
  actorEmail: string;
  actorDisplayName: string | null;
  entityLabel: string;
  entityExists: boolean;
  before: unknown | null;
  after: unknown | null;
};

export type AuditPage = { items: AuditRow[]; page: number; pageSize: number; total: number };

function parseJson(text: string | null): unknown | null {
  return text === null ? null : (JSON.parse(text) as unknown);
}

export async function listAuditLog(
  db: Database,
  filter: AuditFilter & { page: number; pageSize: number },
): Promise<AuditPage> {
  const { page, pageSize, ...where } = filter;
  const [countRows, rows] = await db.batch(auditPageStatements(db, where, { page, pageSize }));

  const wanted = new Map<EntityType, Set<string>>();
  for (const row of rows) {
    const ids = wanted.get(row.entityType) ?? new Set<string>();
    ids.add(row.entityId);
    wanted.set(row.entityType, ids);
  }
  const existing = await existingEntityIds(db, wanted);

  const items = rows.map((row): AuditRow => {
    const before = parseJson(row.beforeJson);
    const after = parseJson(row.afterJson);
    return {
      id: row.id,
      occurredAt: row.occurredAt,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      actorEmail: row.actorEmail,
      actorDisplayName: row.actorDisplayName,
      entityLabel: auditEntityLabel(row.entityType, before, after) || row.entityId,
      entityExists:
        row.entityType === 'site_settings' || !!existing.get(row.entityType)?.has(row.entityId),
      before,
      after,
    };
  });
  return { items, page, pageSize, total: Number(countRows[0]?.total ?? 0) };
}

/** Người đã từng ghi nhật ký, gồm cả người đã bị xoá khỏi admin_users (bộ lọc "Người làm"). */
export function listAuditActors(
  db: Database,
): Promise<{ email: string; displayName: string | null }[]> {
  return listActorRows(db);
}

/**
 * Tên hiện tại của các mục mà ảnh chụp của `rows` tham chiếu (Reader nhận gói, công cụ, dòng chảy,
 * nhóm dịch vụ, file media), đọc trong một batch. Mục đã bị xoá không có trong kết quả.
 */
export function resolveAuditRefs(db: Database, rows: AuditRow[]): Promise<AuditRefs> {
  return referenceLabels(db, auditRefIds(rows.flatMap((row) => [row.before, row.after])));
}
