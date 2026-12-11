// Danh mục dùng chung (api-specification.md mục 6.5, PG-15): dòng chảy, công cụ (kèm ảnh bộ bài),
// nhóm dịch vụ. Tạo, sửa (có kiểm tra đụng độ), xoá (chặn khi đang dùng, D-17); bớt ảnh công cụ
// không được làm Reader đang hiện mất hết ảnh bộ bài (VAL-13). Mọi ghi đi qua commitWrite.
import type { AppConfig } from '../../../config/config';
import { te } from '../../../i18n/t';
import type {
  CatalogAdminView,
  CategoryRecord,
  FieldError,
  LineageRecord,
  ToolRecord,
  Usage,
} from '../../../shared/api-types';
import type {
  CategoryCreateInput,
  CategoryUpdateInput,
  LineageCreateInput,
  LineageUpdateInput,
  ToolCreateInput,
  ToolUpdateInput,
} from '../../../shared/schemas/catalog';
import type { Database } from '../../db/client';
import { categories, lineages, tools } from '../../db/schema';
import { ApiError, fieldError, validationFailed } from '../../lib/errors';
import {
  assertFresh,
  commitWrite,
  explainFailedWrite,
  nowIso,
  type AdminContext,
} from '../../lib/write';
import { findMediaByIds, type MediaRow } from '../media/repository';
import { toMediaRef } from '../media/service';
import {
  categoriesStatement,
  categoryUsagesStatement,
  deleteCategoryStatement,
  deleteLineageStatement,
  deleteToolStatement,
  findCategory,
  findLineage,
  findTool,
  findToolPhotoIds,
  groupUsages,
  insertCategoryStatement,
  insertLineageStatement,
  insertToolPhotosStatement,
  insertToolStatement,
  lineagesStatement,
  lineageUsagesStatement,
  nextSortOrder,
  readersLosingDeckPhotos,
  replaceToolPhotosStatements,
  toolPhotosStatement,
  toolsStatement,
  toolUsagesStatement,
  updateCategoryStatement,
  updateLineageStatement,
  updateToolStatement,
  type CategoryRow,
  type LineageRow,
  type ToolRow,
  type UsageRow,
} from './repository';

// --- Dạng trả về (snake_case, mục 6.5); cũng là ảnh chụp ghi vào audit_log ---

