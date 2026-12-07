// Đọc nhật ký thay đổi cho trang /admin/history (PG-23).
import { auditEntityLabel } from '../../../shared/audit-label';
import type { AuditAction, EntityType } from '../../../shared/enums';
import type { Database } from '../../db/client';
import { auditPageStatements, existingEntityIds, type AuditFilter } from './repository';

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
