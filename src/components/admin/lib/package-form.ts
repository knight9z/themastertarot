// Dữ liệu của form gói (PG-14): giá trị đang sửa, dựng body gửi API (thuần), kiểm tra phía trình duyệt
// bằng schema dùng chung với server (lỗi mang cùng path với lỗi 400), danh sách kiểm tra đủ nội dung
// (`packages_active_complete`, D-11) tính bằng `packageMissingFields` như danh sách gói, và Reader
// nhận gói (VAL-20: bỏ chọn giữ dòng offering với `is_active = false`).
import { z } from 'zod';
import { ta } from '../../../i18n/t';
import type { PackageReaderChoice } from '../../../shared/admin-views';
import type { PackageRecord } from '../../../shared/api-types';
import type { Deliverable, PackageMethod } from '../../../shared/enums';
import {
  PACKAGE_MISSING_FIELD_ERRORS,
  PACKAGE_MISSING_FIELDS,
  packageMissingFields,
} from '../../../shared/readiness';
import { packageHref } from '../../../shared/routes';
import { packageCreateSchema, packageUpdateSchema } from '../../../shared/schemas/package';
import type { ReadinessItem } from '../ReadinessChecklist';
import { rangeError } from '../RangeField';
import { locTextOf, locTextOrNull, textPair, type TextPair } from './loc-text';

export type PackageFormMode = 'create' | 'edit';

export type OfferingValue = { reader_id: string; is_active: boolean };

/**
 * Giá trị đang sửa. Chữ giữ chuỗi (rỗng = chưa có). Số: `null` = trống, `NaN` = chữ trong ô chưa
 * hợp lệ (NumberField, RangeField) để schema chặn lưu. `method` rỗng = chưa chọn.
 */
export type PackageFormState = {
  /** Đường dẫn trang gói; chỉ gửi khi tạo mới. */
  id: string;
  category_id: string;
  name: TextPair;
  method: PackageMethod | '';
  price_vnd: number | null;
  max_questions: number | null;
  turnaround_days_min: number | null;
  turnaround_days_max: number | null;
  follow_up_scope: TextPair;
  deliverables: Deliverable[];
  summary: TextPair;
  description: TextPair;
  /** Mọi dòng offering đã có (cả đang tắt) cộng Reader vừa chọn, theo thứ tự đã có. */
  offerings: OfferingValue[];
  is_active: boolean;
  /** `updated_at` lúc mở form; chỉ gửi khi sửa. */
  expected_updated_at: string;
};

/**
 * Giá trị ban đầu từ bản ghi (sửa) hoặc form trống (thêm mới: đang ẩn, 3–5 ngày theo Q-A09, nhóm
 * chọn sẵn khi mở từ "Thêm gói vào nhóm này").
 */
export function packageFormState(
  record: PackageRecord | null,
  defaultCategoryId: string | null,
): PackageFormState {
  return {
    id: record?.id ?? '',
    category_id: record?.category_id ?? defaultCategoryId ?? '',
    name: textPair(record?.name ?? null),
    method: record?.method ?? '',
    price_vnd: record?.price_vnd ?? null,
    max_questions: record?.max_questions ?? null,
    turnaround_days_min: record?.turnaround_days_min ?? 3,
    turnaround_days_max: record?.turnaround_days_max ?? 5,
    follow_up_scope: textPair(record?.follow_up_scope ?? null),
    deliverables: record?.deliverables ?? [],
    summary: textPair(record?.summary ?? null),
    description: textPair(record?.description ?? null),
    offerings: (record?.offerings ?? []).map((o) => ({
      reader_id: o.reader_id,
      is_active: o.is_active,
    })),
    is_active: record?.is_active ?? false,
    expected_updated_at: record?.updated_at ?? '',
  };
}

/** Chọn hoặc bỏ chọn một Reader: dòng đã có đổi `is_active` (giữ bản ghi, VAL-20), chưa có thì thêm. */
export function toggleOffering(
  offerings: readonly OfferingValue[],
  readerId: string,
  checked: boolean,
): OfferingValue[] {
  if (!offerings.some((o) => o.reader_id === readerId)) {
    return checked ? [...offerings, { reader_id: readerId, is_active: true }] : [...offerings];
  }
  return offerings.map((o) => (o.reader_id === readerId ? { ...o, is_active: checked } : o));
}

/** Id các Reader đang chọn. */
export const selectedReaderIds = (offerings: readonly OfferingValue[]): string[] =>
  offerings.filter((o) => o.is_active).map((o) => o.reader_id);

/**
 * Tên các Reader sẽ hiện ở trang gói: đã chọn và hồ sơ đang hiện, theo thứ tự Reader. Rỗng thì trang
 * gói ghi "Sắp ra mắt" và không có nút Đặt lịch (EX-10).
 */
