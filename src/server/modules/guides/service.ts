// Hướng dẫn trải bài (api-specification.md mục 6.6, PG-17, PG-18): sửa ba hướng dẫn tạo sẵn kèm
// infographic (có kiểm tra đụng độ). Không tạo hay xoá hướng dẫn. Không chặn quyền theo Reader
// (Q-A21). Mọi ghi qua commitWrite.
import type { AppConfig } from '../../../config/config';
import { te } from '../../../i18n/t';
import type {
  DrawGuideRecord,
  FieldError,
  FieldErrorCode,
  GuideEditView,
} from '../../../shared/api-types';
import { GUIDE_METHODS, type GuideMethod } from '../../../shared/enums';
import type { DrawGuideUpdateInput } from '../../../shared/schemas/guide';
import type { Database } from '../../db/client';
import { ApiError } from '../../lib/errors';
import { assertFresh, commitWrite, nowIso, type AdminContext } from '../../lib/write';
import { lastSaved } from '../audit/repository';
import { findMediaByIds } from '../media/repository';
import { toMediaRef } from '../media/service';
import {
  allInfographicIdsStatement,
  drawGuideStatement,
  drawGuidesStatement,
  findDrawGuide,
  findInfographicIds,
  infographicsStatement,
  replaceInfographicsStatements,
  updateDrawGuideStatement,
  type DrawGuideRow,
} from './repository';

// Dạng trả về (snake_case, mục 6.6); cũng là ảnh chụp ghi vào audit_log (ảnh ghi theo id).
function toDrawGuideRecord(row: DrawGuideRow, infographicIds: string[]): DrawGuideRecord {
  return {
    method: row.method,
    title: row.title,
    author: row.author,
    body: row.body,
    option_reader_draws: row.optionReaderDraws,
    option_self_draw: row.optionSelfDraw,
    infographic_ids: infographicIds,
    updated_at: row.updatedAt,
  };
}

const fieldError = (path: string, code: FieldErrorCode): FieldError => ({
  path,
  code,
  message: te(code),
});

/** Infographic phải tồn tại và là ảnh (VAL-16). Gom mọi lỗi vào một 400. */
async function validateInfographics(db: Database, ids: string[]): Promise<void> {
  const byId = new Map((await findMediaByIds(db, ids)).map((row) => [row.id, row]));
  const errors: FieldError[] = [];
  ids.forEach((id, i) => {
    const row = byId.get(id);
    if (!row) errors.push(fieldError(`infographic_ids.${i}`, 'not_found'));
    else if (row.kind !== 'image')
      errors.push(fieldError(`infographic_ids.${i}`, 'wrong_media_kind'));
  });
  if (errors.length > 0) throw new ApiError(400, 'VALIDATION_FAILED', errors);
}

/**
 * Sửa một hướng dẫn, thay toàn bộ infographic. `method` đã được nơi gọi kiểm (ngoài ba hướng dẫn
 * → 404 trước khi tới đây); dòng tạo sẵn bị mất thì cũng 404.
 */
export async function updateDrawGuide(
  ctx: AdminContext,
  method: GuideMethod,
  input: DrawGuideUpdateInput,
): Promise<DrawGuideRecord> {
  const current = await findDrawGuide(ctx.db, method);
  if (!current) throw new ApiError(404, 'NOT_FOUND');
  assertFresh(current.updatedAt, input.expected_updated_at);
  await validateInfographics(ctx.db, input.infographic_ids);
  const beforeIds = await findInfographicIds(ctx.db, method);

  const patch = {
    title: input.title,
    author: input.author,
    body: input.body,
    optionReaderDraws: input.option_reader_draws,
    optionSelfDraw: input.option_self_draw,
    updatedAt: nowIso(ctx.now()),
  };
  const next: DrawGuideRow = { ...current, ...patch };
  const record = toDrawGuideRecord(next, input.infographic_ids);
  // Ảnh trước, `UPDATE draw_guides` có guard sau cùng: các lệnh ảnh cùng điều kiện `updated_at`,
  // nên ghi đụng độ thì không lệnh nào đổi dữ liệu.
  const statements = [
    ...replaceInfographicsStatements(ctx.db, method, current.updatedAt, input.infographic_ids),
    updateDrawGuideStatement(ctx.db, method, current.updatedAt, patch),
  ];
  try {
    await commitWrite(
      ctx,
      statements,
      {
        action: 'update',
        entityType: 'draw_guide',
        entityId: method,
        before: toDrawGuideRecord(current, beforeIds),
        after: record,
      },
      { guard: { index: statements.length - 1, error: new ApiError(409, 'STALE_WRITE') } },
    );
  } catch (err) {
    // Ảnh bị xoá giữa lúc kiểm tra và lúc ghi: khoá ngoại làm batch hỏng (không ghi gì); báo lại
    // đúng lỗi dữ liệu thay vì 500.
    if (!(err instanceof ApiError)) await validateInfographics(ctx.db, input.infographic_ids);
    throw err;
  }
  return record;
}

// --- Đọc cho trang quản trị ---

const byMethodOrder = (a: DrawGuideRow, b: DrawGuideRow) =>
  GUIDE_METHODS.indexOf(a.method) - GUIDE_METHODS.indexOf(b.method);

/**
 * Ba hướng dẫn theo thứ tự tarot, astrology, i_ching (PG-17). Hướng dẫn "đang trống" khi
 * `option_reader_draws = null` (trang công khai ẩn mục đó). Một batch đọc.
 */
export async function listGuidesForAdmin(db: Database): Promise<DrawGuideRecord[]> {
  const [rows, infographicRows] = await db.batch([
    drawGuidesStatement(db),
    allInfographicIdsStatement(db),
  ]);
  const idsByMethod = new Map<GuideMethod, string[]>();
  for (const { method, mediaId } of infographicRows) {
    idsByMethod.set(method, [...(idsByMethod.get(method) ?? []), mediaId]);
  }
  return [...rows]
    .sort(byMethodOrder)
    .map((row) => toDrawGuideRecord(row, idsByMethod.get(row.method) ?? []));
}

/**
 * Dữ liệu ban đầu của form sửa hướng dẫn (PG-18): bản ghi, ảnh infographic, lần lưu cuối. Một batch
 * đọc cộng truy vấn lần lưu cuối. Ba dòng được tạo sẵn bằng migration, nên thiếu dòng là lỗi dữ liệu.
 */
export async function getGuideForEdit(
  db: Database,
  cfg: AppConfig,
  method: GuideMethod,
): Promise<GuideEditView> {
  const [[rows, infographicRows], saved] = await Promise.all([
    db.batch([drawGuideStatement(db, method), infographicsStatement(db, method)]),
    lastSaved(db, 'draw_guide', method),
  ]);
  const row = rows[0];
  if (!row) throw new Error(`Thiếu dòng draw_guides tạo sẵn: ${method}`);
  const infographics = infographicRows.map((r) => r.media);
  return {
    record: toDrawGuideRecord(
      row,
      infographics.map((m) => m.id),
    ),
    infographics: infographics.map((m) => toMediaRef(cfg, m)),
    last_saved: saved,
  };
}
