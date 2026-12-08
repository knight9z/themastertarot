// Body ghi của gói (api-specification.md mục 6.4). `POST` gửi `id`; `PUT` không nhận `id` (lấy từ
// URL, `id` gửi kèm bị bỏ qua) và bắt buộc `expected_updated_at` (mục 3.3). Trường trống là `null`.
// Kiểm tra cần D1 (nhóm, Reader tồn tại) và điều kiện bật hiện (D-11) nằm ở service.
import { z } from 'zod';
import { DELIVERABLES, PACKAGE_METHODS } from '../enums';
import { LIMITS } from '../limits';
import {
  addDuplicateIssues,
  expectedUpdatedAtSchema,
  locTextField,
  routeSlugSchema,
} from './common';

/** Số nguyên ≥ 1 (VAL-14, VAL-21, VAL-22); số lẻ là `invalid_format`, ≤ 0 là `out_of_range`. */
const positiveInt = z.number().int().min(1);

const packageFields = {
  category_id: z.string().min(1),
  name: locTextField(LIMITS.name),
  summary: locTextField(LIMITS.shortText).nullable().default(null),
  description: locTextField(LIMITS.markdown).nullable().default(null),
  // Không có `i_ching` (Q-C11).
  method: z.enum(PACKAGE_METHODS),
  // `null` = "Liên hệ" (EX-11).
  price_vnd: positiveInt.nullable().default(null),
  max_questions: positiveInt.nullable().default(null),
  follow_up_scope: locTextField(LIMITS.shortText).nullable().default(null),
};

// Enum nhỏ, không trùng nên tự có trần (Q-C05).
const deliverables = z
  .array(z.enum(DELIVERABLES))
  .superRefine((values, ctx) => addDuplicateIssues(values, ctx));

// Mỗi Reader một dòng (VAL-20); bỏ chọn là `is_active = false`. Id gửi một tham số JSON nên không
// cần trần theo giới hạn tham số của D1.
const offerings = z
  .array(z.object({ reader_id: z.string().min(1), is_active: z.boolean() }))
  .superRefine((items, ctx) =>
    addDuplicateIssues(
      items.map((o) => o.reader_id),
      ctx,
      'reader_id',
    ),
  );

/**
 * VAL-21: ngày đầu ≤ ngày cuối; lỗi đặt ở ô ngày đầu, nêu cận trên là ngày cuối. Một ô ngày đã sai
 * (vd. 0) thì bỏ qua: zod vẫn chạy refine của object với giá trị sai, so sánh sẽ báo thêm lỗi thừa.
 */
function checkTurnaround(
  value: { turnaround_days_min: number; turnaround_days_max: number },
  ctx: z.RefinementCtx,
): void {
  const { turnaround_days_min: min, turnaround_days_max: max } = value;
  if (!positiveInt.safeParse(min).success || !positiveInt.safeParse(max).success) return;
  if (min > max) {
    ctx.addIssue({
      code: 'custom',
      message: 'out_of_range',
      path: ['turnaround_days_min'],
      params: { max },
    });
  }
}

export const packageCreateSchema = z
  .object({
    id: routeSlugSchema,
    ...packageFields,
    deliverables: deliverables.default([]),
    // Q-A09: mặc định 3 và 5 ngày.
    turnaround_days_min: positiveInt.default(3),
    turnaround_days_max: positiveInt.default(5),
    offerings: offerings.default([]),
    is_active: z.boolean().default(false),
  })
  .superRefine(checkTurnaround);

// PUT thay toàn bộ bản ghi, kể cả kết quả nhận được và Reader nhận gói (mục 3.2).
export const packageUpdateSchema = z
  .object({
    ...packageFields,
    deliverables,
    turnaround_days_min: positiveInt,
    turnaround_days_max: positiveInt,
    offerings,
    is_active: z.boolean(),
    expected_updated_at: expectedUpdatedAtSchema,
  })
  .superRefine(checkTurnaround);

export type PackageCreateInput = z.infer<typeof packageCreateSchema>;
export type PackageUpdateInput = z.infer<typeof packageUpdateSchema>;
