// Thông điệp vũ trụ: thông điệp của hôm nay (api-specification.md mục 5.1, system-architecture.md
// mục 5.5) và quản trị (mục 6.8, PG-20): thêm, sửa, bật/tắt, xoá, luôn còn ít nhất một thông điệp
// đang bật (VAL-17). Điều kiện VAL-17 nằm ngay trong câu lệnh được guard của commitWrite (F22), nên
// hai request chạy cùng lúc không tắt được cả hai thông điệp cuối. Mọi ghi đi qua commitWrite.
import type { BlessingAdminItem, BlessingAdminPage } from '../../../shared/api-types';
import { vnDateString } from '../../../shared/dates';
import { localize, type Locale } from '../../../shared/localized';
import type { BlessingCreateInput, BlessingUpdateInput } from '../../../shared/schemas/blessing';
import type { BlessingMode } from '../../../config/config';
import type { Database } from '../../db/client';
import { purgeSiteHtml } from '../../lib/cache';
import { ApiError } from '../../lib/errors';
import { errorText, log } from '../../lib/logger';
import { assertFresh, commitWrite, nowIso, type AdminContext } from '../../lib/write';
import { pickBlessing } from './pick';
import {
  activeBlessings,
  blessingPageStatements,
  deleteBlessingStatement,
  findBlessing,
  insertBlessingStatement,
  nextBlessingId,
  updateBlessingStatement,
  type BlessingFilter,
  type BlessingRow,
} from './repository';

export type TodayBlessing = {
  date: string;
  blessing: { id: number; text: string } | null;
};

export async function getTodayBlessing(
  db: Database,
  opts: { now: Date; seed: string | null; mode: BlessingMode; locale: Locale },
): Promise<TodayBlessing> {
  const date = vnDateString(opts.now);
  const active = await activeBlessings(db);
  const id = await pickBlessing(
    active.map((row) => row.id),
    date,
    opts.seed,
    opts.mode,
  );
  const stored = active.find((row) => row.id === id);
  const text = stored ? localize(stored.text, opts.locale) : null;
  return { date, blessing: id === null || text === null ? null : { id, text } };
}

// --- Quản trị ---