export function shownReaderNames(
  offerings: readonly OfferingValue[],
  readers: readonly PackageReaderChoice[],
): string[] {
  const chosen = new Set(selectedReaderIds(offerings));
  return readers.filter((r) => r.isActive && chosen.has(r.id)).map((r) => r.name);
}

/** Body của `POST` (kèm `id`) hoặc `PUT` (kèm `expected_updated_at`), mục 6.4. */
export function packageRequestBody(state: PackageFormState, mode: PackageFormMode) {
  const payload = {
    category_id: state.category_id,
    name: locTextOf(state.name),
    summary: locTextOrNull(state.summary),
    description: locTextOrNull(state.description),
    // Chưa chọn: bỏ trường để schema báo `required` như server.
    method: state.method === '' ? undefined : state.method,
    price_vnd: state.price_vnd,
    max_questions: state.max_questions,
    deliverables: state.deliverables,
    turnaround_days_min: state.turnaround_days_min,
    turnaround_days_max: state.turnaround_days_max,
    follow_up_scope: locTextOrNull(state.follow_up_scope),
    offerings: state.offerings,
    is_active: state.is_active,
  };
  return mode === 'create'
    ? { id: state.id, ...payload }
    : { ...payload, expected_updated_at: state.expected_updated_at };
}

const TURNAROUND_PATHS = new Set(['turnaround_days_min', 'turnaround_days_max']);

/**
 * Kiểm tra trước khi gửi: body dựng từ form qua đúng schema của server (lỗi cùng path, cùng câu).
 * Hai chỗ dùng câu của ô thay cho câu theo mã: chữ sai trong ô giá, ô số câu hỏi (cùng câu lỗi dưới
 * ô, PG-14 "Lỗi dữ liệu"); khoảng ngày sai (trống, < 1, đầu > cuối) gộp thành một lỗi ở ô ngày đầu
 * như RangeField hiện (VAL-21).
 */
export function packageFormSchema(mode: PackageFormMode) {
  const body = mode === 'create' ? packageCreateSchema : packageUpdateSchema;
  return z.custom<PackageFormState>().superRefine((state, ctx) => {
    const numberText: Partial<Record<string, string>> = {
      ...(Number.isNaN(state.price_vnd) && { price_vnd: ta('money.invalid') }),
      ...(Number.isNaN(state.max_questions) && { max_questions: ta('number.invalid') }),
    };
    const range = rangeError(state.turnaround_days_min, state.turnaround_days_max);
    const parsed = body.safeParse(packageRequestBody(state, mode), { reportInput: true });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path.length === 1 ? String(issue.path[0]) : '';
        if (range !== null && TURNAROUND_PATHS.has(key)) continue;
        const text = numberText[key];
        if (text !== undefined) {
          ctx.addIssue({
            code: 'custom',
            message: 'invalid_format',
            path: [key],
            params: { text },
          });
        } else if (key === 'method' && state.method === '') {
          // Enum thiếu giá trị là `invalid_value` (→ "Định dạng chưa đúng."); ô chọn chưa chọn thì
          // báo "Không được để trống." như các ô bắt buộc khác.
          ctx.addIssue({ code: 'custom', message: 'required', path: [key] });
        } else {
          ctx.addIssue({ ...issue });
        }
      }
    }
    if (range !== null) {
      // Mã `invalid_format` để câu của RangeField (`params.text`) được dùng nguyên văn.
      ctx.addIssue({
        code: 'custom',
        message: 'invalid_format',
        path: ['turnaround_days_min'],
        params: { text: range },
      });
    }
  });
}

/** "Xem trên website": chỉ khi gói đã lưu (có id) và đang hiện. */
export function packageViewHref(saved: PackageFormState): string | null {
  return saved.is_active && saved.id !== '' ? packageHref(saved.id) : null;
}

/**
 * Danh sách kiểm tra đủ nội dung (`packages_active_complete`): cùng hàm `packageMissingFields` với
 * số "Còn thiếu N mục" ở danh sách gói; mỗi mục thiếu là link tới ô mang path lỗi 400 tương ứng.
 */
export function packageReadiness(state: PackageFormState): ReadinessItem[] {
  const missing = new Set(
    packageMissingFields({
      summary: state.summary,
      description: state.description,
      deliverables: state.deliverables,
    }),
  );
  return PACKAGE_MISSING_FIELDS.map((field) => ({
    label: ta(`package.ready.${field}`),
    ok: !missing.has(field),
    path: PACKAGE_MISSING_FIELD_ERRORS[field].path,
  }));
}
