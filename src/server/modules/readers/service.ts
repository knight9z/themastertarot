// Hồ sơ Reader (api-specification.md mục 6.3, PG-11, PG-12): tạo hồ sơ trống đang tắt (CON-14,
// CON-17), sửa cả công cụ và ảnh bộ bài (có kiểm tra đụng độ), chỉ bật hiện khi đủ VAL-13 (tính cả
// ảnh công cụ), xoá chỉ khi đang tắt. Không chặn quyền theo Reader (Q-A21). Mọi ghi qua commitWrite.
import type { AppConfig } from '../../../config/config';
import { te } from '../../../i18n/t';
import type { FieldError, MediaRef, ReaderEditView, ReaderRecord } from '../../../shared/api-types';
import type { LocText } from '../../../shared/localized';
import { READER_MISSING_FIELD_ERRORS, readerMissingFields } from '../../../shared/readiness';
import type { ReaderCreateInput, ReaderUpdateInput } from '../../../shared/schemas/reader';
import type { Database } from '../../db/client';
import { ApiError, fieldError, validationFailed, zeroDeleteError } from '../../lib/errors';
import {
  assertFresh,
  commitWrite,
  explainFailedWrite,
  nowIso,
  type AdminContext,
} from '../../lib/write';
import { lastSaved } from '../audit/repository';
import { findLineage } from '../catalog/repository';
import { findMediaByIds, type MediaRow } from '../media/repository';
import { toMediaRef } from '../media/service';
import {
  allReaderToolsStatement,
  deleteInactiveReaderStatement,
  findReader,
  findReaderDeckPhotoIds,
  findReaderOfferings,
  findReaderToolIds,
  findToolsWithPhotoCount,
  insertReaderDeckPhotosStatement,
  insertReaderStatement,
  insertReaderToolsStatement,
  nextReaderSortOrder,
  readerDeckPhotosStatement,
  readerListStatement,
  readerMediaStatement,
  readerStatement,
  readerThumbnailsStatement,
  readerToolIdsStatement,
  readerToolPhotosStatement,
  replaceReaderChildrenStatements,
  updateReaderStatement,
  type ReaderRow,
} from './repository';

/** Một hàng của danh sách Reader quản trị (PG-11). */
export type ReaderAdminItem = {
  id: string;
  displayName: string;
  lineageName: LocText;
  lineageFigure: LocText;
  thumbnail: MediaRef | null;
  isActive: boolean;
  sortOrder: number;
  /** Số mục còn thiếu theo VAL-13 (`readerMissingFields(...).length`). */
  missingCount: number;
};

type ReaderInput = ReaderCreateInput | ReaderUpdateInput;
type MediaById = Map<string, MediaRow>;

// --- Dạng trả về (snake_case, mục 6.3) và ảnh chụp cho audit_log ---