// Dạng trả về (snake_case, mục 6.8); cũng là ảnh chụp ghi vào audit_log.
function toBlessingAdminItem(row: BlessingRow): BlessingAdminItem {
  return {
    id: row.id,
    text: row.text,
    is_active: row.isActive,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

const notFound = () => new ApiError(404, 'NOT_FOUND');

// Số lần lấy id mới khi request khác vừa thêm thông điệp cùng id (khoá chính chặn, batch không ghi).
const CREATE_ATTEMPTS = 3;

/** Lỗi (hoặc nguyên nhân của nó) là đụng khoá chính / UNIQUE của SQLite. */
function isUniqueConflict(err: unknown): boolean {
  for (let e: unknown = err; e instanceof Error; e = e.cause) {
    if (/UNIQUE constraint failed|PRIMARY KEY/i.test(e.message)) return true;
  }
  return false;
}

/** Dòng mang id vừa thử là của chính lần ghi này (cùng thời điểm tạo, cùng chữ, cùng trạng thái). */
const isSameRow = (stored: BlessingRow, tried: BlessingRow) =>
  stored.createdAt === tried.createdAt &&
  stored.isActive === tried.isActive &&
  JSON.stringify(stored.text) === JSON.stringify(tried.text);

/**
 * Thêm thông điệp. Id lấy trước khi ghi (`nextBlessingId`) để dòng audit cùng batch mang đúng id.
 * Batch lỗi mà dòng của chính lần ghi đã có (D1 ghi xong nhưng báo lỗi) → coi như đã ghi, không
 * thêm lần nữa. Request khác dùng mất id đó (đụng khoá chính, batch không ghi gì) → thử lại với id
 * mới. Lỗi khác được ném tiếp.
 */
export async function createBlessing(
  ctx: AdminContext,
  input: BlessingCreateInput,
): Promise<BlessingAdminItem> {
  const at = nowIso(ctx.now());
  for (let attempt = 1; ; attempt++) {
    const row: BlessingRow = {
      id: await nextBlessingId(ctx.db),
      text: input.text,
      isActive: input.is_active,
      createdAt: at,
      updatedAt: at,
    };
    const record = toBlessingAdminItem(row);
    try {
      await commitWrite(ctx, [insertBlessingStatement(ctx.db, row)], {
        action: 'create',
        entityType: 'blessing',
        entityId: String(row.id),
        before: null,
        after: record,
      });
      return record;
    } catch (err) {
      if (err instanceof ApiError) throw err;
      let stored: BlessingRow | undefined;
      try {
        stored = await findBlessing(ctx.db, row.id);
      } catch (recheckErr) {
        // Đọc lại cũng lỗi: ghi lại lỗi đọc, ném lỗi gốc của batch (log 500 giữ đúng nguyên nhân).
        log('warn', 'blessing_create_recheck_failed', { error: errorText(recheckErr) });
        throw err;
      }
      if (stored && isSameRow(stored, row)) {
        // Batch (cả dòng audit) đã ghi; commitWrite chưa kịp xoá cache.
        ctx.waitUntil(purgeSiteHtml(ctx.purge));
        return record;
      }
      if (!isUniqueConflict(err) || attempt >= CREATE_ATTEMPTS) throw err;
    }
  }
}

/**
 * Lệnh được guard đổi 0 dòng: đọc lại để báo đúng lý do. Dòng đã mất → 404; `updated_at` đã khác
 * → STALE_WRITE; còn lại là không còn thông điệp nào khác đang bật.
 */
async function zeroChangeError(db: Database, id: number, expected: string): Promise<ApiError> {
  const row = await findBlessing(db, id);
  if (!row) return notFound();
  if (row.updatedAt !== expected) return new ApiError(409, 'STALE_WRITE');
  return new ApiError(409, 'LAST_ACTIVE_BLESSING');
}

/** Sửa chữ, bật/tắt. Tắt thông điệp đang bật cuối cùng → 409 LAST_ACTIVE_BLESSING (VAL-17). */
export async function updateBlessing(
  ctx: AdminContext,
  id: number,
  input: BlessingUpdateInput,
): Promise<BlessingAdminItem> {
  const current = await findBlessing(ctx.db, id);
  if (!current) throw notFound();
  assertFresh(current.updatedAt, input.expected_updated_at);
  const patch = { text: input.text, isActive: input.is_active, updatedAt: nowIso(ctx.now()) };
  const record = toBlessingAdminItem({ ...current, ...patch });
  const zeroChanges = new ApiError(409, 'LAST_ACTIVE_BLESSING');
  try {
    await commitWrite(
      ctx,
      [
        updateBlessingStatement(ctx.db, id, current.updatedAt, patch, {
          keepOneActive: current.isActive && !input.is_active,
        }),
      ],
      {
        action: 'update',
        entityType: 'blessing',
        entityId: String(id),
        before: toBlessingAdminItem(current),
        after: record,
      },
      { guard: { index: 0, error: zeroChanges } },
    );
  } catch (err) {
    if (err === zeroChanges) throw await zeroChangeError(ctx.db, id, current.updatedAt);
    throw err;
  }
  return record;
}

/**
 * Xoá. Xoá thông điệp đang bật cuối cùng → 409 LAST_ACTIVE_BLESSING (VAL-17); bị sửa giữa lúc đọc
 * và lúc xoá → 409 STALE_WRITE.
 */
export async function deleteBlessing(ctx: AdminContext, id: number): Promise<void> {
  const current = await findBlessing(ctx.db, id);
  if (!current) throw notFound();
  const zeroChanges = new ApiError(409, 'LAST_ACTIVE_BLESSING');
  try {
    await commitWrite(
      ctx,
      [deleteBlessingStatement(ctx.db, id, current.updatedAt)],
      {
        action: 'delete',
        entityType: 'blessing',
        entityId: String(id),
        before: toBlessingAdminItem(current),
        after: null,
      },
      { guard: { index: 0, error: zeroChanges } },
    );
  } catch (err) {
    if (err === zeroChanges) throw await zeroChangeError(ctx.db, id, current.updatedAt);
    throw err;
  }
}

/**
 * Một trang danh sách cho PG-20, mới nhất trước. `total` là số dòng khớp bộ lọc (phân trang);
 * `all_count`, `active_count` không phụ thuộc bộ lọc. Một batch đọc.
 */
export async function listBlessingsForAdmin(
  db: Database,
  query: { filter: BlessingFilter; page: number; pageSize: number },
): Promise<BlessingAdminPage> {
  const [counts, page] = blessingPageStatements(db, query);
  const [countRows, rows] = await db.batch([counts, page]);
  const allCount = Number(countRows[0]?.all ?? 0);
  const activeCount = Number(countRows[0]?.active ?? 0);
  const total =
    query.filter === 'all'
      ? allCount
      : query.filter === 'active'
        ? activeCount
        : allCount - activeCount;
  return {
    items: rows.map(toBlessingAdminItem),
    page: query.page,
    page_size: query.pageSize,
    total,
    all_count: allCount,
    active_count: activeCount,
  };
}