function toLineageRecord(row: LineageRow): LineageRecord {
  return {
    id: row.id,
    name: row.name,
    figure: row.figure,
    sort_order: row.sortOrder,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

function toCategoryRecord(row: CategoryRow): CategoryRecord {
  return {
    id: row.id,
    name: row.name,
    sort_order: row.sortOrder,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

function toToolRecord(cfg: AppConfig, row: ToolRow, photos: MediaRow[]): ToolRecord {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    photos: photos.map((p) => toMediaRef(cfg, p)),
    sort_order: row.sortOrder,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

// Ảnh chụp công cụ cho audit_log: ảnh ghi theo id (URL phụ thuộc cấu hình, không cần lưu).
function toolSnapshot(row: ToolRow, photoIds: string[]) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    photo_ids: photoIds,
    sort_order: row.sortOrder,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

// --- Quy tắc chung ---

/**
 * Ảnh công cụ phải tồn tại và là ảnh (VAL-16). Trả dòng media theo đúng thứ tự `photoIds`.
 * Mọi phần tử sai gom vào một 400 (`photo_ids.<i>`).
 */
async function loadToolPhotos(db: Database, photoIds: string[]): Promise<MediaRow[]> {
  const byId = new Map((await findMediaByIds(db, photoIds)).map((row) => [row.id, row]));
  const errors: FieldError[] = [];
  const rows: MediaRow[] = [];
  photoIds.forEach((id, i) => {
    const row = byId.get(id);
    if (!row) errors.push(fieldError(`photo_ids.${i}`, 'not_found'));
    else if (row.kind !== 'image') errors.push(fieldError(`photo_ids.${i}`, 'wrong_media_kind'));
    else rows.push(row);
  });
  if (errors.length > 0) throw validationFailed(errors);
  return rows;
}

/**
 * Tạo bản ghi có slug do người dùng chọn: slug đã có → 409 ID_TAKEN. Nếu người khác tạo cùng slug
 * giữa lúc kiểm tra và lúc ghi, batch hỏng vì khoá chính (không ghi gì) và cũng trả ID_TAKEN.
 */
async function createWithSlug(
  exists: () => Promise<unknown>,
  write: () => Promise<unknown>,
): Promise<void> {
  if (await exists()) throw new ApiError(409, 'ID_TAKEN');
  try {
    await write();
  } catch (err) {
    if (!(err instanceof ApiError) && (await exists())) throw new ApiError(409, 'ID_TAKEN');
    throw err;
  }
}

/**
 * Xoá mục danh mục: còn dùng → 409 IN_USE kèm `usages` (D-17). Nếu mục được gán ở nơi khác giữa
 * lúc kiểm tra và lúc ghi, khoá ngoại RESTRICT làm batch hỏng (không ghi gì) và cũng trả IN_USE.
 */
async function deleteUnused(
  usagesOf: () => Promise<Usage[]>,
  write: () => Promise<unknown>,
): Promise<void> {
  const usages = await usagesOf();
  if (usages.length > 0) throw new ApiError(409, 'IN_USE', undefined, usages);
  try {
    await write();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const now = await usagesOf();
    if (now.length > 0) throw new ApiError(409, 'IN_USE', undefined, now);
    throw err;
  }
}

const notFound = () => new ApiError(404, 'NOT_FOUND');
const staleGuard = (index: number) => ({ index, error: new ApiError(409, 'STALE_WRITE') });
const notFoundGuard = () => ({ index: 0, error: notFound() });

async function usagesFrom(
  rows: Promise<UsageRow[]>,
  id: string,
  entityType: Usage['entity_type'],
): Promise<Usage[]> {
  return groupUsages(await rows, entityType).get(id) ?? [];
}

// --- Dòng chảy ---

export async function createLineage(
  ctx: AdminContext,
  input: LineageCreateInput,
): Promise<LineageRecord> {
  const at = nowIso(ctx.now());
  const row: LineageRow = {
    id: input.id,
    name: input.name,
    figure: input.figure,
    sortOrder: await nextSortOrder(ctx.db, lineages),
    createdAt: at,
    updatedAt: at,
  };
  const record = toLineageRecord(row);
  await createWithSlug(
    () => findLineage(ctx.db, row.id),
    () =>
      commitWrite(ctx, [insertLineageStatement(ctx.db, row)], {
        action: 'create',
        entityType: 'lineage',
        entityId: row.id,
        before: null,
        after: record,
      }),
  );
  return record;
}

export async function updateLineage(
  ctx: AdminContext,
  id: string,
  input: LineageUpdateInput,
): Promise<LineageRecord> {
  const current = await findLineage(ctx.db, id);
  if (!current) throw notFound();
  assertFresh(current.updatedAt, input.expected_updated_at);
  const next: LineageRow = {
    ...current,
    name: input.name,
    figure: input.figure,
    updatedAt: nowIso(ctx.now()),
  };
  const record = toLineageRecord(next);
  await commitWrite(
    ctx,
    [updateLineageStatement(ctx.db, id, current.updatedAt, next)],
    {
      action: 'update',
      entityType: 'lineage',
      entityId: id,
      before: toLineageRecord(current),
      after: record,
    },
    { guard: staleGuard(0) },
  );
  return record;
}

export async function deleteLineage(ctx: AdminContext, id: string): Promise<void> {
  const current = await findLineage(ctx.db, id);
  if (!current) throw notFound();
  await deleteUnused(
    () => usagesFrom(lineageUsagesStatement(ctx.db, id), id, 'reader'),
    () =>
      commitWrite(
        ctx,
        [deleteLineageStatement(ctx.db, id)],
        {
          action: 'delete',
          entityType: 'lineage',
          entityId: id,
          before: toLineageRecord(current),
          after: null,
        },
        { guard: notFoundGuard() },
      ),
  );
}

// --- Công cụ ---

export async function createTool(ctx: AdminContext, input: ToolCreateInput): Promise<ToolRecord> {
  const photos = await loadToolPhotos(ctx.db, input.photo_ids);
  const at = nowIso(ctx.now());
  const row: ToolRow = {
    id: input.id,
    name: input.name,
    type: input.type,
    sortOrder: await nextSortOrder(ctx.db, tools),
    createdAt: at,
    updatedAt: at,
  };
  const statements =
    input.photo_ids.length > 0
      ? [
          insertToolStatement(ctx.db, row),
          insertToolPhotosStatement(ctx.db, row.id, input.photo_ids),
        ]
      : [insertToolStatement(ctx.db, row)];
  await createWithSlug(
    () => findTool(ctx.db, row.id),
    // Ảnh bị xoá giữa lúc kiểm tra và lúc ghi: khoá ngoại làm batch hỏng → 400 not_found.
    () =>
      commitWrite(ctx, statements, {
        action: 'create',
        entityType: 'tool',
        entityId: row.id,
        before: null,
        after: toolSnapshot(row, input.photo_ids),
      }).catch((err) => explainFailedWrite(err, () => loadToolPhotos(ctx.db, input.photo_ids))),
  );
  return toToolRecord(ctx.cfg, row, photos);
}

/**
 * Sửa công cụ, thay toàn bộ ảnh. Bớt hết ảnh mà có Reader đang hiện chỉ còn ảnh bộ bài từ công cụ
 * này → 400 `photo_ids` `min_items`, thông báo nêu tên các Reader đó (VAL-13).
 */
export async function updateTool(
  ctx: AdminContext,
  id: string,
  input: ToolUpdateInput,
): Promise<ToolRecord> {
  const current = await findTool(ctx.db, id);
  if (!current) throw notFound();
  assertFresh(current.updatedAt, input.expected_updated_at);
  const photos = await loadToolPhotos(ctx.db, input.photo_ids);
  if (input.photo_ids.length === 0) {
    const losing = await readersLosingDeckPhotos(ctx.db, id);
    if (losing.length > 0) {
      const readers = losing.map((r) => r.displayName).join(', ');
      throw new ApiError(400, 'VALIDATION_FAILED', [
        { path: 'photo_ids', code: 'min_items', message: te('tool_photos_in_use', { readers }) },
      ]);
    }
  }
  const beforePhotoIds = await findToolPhotoIds(ctx.db, id);

  const next: ToolRow = {
    ...current,
    name: input.name,
    type: input.type,
    updatedAt: nowIso(ctx.now()),
  };
  // Ảnh trước, `UPDATE tools` có guard sau cùng: các lệnh ảnh cùng điều kiện `updated_at`.
  const statements = [
    ...replaceToolPhotosStatements(ctx.db, id, current.updatedAt, input.photo_ids),
    updateToolStatement(ctx.db, id, current.updatedAt, next),
  ];
  const stale = staleGuard(statements.length - 1);
  try {
    await commitWrite(
      ctx,
      statements,
      {
        action: 'update',
        entityType: 'tool',
        entityId: id,
        before: toolSnapshot(current, beforePhotoIds),
        after: toolSnapshot(next, input.photo_ids),
      },
      { guard: stale },
    );
  } catch (err) {
    // Công cụ bị xoá giữa chừng → 404; ảnh bị xoá giữa chừng (khoá ngoại) → 400 not_found.
    if (err === stale.error && !(await findTool(ctx.db, id))) throw notFound();
    await explainFailedWrite(err, () => loadToolPhotos(ctx.db, input.photo_ids));
  }
  return toToolRecord(ctx.cfg, next, photos);
}

export async function deleteTool(ctx: AdminContext, id: string): Promise<void> {
  const current = await findTool(ctx.db, id);
  if (!current) throw notFound();
  const photoIds = await findToolPhotoIds(ctx.db, id);
  await deleteUnused(
    () => usagesFrom(toolUsagesStatement(ctx.db, id), id, 'reader'),
    () =>
      commitWrite(
        ctx,
        [deleteToolStatement(ctx.db, id)],
        {
          action: 'delete',
          entityType: 'tool',
          entityId: id,
          before: toolSnapshot(current, photoIds),
          after: null,
        },
        { guard: notFoundGuard() },
      ),
  );
}

// --- Nhóm dịch vụ ---

export async function createCategory(
  ctx: AdminContext,
  input: CategoryCreateInput,
): Promise<CategoryRecord> {
  const at = nowIso(ctx.now());
  const row: CategoryRow = {
    id: input.id,
    name: input.name,
    sortOrder: await nextSortOrder(ctx.db, categories),
    createdAt: at,
    updatedAt: at,
  };
  const record = toCategoryRecord(row);
  await createWithSlug(
    () => findCategory(ctx.db, row.id),
    () =>
      commitWrite(ctx, [insertCategoryStatement(ctx.db, row)], {
        action: 'create',
        entityType: 'category',
        entityId: row.id,
        before: null,
        after: record,
      }),
  );
  return record;
}

export async function updateCategory(
  ctx: AdminContext,
  id: string,
  input: CategoryUpdateInput,
): Promise<CategoryRecord> {
  const current = await findCategory(ctx.db, id);
  if (!current) throw notFound();
  assertFresh(current.updatedAt, input.expected_updated_at);
  const next: CategoryRow = { ...current, name: input.name, updatedAt: nowIso(ctx.now()) };
  const record = toCategoryRecord(next);
  await commitWrite(
    ctx,
    [updateCategoryStatement(ctx.db, id, current.updatedAt, next)],
    {
      action: 'update',
      entityType: 'category',
      entityId: id,
      before: toCategoryRecord(current),
      after: record,
    },
    { guard: staleGuard(0) },
  );
  return record;
}

export async function deleteCategory(ctx: AdminContext, id: string): Promise<void> {
  const current = await findCategory(ctx.db, id);
  if (!current) throw notFound();
  await deleteUnused(
    () => usagesFrom(categoryUsagesStatement(ctx.db, id), id, 'package'),
    () =>
      commitWrite(
        ctx,
        [deleteCategoryStatement(ctx.db, id)],
        {
          action: 'delete',
          entityType: 'category',
          entityId: id,
          before: toCategoryRecord(current),
          after: null,
        },
        { guard: notFoundGuard() },
      ),
  );
}

// --- Trang Danh mục ---

/**
 * Ba danh sách theo thứ tự hiển thị, mỗi mục kèm nơi đang dùng; công cụ kèm ảnh. Một batch đọc.
 * Dữ liệu ban đầu của `CatalogList` (PG-15) và danh sách dòng chảy, công cụ cho `ReaderForm`.
 */
export async function listCatalogForAdmin(db: Database, cfg: AppConfig): Promise<CatalogAdminView> {
  const [lineageRows, toolRows, categoryRows, photoRows, lineageUse, toolUse, categoryUse] =
    await db.batch([
      lineagesStatement(db),
      toolsStatement(db),
      categoriesStatement(db),
      toolPhotosStatement(db),
      lineageUsagesStatement(db),
      toolUsagesStatement(db),
      categoryUsagesStatement(db),
    ]);
  const lineageUsages = groupUsages(lineageUse, 'reader');
  const toolUsages = groupUsages(toolUse, 'reader');
  const categoryUsages = groupUsages(categoryUse, 'package');
  const photosByTool = new Map<string, MediaRow[]>();
  for (const { toolId, media } of photoRows) {
    photosByTool.set(toolId, [...(photosByTool.get(toolId) ?? []), media]);
  }
  return {
    lineages: lineageRows.map((row) => ({
      ...toLineageRecord(row),
      usages: lineageUsages.get(row.id) ?? [],
    })),
    tools: toolRows.map((row) => ({
      ...toToolRecord(cfg, row, photosByTool.get(row.id) ?? []),
      usages: toolUsages.get(row.id) ?? [],
    })),
    categories: categoryRows.map((row) => ({
      ...toCategoryRecord(row),
      usages: categoryUsages.get(row.id) ?? [],
    })),
  };
}
