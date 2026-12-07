// Gói dịch vụ (api-specification.md mục 6.4, PG-13, PG-14): tạo, sửa giá, phạm vi, kết quả nhận
// được, mô tả và Reader nhận gói (offerings, có kiểm tra đụng độ); chỉ bật hiện khi đủ
// `packages_active_complete` (D-11); xoá chỉ khi đang tắt. Mọi ghi qua commitWrite.
import { te } from '../../../i18n/t';
import type {
  FieldError,
  FieldErrorCode,
  PackageEditView,
  PackageOffering,
  PackageRecord,
} from '../../../shared/api-types';
import type { LocText } from '../../../shared/localized';
import { PACKAGE_MISSING_FIELD_ERRORS, packageMissingFields } from '../../../shared/readiness';
import type { PackageCreateInput, PackageUpdateInput } from '../../../shared/schemas/package';
import type { Database } from '../../db/client';
import { ApiError } from '../../lib/errors';
import { assertFresh, commitWrite, nowIso, type AdminContext } from '../../lib/write';
import { lastSaved } from '../audit/repository';
import { categoriesStatement, findCategory } from '../catalog/repository';
import {
  activeOfferingReadersStatement,
  deleteInactivePackageStatement,
  findPackage,
  findPackageOfferings,
  findReadersByIds,
  insertOfferingsStatement,
  insertPackageStatement,
  nextPackageSortOrder,
  packageListStatement,
  packageOfferingsStatement,
  packageStatement,
  replaceOfferingsStatements,
  updatePackageStatement,
  type OfferingInput,
  type OfferingRow,
  type PackageRow,
} from './repository';

/** Reader nhận gói trên danh sách quản trị: offering đang bật, kèm cờ hồ sơ đang hiện. */
export type PackageAdminReader = { id: string; displayName: string; isActive: boolean };

/** Một hàng của danh sách gói quản trị (PG-13). */
export type PackageAdminItem = {
  id: string;
  name: LocText;
  /** `null` = "Chưa có giá" (website hiện "Liên hệ", EX-11). */
  priceVnd: number | null;
  isActive: boolean;
  sortOrder: number;
  readers: PackageAdminReader[];
  /** Số mục thiếu để bật hiện (`packageMissingFields(...).length`). */
  missingCount: number;
  /** Không có Reader đang hiện nào nhận gói: website hiện "Sắp ra mắt" nếu gói đang hiện (EX-10). */
  hasNoReaders: boolean;
};

/** Một nhóm dịch vụ và các gói của nó, theo `sort_order` (cả nhóm chưa có gói). */
export type PackageAdminGroup = { id: string; name: LocText; packages: PackageAdminItem[] };

type PackageInput = PackageCreateInput | PackageUpdateInput;
type ReaderBrief = { displayName: string; sortOrder: number };

// --- Dạng trả về (snake_case, mục 6.4) và ảnh chụp cho audit_log ---

const toOffering = (o: OfferingRow): PackageOffering => ({
  reader_id: o.readerId,
  display_name: o.displayName,
  is_active: o.isActive,
});

