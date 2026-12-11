// Thư viện media (api-specification.md mục 6.9, system-architecture.md mục 5.4): upload ảnh và
// audio lên R2, danh sách có nơi dùng và người upload (D-08), xoá file không còn dùng (D-17).
import { z } from 'zod';
import { mediaUrl, type AppConfig } from '../../../config/config';
import type { MediaListItem, MediaRecord, MediaRef, Paged } from '../../../shared/api-types';
import type { MediaKind } from '../../../shared/enums';
import { LIMITS } from '../../../shared/limits';
import type { Database } from '../../db/client';
import { ApiError, fromZodError } from '../../lib/errors';
import { errorText, log } from '../../lib/logger';
import { commitWrite, explainFailedWrite, nowIso, type AdminContext } from '../../lib/write';
import { detectFileType, FILE_HEAD_BYTES } from './file-type';
import {
  deleteMediaStatement,
  findMedia,
  insertMediaStatement,
  mediaPageStatements,
  mediaUsagesStatement,
  toMediaUsages,
  type MediaRow,
} from './repository';

export type MediaContext = AdminContext & { bucket: R2Bucket };

export type UploadInput = {
  file: File;
  kind: MediaKind;
  width?: string | number;
  height?: string | number;
};

/** Khoá R2 không bao giờ bị ghi đè nên cache được vĩnh viễn (api-specification.md mục 3.7). */
export const MEDIA_CACHE_CONTROL = 'public, max-age=31536000, immutable';

const MAX_DIMENSION = 100000;
const MAX_FILENAME = 255;

// Chuỗi số nguyên đổi thành số; chuỗi rỗng coi như không gửi; giá trị khác giữ nguyên để zod
// báo `invalid_format`.
const dimension = z.preprocess((value) => {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (text === '') return undefined;
  return /^[+-]?\d+$/.test(text) ? Number(text) : value;
}, z.number().int().min(1).max(MAX_DIMENSION).optional());

const dimensionsSchema = z.object({ width: dimension, height: dimension });

function parseDimensions(input: UploadInput): { width: number | null; height: number | null } {
  const parsed = dimensionsSchema.safeParse(
    { width: input.width, height: input.height },
    { reportInput: true },
  );
  if (!parsed.success) throw fromZodError(parsed.error);
  return { width: parsed.data.width ?? null, height: parsed.data.height ?? null };
}

/** Cắt còn 255 code point (khớp `length()` của SQLite); rỗng thì null. */
function originalFilename(name: string): string | null {
  const text = [...name.trim()].slice(0, MAX_FILENAME).join('');
  return text === '' ? null : text;
}

function toMediaRecord(cfg: AppConfig, row: MediaRow): MediaRecord {
  return {
    id: row.id,
    kind: row.kind,
    url: mediaUrl(cfg, row.r2Key),
    content_type: row.contentType,
    size_bytes: row.sizeBytes,
    width: row.width,
    height: row.height,
    original_filename: row.originalFilename,
    uploaded_by: row.uploadedBy,
    created_at: row.createdAt,
  };
}

/** Media đã gắn vào bản ghi, dạng island dùng để hiện ảnh hay nút play (`MediaRef`). */
export function toMediaRef(cfg: AppConfig, row: MediaRow): MediaRef {
  return {
    id: row.id,
    url: mediaUrl(cfg, row.r2Key),
    kind: row.kind,
    original_filename: row.originalFilename,
    content_type: row.contentType,
    size_bytes: row.sizeBytes,
    width: row.width,
    height: row.height,
  };
}

// Ảnh chụp đầy đủ của dòng cho audit_log (snake_case như cột D1).
function auditSnapshot(row: MediaRow) {
  return {
    id: row.id,
    r2_key: row.r2Key,
    kind: row.kind,
    content_type: row.contentType,
    size_bytes: row.sizeBytes,
    width: row.width,
    height: row.height,
    original_filename: row.originalFilename,
    uploaded_by: row.uploadedBy,
    created_at: row.createdAt,
  };
}

/**
 * Kiểm tra dung lượng, loại thật theo magic bytes (phải khớp `kind`), kích thước ảnh và tên file
 * trước khi ghi bất cứ gì; rồi ghi R2, rồi ghi D1 kèm audit. Ghi D1 lỗi thì object R2 thành file
 * mồ côi: ghi log khoá để người bảo trì dọn (database-design.md mục 9).
 */
