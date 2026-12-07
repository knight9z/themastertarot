// Nội dung chung (api-specification.md mục 6.6, PG-19): sửa từng khoá trong 10 khoá tạo sẵn (có kiểm
// tra đụng độ); `value = null` ẩn phần đó trên web, riêng `scope_disclaimer` web hiện câu mặc định.
// Không tạo hay xoá khoá. Không chặn quyền theo Reader (Q-A21). Mọi ghi qua commitWrite.
import type { SiteContentEditView, SiteContentRecord } from '../../../shared/api-types';
import { SITE_CONTENT_KEYS, type SiteContentKey } from '../../../shared/enums';
import {
  isSiteContentKey,
  type SiteContentUpdateInput,
} from '../../../shared/schemas/site-content';
import type { Database } from '../../db/client';
import { ApiError } from '../../lib/errors';
import { assertFresh, commitWrite, nowIso, type AdminContext } from '../../lib/write';
import { lastSaved } from '../audit/repository';
import {
  findSiteContent,
  listSiteContent,
  updateSiteContentStatement,
  type SiteContentFullRow,
} from './repository';

// Dạng trả về (snake_case, mục 6.6); cũng là ảnh chụp ghi vào audit_log.
function toSiteContentRecord(row: SiteContentFullRow): SiteContentRecord {
  return { key: row.key, value: row.value, updated_at: row.updatedAt };
}

/** Sửa một khoá. `key` đã được nơi gọi kiểm (ngoài 10 khoá → 404); dòng tạo sẵn bị mất cũng 404. */
export async function updateSiteContent(
  ctx: AdminContext,
  key: SiteContentKey,
  input: SiteContentUpdateInput,
): Promise<SiteContentRecord> {
  const current = await findSiteContent(ctx.db, key);
  if (!current) throw new ApiError(404, 'NOT_FOUND');
  assertFresh(current.updatedAt, input.expected_updated_at);
  const patch = { value: input.value, updatedAt: nowIso(ctx.now()) };
  const record = toSiteContentRecord({ ...current, ...patch });
  await commitWrite(
    ctx,
    [updateSiteContentStatement(ctx.db, key, current.updatedAt, patch)],
    {
      action: 'update',
      entityType: 'site_content',
      entityId: key,
      before: toSiteContentRecord(current),
      after: record,
    },
    { guard: { index: 0, error: new ApiError(409, 'STALE_WRITE') } },
  );
  return record;
}

// --- Đọc cho trang quản trị ---

/** 10 khoá theo thứ tự `SITE_CONTENT_KEYS`; khoá trống có `value = null` (PG-19). Một truy vấn đọc. */
export async function listSiteContentForAdmin(db: Database): Promise<SiteContentRecord[]> {
  const rows = await listSiteContent(db);
  return rows
    .sort((a, b) => SITE_CONTENT_KEYS.indexOf(a.key) - SITE_CONTENT_KEYS.indexOf(b.key))
    .map(toSiteContentRecord);
}

/**
 * Dữ liệu ban đầu của form sửa một khoá (PG-19): bản ghi và lần lưu cuối. `key` là tham số đường
 * dẫn thô: ngoài 10 khoá thì trả `null` (trang trả 404) mà không truy vấn D1.
 */
export async function getSiteContentForEdit(
  db: Database,
  key: string,
): Promise<SiteContentEditView | null> {
  if (!isSiteContentKey(key)) return null;
  const [row, saved] = await Promise.all([
    findSiteContent(db, key),
    lastSaved(db, 'site_content', key),
  ]);
  return row ? { record: toSiteContentRecord(row), last_saved: saved } : null;
}
