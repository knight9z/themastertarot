// Mảnh zod dùng lại cho schema ghi của trang quản trị (api-specification.md mục 3.1, 3.8).
// Thuần: chạy được ở trình duyệt (island) lẫn server.
import { z } from 'zod';

/** Slug 2–64 ký tự `a-z`, `0-9`, `-` (khớp `CHECK slug(id)` của D1). */
export const slugSchema = z.string().regex(/^[a-z0-9-]{2,64}$/);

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

/** Danh sách id không trùng, tối đa `max` phần tử; lỗi trùng đặt ở phần tử lặp lại. */
export function uniqueIdsSchema(max: number) {
  return z
    .array(z.string().min(1))
    .max(max)
    .superRefine((ids, ctx) => {
      const seen = new Set<string>();
      ids.forEach((id, index) => {
        if (seen.has(id)) ctx.addIssue({ code: 'custom', message: 'duplicate', path: [index] });
        seen.add(id);
      });
    });
}

/** Mọi `PUT` mang `updated_at` lúc mở form (mục 3.3). */
export const expectedUpdatedAtSchema = z.string().min(1);