function toReaderRecord(
  cfg: AppConfig,
  row: ReaderRow,
  toolIds: string[],
  mediaById: MediaById,
  deckPhotoIds: string[],
): ReaderRecord {
  const ref = (id: string | null) => {
    const found = id === null ? undefined : mediaById.get(id);
    return found ? toMediaRef(cfg, found) : null;
  };
  return {
    id: row.id,
    display_name: row.displayName,
    lineage_id: row.lineageId,
    short_bio: row.shortBio,
    full_bio: row.fullBio,
    specialties: row.specialties,
    suited_audience: row.suitedAudience,
    tool_ids: toolIds,
    thumbnail: ref(row.thumbnailId),
    intro_audio: ref(row.introAudioId),
    connection_audio: ref(row.connectionAudioId),
    deck_photos: deckPhotoIds.map(ref).filter((p): p is MediaRef => p !== null),
    is_active: row.isActive,
    sort_order: row.sortOrder,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

// Ảnh chụp Reader cho audit_log: media ghi theo id (URL phụ thuộc cấu hình, không cần lưu).
function readerSnapshot(row: ReaderRow, toolIds: string[], deckPhotoIds: string[]) {
  return {
    id: row.id,
    display_name: row.displayName,
    lineage_id: row.lineageId,
    short_bio: row.shortBio,
    full_bio: row.fullBio,
    specialties: row.specialties,
    suited_audience: row.suitedAudience,
    tool_ids: toolIds,
    thumbnail_id: row.thumbnailId,
    intro_audio_id: row.introAudioId,
    connection_audio_id: row.connectionAudioId,
    deck_photo_ids: deckPhotoIds,
    is_active: row.isActive,
    sort_order: row.sortOrder,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

// --- Kiểm tra cần D1 ---

/**
 * Dòng chảy, công cụ, media phải tồn tại; media đúng loại (VAL-16): ảnh đại diện, ảnh bộ bài là
 * ảnh; hai audio là audio và được trỏ cùng một file (Q-A14). Gom mọi lỗi vào một 400. Nếu bật hiện
 * thì kiểm thêm VAL-13 trên công cụ và ảnh mới gửi lên (ảnh bộ bài = ảnh công cụ + ảnh riêng).
 * Trả media đã đọc để dựng bản ghi trả về.
 */
async function validateReader(db: Database, input: ReaderInput): Promise<MediaById> {
  const mediaIds = [
    input.thumbnail_id,
    input.intro_audio_id,
    input.connection_audio_id,
    ...input.deck_photo_ids,
  ].filter((id): id is string => id !== null);
  const [lineage, toolRows, mediaRows] = await Promise.all([
    findLineage(db, input.lineage_id),
    findToolsWithPhotoCount(db, input.tool_ids),
    findMediaByIds(db, [...new Set(mediaIds)]),
  ]);
  const photoCountByTool = new Map(toolRows.map((t) => [t.id, Number(t.photoCount)]));
  const mediaById: MediaById = new Map(mediaRows.map((row) => [row.id, row]));

  const errors: FieldError[] = [];
  if (!lineage) errors.push(fieldError('lineage_id', 'not_found'));
  input.tool_ids.forEach((id, i) => {
    if (!photoCountByTool.has(id)) errors.push(fieldError(`tool_ids.${i}`, 'not_found'));
  });
  const checkMedia = (path: string, id: string | null, kind: MediaRow['kind']) => {
    if (id === null) return;
    const row = mediaById.get(id);
    if (!row) errors.push(fieldError(path, 'not_found'));
    else if (row.kind !== kind) errors.push(fieldError(path, 'wrong_media_kind'));
  };
  checkMedia('thumbnail_id', input.thumbnail_id, 'image');
  checkMedia('intro_audio_id', input.intro_audio_id, 'audio');
  checkMedia('connection_audio_id', input.connection_audio_id, 'audio');
  input.deck_photo_ids.forEach((id, i) => checkMedia(`deck_photo_ids.${i}`, id, 'image'));
  if (errors.length > 0) throw validationFailed(errors);

  if (input.is_active) {
    const toolPhotoCount = input.tool_ids.reduce(
      (sum, id) => sum + (photoCountByTool.get(id) ?? 0),
      0,
    );
    const missing = readerMissingFields({
      shortBio: input.short_bio,
      fullBio: input.full_bio,
      specialties: input.specialties,
      thumbnailId: input.thumbnail_id,
      introAudioId: input.intro_audio_id,
      toolIds: input.tool_ids,
      deckPhotoCount: toolPhotoCount + input.deck_photo_ids.length,
    });
    if (missing.length > 0) {
      throw validationFailed(
        missing.map((field) => {
          const { path, code } = READER_MISSING_FIELD_ERRORS[field];
          return { path, code, message: te(code, code === 'min_items' ? { min: 1 } : undefined) };
        }),
      );
    }
  }
  return mediaById;
}

/** Cột nội dung của `readers` lấy từ body (trừ id, thứ tự, thời gian). */
function contentOf(input: ReaderInput) {
  return {
    displayName: input.display_name,
    lineageId: input.lineage_id,
    shortBio: input.short_bio,
    fullBio: input.full_bio,
    specialties: input.specialties,
    suitedAudience: input.suited_audience,
    thumbnailId: input.thumbnail_id,
    introAudioId: input.intro_audio_id,
    connectionAudioId: input.connection_audio_id,
    isActive: input.is_active,
  };
}

const notFound = () => new ApiError(404, 'NOT_FOUND');

// --- Ghi ---

/** Tạo hồ sơ; mặc định đang tắt, đứng cuối danh sách. Slug đã có → 409 ID_TAKEN. */
export async function createReader(
  ctx: AdminContext,
  input: ReaderCreateInput,
): Promise<ReaderRecord> {
  if (await findReader(ctx.db, input.id)) throw new ApiError(409, 'ID_TAKEN');
  const mediaById = await validateReader(ctx.db, input);
  const at = nowIso(ctx.now());
  const row: ReaderRow = {
    id: input.id,
    ...contentOf(input),
    sortOrder: await nextReaderSortOrder(ctx.db),
    createdAt: at,
    updatedAt: at,
  };
  const statements = [
    insertReaderStatement(ctx.db, row),
    ...(input.tool_ids.length > 0
      ? [insertReaderToolsStatement(ctx.db, row.id, input.tool_ids)]
      : []),
    ...(input.deck_photo_ids.length > 0
      ? [insertReaderDeckPhotosStatement(ctx.db, row.id, input.deck_photo_ids)]
      : []),
  ];
  try {
    await commitWrite(ctx, statements, {
      action: 'create',
      entityType: 'reader',
      entityId: row.id,
      before: null,
      after: readerSnapshot(row, input.tool_ids, input.deck_photo_ids),
    });
  } catch (err) {
    await explainFailedWrite(err, async () => {
      if (await findReader(ctx.db, row.id)) throw new ApiError(409, 'ID_TAKEN');
      await validateReader(ctx.db, input);
    });
  }
  return toReaderRecord(ctx.cfg, row, input.tool_ids, mediaById, input.deck_photo_ids);
}

/** Sửa hồ sơ, thay toàn bộ công cụ và ảnh riêng. `id` trong body (nếu có) bị bỏ qua. */
export async function updateReader(
  ctx: AdminContext,
  id: string,
  input: ReaderUpdateInput,
): Promise<ReaderRecord> {
  const current = await findReader(ctx.db, id);
  if (!current) throw notFound();
  assertFresh(current.updatedAt, input.expected_updated_at);
  const mediaById = await validateReader(ctx.db, input);
  const beforeToolIds = await findReaderToolIds(ctx.db, id);
  const beforeDeckPhotoIds = await findReaderDeckPhotoIds(ctx.db, id);

  const patch = { ...contentOf(input), updatedAt: nowIso(ctx.now()) };
  const next: ReaderRow = { ...current, ...patch };
  // Bảng nối trước, `UPDATE readers` có guard sau cùng: các lệnh bảng nối cùng điều kiện
  // `updated_at`, nên ghi đụng độ thì không lệnh nào đổi dữ liệu.
  const statements = [
    ...replaceReaderChildrenStatements(ctx.db, id, current.updatedAt, {
      toolIds: input.tool_ids,
      deckPhotoIds: input.deck_photo_ids,
    }),
    updateReaderStatement(ctx.db, id, current.updatedAt, patch),
  ];
  const stale = new ApiError(409, 'STALE_WRITE');
  try {
    await commitWrite(
      ctx,
      statements,
      {
        action: 'update',
        entityType: 'reader',
        entityId: id,
        before: readerSnapshot(current, beforeToolIds, beforeDeckPhotoIds),
        after: readerSnapshot(next, input.tool_ids, input.deck_photo_ids),
      },
      { guard: { index: statements.length - 1, error: stale } },
    );
  } catch (err) {
    if (err === stale && !(await findReader(ctx.db, id))) throw notFound();
    await explainFailedWrite(err, () => validateReader(ctx.db, input));
  }
  return toReaderRecord(ctx.cfg, next, input.tool_ids, mediaById, input.deck_photo_ids);
}

/**
 * Xoá hồ sơ đang tắt; đang bật → 409 ACTIVE_CANNOT_DELETE. Media không bị xoá. Ảnh chụp audit có
 * thêm `package_offerings`: các offering bị xoá theo (ON DELETE CASCADE). Hồ sơ bị sửa giữa lúc đọc
 * và lúc xoá → 409 STALE_WRITE, không xoá.
 */
export async function deleteReader(ctx: AdminContext, id: string): Promise<void> {
  const current = await findReader(ctx.db, id);
  if (!current) throw notFound();
  const activeError = new ApiError(409, 'ACTIVE_CANNOT_DELETE');
  if (current.isActive) throw activeError;
  const toolIds = await findReaderToolIds(ctx.db, id);
  const deckPhotoIds = await findReaderDeckPhotoIds(ctx.db, id);
  const packageOfferings = await findReaderOfferings(ctx.db, id);
  try {
    await commitWrite(
      ctx,
      [deleteInactiveReaderStatement(ctx.db, id, current.updatedAt)],
      {
        action: 'delete',
        entityType: 'reader',
        entityId: id,
        before: {
          ...readerSnapshot(current, toolIds, deckPhotoIds),
          package_offerings: packageOfferings.map((o) => ({
            package_id: o.packageId,
            is_active: o.isActive,
          })),
        },
        after: null,
      },
      // Bị bật, bị sửa hoặc bị xoá giữa lúc đọc và lúc ghi: lệnh xoá đổi 0 dòng.
      { guard: { index: 0, error: activeError } },
    );
  } catch (err) {
    if (err === activeError) throw zeroDeleteError(await findReader(ctx.db, id), activeError);
    throw err;
  }
}

// --- Đọc cho trang quản trị ---

/** Danh sách Reader theo thứ tự hiển thị, kèm số mục thiếu theo VAL-13 (PG-11). Một batch đọc. */
export async function listReadersForAdmin(
  db: Database,
  cfg: AppConfig,
): Promise<ReaderAdminItem[]> {
  const [rows, toolRows, thumbnails] = await db.batch([
    readerListStatement(db),
    allReaderToolsStatement(db),
    readerThumbnailsStatement(db),
  ]);
  const toolIdsByReader = new Map<string, string[]>();
  for (const { readerId, toolId } of toolRows) {
    toolIdsByReader.set(readerId, [...(toolIdsByReader.get(readerId) ?? []), toolId]);
  }
  const thumbnailById = new Map(thumbnails.map((m) => [m.id, m]));
  return rows.map((row) => {
    const thumbnail = row.thumbnailId === null ? undefined : thumbnailById.get(row.thumbnailId);
    const missing = readerMissingFields({
      shortBio: row.shortBio,
      fullBio: row.fullBio,
      specialties: row.specialties,
      thumbnailId: row.thumbnailId,
      introAudioId: row.introAudioId,
      toolIds: toolIdsByReader.get(row.id) ?? [],
      deckPhotoCount: Number(row.deckPhotoCount),
    });
    return {
      id: row.id,
      displayName: row.displayName,
      lineageName: row.lineageName,
      lineageFigure: row.lineageFigure,
      thumbnail: thumbnail ? toMediaRef(cfg, thumbnail) : null,
      isActive: row.isActive,
      sortOrder: row.sortOrder,
      missingCount: missing.length,
    };
  });
}

/**
 * Dữ liệu ban đầu của form sửa Reader (PG-12) và thẻ "Hồ sơ của tôi" (T5.7): bản ghi, ảnh của các
 * công cụ đang chọn, lần lưu cuối. Một batch đọc cộng truy vấn lần lưu cuối; không có → null.
 */
export async function getReaderForEdit(
  db: Database,
  cfg: AppConfig,
  id: string,
): Promise<ReaderEditView | null> {
  const [[rows, toolRows, readerMedia, toolPhotoRows, deckPhotoRows], saved] = await Promise.all([
    db.batch([
      readerStatement(db, id),
      readerToolIdsStatement(db, id),
      readerMediaStatement(db, id),
      readerToolPhotosStatement(db, id),
      readerDeckPhotosStatement(db, id),
    ]),
    lastSaved(db, 'reader', id),
  ]);
  const row = rows[0];
  if (!row) return null;
  const deckPhotos = deckPhotoRows.map((r) => r.media);
  const mediaById: MediaById = new Map([...readerMedia, ...deckPhotos].map((m) => [m.id, m]));
  return {
    record: toReaderRecord(
      cfg,
      row,
      toolRows.map((r) => r.toolId),
      mediaById,
      deckPhotos.map((m) => m.id),
    ),
    tool_photos: toolPhotoRows.map((r) => toMediaRef(cfg, r.media)),
    last_saved: saved,
  };
}