export async function uploadMedia(ctx: MediaContext, input: UploadInput): Promise<MediaRecord> {
  const { file, kind } = input;
  if (file.size > LIMITS.uploadBytes) throw new ApiError(413, 'FILE_TOO_LARGE');
  const head = new Uint8Array(await file.slice(0, FILE_HEAD_BYTES).arrayBuffer());
  const type = detectFileType(head);
  if (!type || type.kind !== kind) throw new ApiError(415, 'UNSUPPORTED_FILE_TYPE');
  const { width, height } =
    kind === 'image' ? parseDimensions(input) : { width: null, height: null };

  const id = crypto.randomUUID();
  const row: MediaRow = {
    id,
    r2Key: `${kind === 'image' ? 'images' : 'audio'}/${id}.${type.ext}`,
    kind,
    contentType: type.contentType,
    sizeBytes: file.size,
    width,
    height,
    originalFilename: originalFilename(file.name),
    uploadedBy: ctx.user.email,
    createdAt: nowIso(ctx.now()),
  };

  await ctx.bucket.put(row.r2Key, file, {
    httpMetadata: { contentType: type.contentType, cacheControl: MEDIA_CACHE_CONTROL },
  });
  try {
    await commitWrite(ctx, [insertMediaStatement(ctx.db, row)], {
      action: 'create',
      entityType: 'media',
      entityId: id,
      before: null,
      after: auditSnapshot(row),
    });
  } catch (err) {
    log('error', 'media_orphan_r2_object', { r2_key: row.r2Key, error: errorText(err) });
    throw err;
  }
  return toMediaRecord(ctx.cfg, row);
}

/** Một trang media, mới nhất trước, kèm nơi dùng của từng file: đọc trong một batch. */
export async function listMedia(
  db: Database,
  cfg: AppConfig,
  query: { kind?: MediaKind; page: number; pageSize: number },
): Promise<Paged<MediaListItem>> {
  const [total, page] = mediaPageStatements(db, query);
  const [totalRows, rows, usageRows] = await db.batch([total, page, mediaUsagesStatement(db)]);
  const usages = toMediaUsages(
    usageRows,
    rows.map((r) => r.id),
  );
  return {
    items: rows.map((row) => ({ ...toMediaRecord(cfg, row), used_in: usages.get(row.id) ?? [] })),
    page: query.page,
    page_size: query.pageSize,
    total: Number(totalRows[0]?.total ?? 0),
  };
}

/**
 * Xoá file không còn dùng: còn dùng thì 409 IN_USE kèm `usages` (D-17). Nơi dùng tính bằng một
 * truy vấn đơn (cùng câu lệnh với `listMedia`). Xoá dòng D1 kèm audit trước, rồi xoá object R2;
 * xoá R2 lỗi chỉ ghi log, object mồ côi không ảnh hưởng website.
 */
export async function deleteMedia(ctx: MediaContext, id: string): Promise<void> {
  const row = await findMedia(ctx.db, id);
  if (!row) throw new ApiError(404, 'NOT_FOUND');
  const assertUnused = async () => {
    const usages = toMediaUsages(await mediaUsagesStatement(ctx.db), [id]).get(id) ?? [];
    if (usages.length > 0) throw new ApiError(409, 'IN_USE', undefined, usages);
  };
  await assertUnused();

  await commitWrite(
    ctx,
    [deleteMediaStatement(ctx.db, id)],
    {
      action: 'delete',
      entityType: 'media',
      entityId: id,
      before: auditSnapshot(row),
      after: null,
    },
    { guard: { index: 0, error: new ApiError(404, 'NOT_FOUND') } },
    // File được gán ở nơi khác giữa lúc kiểm tra và lúc ghi: khoá ngoại RESTRICT làm batch hỏng
    // (không ghi gì) → kiểm lại để trả 409 IN_USE thay vì 500.
  ).catch((err) => explainFailedWrite(err, assertUnused));
  try {
    await ctx.bucket.delete(row.r2Key);
  } catch (err) {
    log('error', 'media_r2_delete_failed', { r2_key: row.r2Key, error: errorText(err) });
  }
}
