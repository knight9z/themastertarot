// Mảnh zod dùng lại cho schema ghi của trang quản trị (api-specification.md mục 3.1, 3.8).
// Thuần: chạy được ở trình duyệt (island) lẫn server.
import { z } from 'zod';

/** Slug 2–64 ký tự `a-z`, `0-9`, `-` (khớp `CHECK slug(id)` của D1). */
export const slugSchema = z.string().regex(/^[a-z0-9-]{2,64}$/);

/**
 * Slug của thực thể có trang tạo mới `/admin/<loại>/new` (Reader, gói): `new` được giữ chỗ (D-20),
 * lỗi `invalid_format` như slug sai dạng.
 */
export const routeSlugSchema = slugSchema.refine((id) => id !== 'new', {
  message: 'invalid_format',
});

/**
 * `LocText` có trần độ dài: `vi` bắt buộc (bỏ khoảng trắng hai đầu, không rỗng), `en` tuỳ chọn;
 * `en` rỗng coi như không có (mục 3.1: giá trị trống không dùng chuỗi rỗng).
 */
export function locTextField(max: number) {
  return z
    .object({
      vi: z.string().trim().min(1).max(max),
      en: z.string().trim().max(max).optional(),
    })
    .transform(({ vi, en }) => (en ? { vi, en } : { vi }));
}

/**
 * `LocList` có trần: tối đa `maxItems` dòng, mỗi dòng bỏ khoảng trắng hai đầu, không rỗng, tối đa
 * `maxLength` ký tự; `en` rỗng coi như không có (mục 3.1).
 */
export function locListField(maxItems: number, maxLength: number) {
  const items = z.array(z.string().trim().min(1).max(maxLength)).max(maxItems);
  return z
    .object({ vi: items, en: items.optional() })
    .transform(({ vi, en }) => (en && en.length > 0 ? { vi, en } : { vi }));
}

/**
 * Báo `duplicate` ở mỗi phần tử có khoá đã gặp trước đó; `field` (nếu có) là trường của phần tử
 * mang khoá, để lỗi trỏ đúng ô (vd. `offerings.1.reader_id`).
 */
export function addDuplicateIssues(
  keys: readonly string[],
  ctx: z.RefinementCtx,
  field?: string,
): void {
  const seen = new Set<string>();
  keys.forEach((key, index) => {
    if (seen.has(key)) {
      const path = field === undefined ? [index] : [index, field];
      ctx.addIssue({ code: 'custom', message: 'duplicate', path });
    }
    seen.add(key);
  });
}

/** Danh sách id không trùng, tối đa `max` phần tử; lỗi trùng đặt ở phần tử lặp lại. */
export function uniqueIdsSchema(max: number) {
  return z
    .array(z.string().min(1))
    .max(max)
    .superRefine((ids, ctx) => addDuplicateIssues(ids, ctx));
}

/** Mọi `PUT` mang `updated_at` lúc mở form (mục 3.3). */
export const expectedUpdatedAtSchema = z.string().min(1);
