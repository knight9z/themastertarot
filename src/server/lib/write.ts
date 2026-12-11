// Cách ghi duy nhất của mọi service quản trị (system-architecture.md mục 5.3,
// database-design.md mục 9): một batch D1 gồm lệnh nghiệp vụ và audit_log, rồi xoá cache.
import type { BatchItem } from 'drizzle-orm/batch';
import type { AppConfig } from '../../config/config';
import type { AuditAction, EntityType } from '../../shared/enums';
import type { Database } from '../db/client';
import { auditInsertStatements, type NewAuditRow } from '../modules/audit/repository';
import { purgeSiteHtml, type PurgeFn } from './cache';
import { ApiError } from './errors';

/** Người ghi nhật ký; `AdminUser` thoả kiểu này. */
export type AuditActor = { email: string };

export type AdminContext = {
  db: Database;
  cfg: AppConfig;
  user: AuditActor;
  now: () => Date;
  waitUntil: (p: Promise<unknown>) => void;
  purge: PurgeFn;
};

export type AuditEntry = {
  action: AuditAction;
  entityType: EntityType;
  entityId: string;
  before: unknown | null;
  after: unknown | null;
};

export type WriteGuard = { index: number; error: ApiError };

/** ISO 8601 UTC có mili giây, cùng dạng với mặc định `now` của D1. */
export function nowIso(d: Date): string {
  return d.toISOString();
}

/**
 * Batch hỏng vì dữ liệu đổi giữa lúc kiểm tra và lúc ghi (khoá chính, khoá ngoại): chạy lại kiểm tra
 * (`recheck` ném đúng lỗi nghiệp vụ, vd. 400 not_found, 409 IN_USE) thay vì trả 500. Lỗi là
 * ApiError (guard của commitWrite) hoặc kiểm tra lại không thấy gì thì ném lỗi gốc.
 */
export async function explainFailedWrite(
  err: unknown,
  recheck: () => Promise<unknown>,
): Promise<never> {
  if (!(err instanceof ApiError)) await recheck();
  throw err;
}

/** Kiểm tra đụng độ: bản ghi đã đổi kể từ lúc người dùng mở thì ném 409 STALE_WRITE. */
export function assertFresh(currentUpdatedAt: string, expected: string): void {
  if (currentUpdatedAt !== expected) throw new ApiError(409, 'STALE_WRITE');
}

const toJson = (value: unknown): string | null =>
  value === null || value === undefined ? null : JSON.stringify(value);

/**
 * Chạy `statements` cùng các dòng audit trong một batch D1 (một giao dịch), rồi xoá cache
 * tag site-html qua waitUntil. Trả kết quả theo đúng thứ tự `statements` (không gồm audit).
 *
 * Có `guard`: lệnh audit đứng ngay sau `statements[guard.index]` và chỉ chèn khi lệnh đó đổi
 * ít nhất một dòng; nếu nó đổi 0 dòng thì không xoá cache và ném `guard.error`. Guard không
 * chặn các lệnh nghiệp vụ khác trong batch: lệnh nào cũng cần cùng điều kiện thì tự đặt điều kiện.
 */
export async function commitWrite(
  ctx: AdminContext,
  statements: BatchItem<'sqlite'>[],
  audit: AuditEntry | AuditEntry[],
  opts: { guard?: WriteGuard } = {},
): Promise<D1Result[]> {
  const { guard } = opts;
  if (
    guard &&
    !(Number.isInteger(guard.index) && guard.index >= 0 && guard.index < statements.length)
  ) {
    throw new RangeError(`guard.index ${guard.index} ngoài phạm vi statements`);
  }

  const entries = Array.isArray(audit) ? audit : [audit];
  // Mọi thao tác ghi đều có nhật ký: thiếu audit là lỗi lập trình, không ghi gì.
  if (entries.length === 0) throw new RangeError('commitWrite cần ít nhất một dòng audit');

  const occurredAt = nowIso(ctx.now());
  const rows: NewAuditRow[] = entries.map((entry) => ({
    occurredAt,
    // Viết thường: cùng một người luôn cùng một chuỗi trong nhật ký (lọc, gộp "Người làm").
    actorEmail: ctx.user.email.toLowerCase(),
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    beforeJson: toJson(entry.before),
    afterJson: toJson(entry.after),
  }));
  const auditStatements = auditInsertStatements(ctx.db, rows, {
    onlyIfPreviousChanged: guard !== undefined,
  });

  const at = guard ? guard.index + 1 : statements.length;
  const batch = [...statements.slice(0, at), ...auditStatements, ...statements.slice(at)];
  const results = (await ctx.db.batch(
    batch as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]],
  )) as unknown as D1Result[];
  const own = [...results.slice(0, at), ...results.slice(at + auditStatements.length)];

  if (guard && own[guard.index]?.meta.changes === 0) throw guard.error;
  ctx.waitUntil(purgeSiteHtml(ctx.purge));
  return own;
}