function toPackageRecord(row: PackageRow, offeringRows: OfferingRow[]): PackageRecord {
  return {
    id: row.id,
    category_id: row.categoryId,
    name: row.name,
    summary: row.summary,
    description: row.description,
    method: row.method,
    price_vnd: row.priceVnd,
    max_questions: row.maxQuestions,
    deliverables: row.deliverables,
    turnaround_days_min: row.turnaroundDaysMin,
    turnaround_days_max: row.turnaroundDaysMax,
    follow_up_scope: row.followUpScope,
    offerings: offeringRows.map(toOffering),
    is_active: row.isActive,
    sort_order: row.sortOrder,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

// Ảnh chụp gói cho audit_log: offering ghi theo id Reader (tên Reader có thể đổi sau).
function packageSnapshot(row: PackageRow, offeringRows: OfferingInput[]) {
  return {
    id: row.id,
    category_id: row.categoryId,
    name: row.name,
    summary: row.summary,
    description: row.description,
    method: row.method,
    price_vnd: row.priceVnd,
    max_questions: row.maxQuestions,
    deliverables: row.deliverables,
    turnaround_days_min: row.turnaroundDaysMin,
    turnaround_days_max: row.turnaroundDaysMax,
    follow_up_scope: row.followUpScope,
    offerings: offeringRows.map((o) => ({ reader_id: o.readerId, is_active: o.isActive })),
    is_active: row.isActive,
    sort_order: row.sortOrder,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}

// --- Kiểm tra cần D1 ---

const fieldError = (path: string, code: FieldErrorCode): FieldError => ({
  path,
  code,
  message: te(code),
});

const validationFailed = (fields: FieldError[]) => new ApiError(400, 'VALIDATION_FAILED', fields);

/**
 * Nhóm và Reader nhận gói phải tồn tại; gom mọi lỗi vào một 400. Nếu bật hiện thì kiểm thêm
 * `packages_active_complete` (D-11). Gói không có Reader chỉ là cảnh báo, không chặn lưu (EX-10).
 * Trả offering theo thứ tự Reader, kèm tên, để dựng bản ghi trả về.
 */
async function validatePackage(db: Database, input: PackageInput): Promise<OfferingRow[]> {
  const [category, readerRows] = await Promise.all([
    findCategory(db, input.category_id),
    findReadersByIds(
      db,
      input.offerings.map((o) => o.reader_id),
    ),
  ]);
  const readerById = new Map<string, ReaderBrief>(readerRows.map((r) => [r.id, r]));

  const errors: FieldError[] = [];
  if (!category) errors.push(fieldError('category_id', 'not_found'));
  input.offerings.forEach((o, i) => {
    if (!readerById.has(o.reader_id))
      errors.push(fieldError(`offerings.${i}.reader_id`, 'not_found'));
  });
  if (errors.length > 0) throw validationFailed(errors);

  if (input.is_active) {
    const missing = packageMissingFields(input);
    if (missing.length > 0) {
      throw validationFailed(
        missing.map((field) => {
          const { path, code } = PACKAGE_MISSING_FIELD_ERRORS[field];
          return { path, code, message: te(code, code === 'min_items' ? { min: 1 } : undefined) };
        }),
      );
    }
  }

  // Cùng thứ tự với `packageOfferingsStatement`: `readers.sort_order`, rồi id (so sánh nhị phân
  // như collation BINARY của SQLite).
  return input.offerings
    .map((o) => ({ o, reader: readerById.get(o.reader_id) as ReaderBrief }))
    .sort(
      (a, b) =>
        a.reader.sortOrder - b.reader.sortOrder ||
        (a.o.reader_id < b.o.reader_id ? -1 : a.o.reader_id > b.o.reader_id ? 1 : 0),
    )
    .map(({ o, reader }) => ({
      readerId: o.reader_id,
      displayName: reader.displayName,
      isActive: o.is_active,
    }));
}

/** Cột nội dung của `packages` lấy từ body (trừ id, thứ tự, thời gian). */
function contentOf(input: PackageInput) {
  return {
    categoryId: input.category_id,
    name: input.name,
    summary: input.summary,
    description: input.description,
    method: input.method,
    priceVnd: input.price_vnd,
    maxQuestions: input.max_questions,
    deliverables: input.deliverables,
    turnaroundDaysMin: input.turnaround_days_min,
    turnaroundDaysMax: input.turnaround_days_max,
    followUpScope: input.follow_up_scope,
    isActive: input.is_active,
  };
}

const offeringInputs = (input: PackageInput): OfferingInput[] =>
  input.offerings.map((o) => ({ readerId: o.reader_id, isActive: o.is_active }));

/**
 * Batch hỏng vì dữ liệu đổi giữa lúc kiểm tra và lúc ghi (khoá chính, khoá ngoại): báo lại đúng lỗi
 * nghiệp vụ thay vì 500. Không lỗi nào khớp thì ném lỗi gốc.
 */
async function explainFailedWrite(err: unknown, recheck: () => Promise<unknown>): Promise<never> {
  if (!(err instanceof ApiError)) await recheck();
  throw err;
}

const notFound = () => new ApiError(404, 'NOT_FOUND');

// --- Ghi ---

/** Tạo gói; mặc định đang tắt, đứng cuối danh sách. Slug đã có → 409 ID_TAKEN. */
export async function createPackage(
  ctx: AdminContext,
  input: PackageCreateInput,
): Promise<PackageRecord> {
  if (await findPackage(ctx.db, input.id)) throw new ApiError(409, 'ID_TAKEN');
  const offeringRows = await validatePackage(ctx.db, input);
  const at = nowIso(ctx.now());
  const row: PackageRow = {
    id: input.id,
    ...contentOf(input),
    sortOrder: await nextPackageSortOrder(ctx.db),
    createdAt: at,
    updatedAt: at,
  };
  const items = offeringInputs(input);
  const statements = [
    insertPackageStatement(ctx.db, row),
    ...(items.length > 0 ? [insertOfferingsStatement(ctx.db, row.id, items)] : []),
  ];
  try {
    await commitWrite(ctx, statements, {
      action: 'create',
      entityType: 'package',
      entityId: row.id,
      before: null,
      after: packageSnapshot(row, offeringRows),
    });
  } catch (err) {
    await explainFailedWrite(err, async () => {
      if (await findPackage(ctx.db, row.id)) throw new ApiError(409, 'ID_TAKEN');
      await validatePackage(ctx.db, input);
    });
  }
  return toPackageRecord(row, offeringRows);
}

/** Sửa gói, thay toàn bộ offering. `id` trong body (nếu có) bị bỏ qua. */
export async function updatePackage(
  ctx: AdminContext,
  id: string,
  input: PackageUpdateInput,
): Promise<PackageRecord> {
  const current = await findPackage(ctx.db, id);
  if (!current) throw notFound();
  assertFresh(current.updatedAt, input.expected_updated_at);
  const offeringRows = await validatePackage(ctx.db, input);
  const beforeOfferings = await findPackageOfferings(ctx.db, id);

  const patch = { ...contentOf(input), updatedAt: nowIso(ctx.now()) };
  const next: PackageRow = { ...current, ...patch };
  // Offering trước, `UPDATE packages` có guard sau cùng: lệnh offering cùng điều kiện
  // `updated_at`, nên ghi đụng độ thì không lệnh nào đổi dữ liệu.
  const statements = [
    ...replaceOfferingsStatements(ctx.db, id, current.updatedAt, offeringInputs(input)),
    updatePackageStatement(ctx.db, id, current.updatedAt, patch),
  ];
  try {
    await commitWrite(
      ctx,
      statements,
      {
        action: 'update',
        entityType: 'package',
        entityId: id,
        before: packageSnapshot(current, beforeOfferings),
        after: packageSnapshot(next, offeringRows),
      },
      { guard: { index: statements.length - 1, error: new ApiError(409, 'STALE_WRITE') } },
    );
  } catch (err) {
    await explainFailedWrite(err, () => validatePackage(ctx.db, input));
  }
  return toPackageRecord(next, offeringRows);
}

/** Xoá gói đang tắt; đang bật → 409 ACTIVE_CANNOT_DELETE. Offering đi theo. */
export async function deletePackage(ctx: AdminContext, id: string): Promise<void> {
  const current = await findPackage(ctx.db, id);
  if (!current) throw notFound();
  const activeError = new ApiError(409, 'ACTIVE_CANNOT_DELETE');
  if (current.isActive) throw activeError;
  const offeringRows = await findPackageOfferings(ctx.db, id);
  try {
    await commitWrite(
      ctx,
      [deleteInactivePackageStatement(ctx.db, id)],
      {
        action: 'delete',
        entityType: 'package',
        entityId: id,
        before: packageSnapshot(current, offeringRows),
        after: null,
      },
      // Bị bật hoặc bị xoá giữa lúc đọc và lúc ghi: lệnh xoá đổi 0 dòng.
      { guard: { index: 0, error: activeError } },
    );
  } catch (err) {
    if (err === activeError && !(await findPackage(ctx.db, id))) throw notFound();
    throw err;
  }
}

// --- Đọc cho trang quản trị ---

/**
 * Gói theo nhóm như trên website (PG-13): mọi nhóm theo `sort_order` (cả nhóm chưa có gói), gói
 * theo `sort_order`, kèm Reader đang nhận, số mục thiếu và cờ "Sắp ra mắt". Một batch đọc.
 */
export async function listPackagesForAdmin(db: Database): Promise<PackageAdminGroup[]> {
  const [categoryRows, packageRows, readerRows] = await db.batch([
    categoriesStatement(db),
    packageListStatement(db),
    activeOfferingReadersStatement(db),
  ]);

  const readersByPackage = new Map<string, PackageAdminReader[]>();
  for (const row of readerRows) {
    const reader = { id: row.readerId, displayName: row.displayName, isActive: row.readerIsActive };
    readersByPackage.set(row.packageId, [...(readersByPackage.get(row.packageId) ?? []), reader]);
  }

  const itemsByCategory = new Map<string, PackageAdminItem[]>();
  for (const row of packageRows) {
    const packageReaders = readersByPackage.get(row.id) ?? [];
    const item: PackageAdminItem = {
      id: row.id,
      name: row.name,
      priceVnd: row.priceVnd,
      isActive: row.isActive,
      sortOrder: row.sortOrder,
      readers: packageReaders,
      missingCount: packageMissingFields(row).length,
      hasNoReaders: !packageReaders.some((r) => r.isActive),
    };
    itemsByCategory.set(row.categoryId, [...(itemsByCategory.get(row.categoryId) ?? []), item]);
  }

  return categoryRows.map((c) => ({
    id: c.id,
    name: c.name,
    packages: itemsByCategory.get(c.id) ?? [],
  }));
}

/**
 * Dữ liệu ban đầu của form sửa gói (PG-14): bản ghi kèm mọi offering (cả đang tắt), lần lưu cuối.
 * Một batch đọc cộng truy vấn lần lưu cuối; không có → null.
 */
export async function getPackageForEdit(db: Database, id: string): Promise<PackageEditView | null> {
  const [[rows, offeringRows], saved] = await Promise.all([
    db.batch([packageStatement(db, id), packageOfferingsStatement(db, id)]),
    lastSaved(db, 'package', id),
  ]);
  const row = rows[0];
  if (!row) return null;
  return { record: toPackageRecord(row, offeringRows), last_saved: saved };
}
