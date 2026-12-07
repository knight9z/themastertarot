// Body ghi của một khoá nội dung chung (api-specification.md mục 6.6). Chỉ có `PUT` cho 10 khoá tạo
// sẵn (database-design.md mục 5.14), không tạo hay xoá khoá. Bắt buộc `expected_updated_at`.
import { z } from 'zod';
import { SITE_CONTENT_KEYS, type SiteContentKey } from '../enums';
import { LIMITS } from '../limits';
import { expectedUpdatedAtSchema, locTextField } from './common';

export function isSiteContentKey(value: string | undefined): value is SiteContentKey {
  return (SITE_CONTENT_KEYS as readonly (string | undefined)[]).includes(value);
}

export const siteContentUpdateSchema = z.object({
  // `null` ẩn phần đó trên web (riêng `scope_disclaimer`: web hiện câu mặc định). Bắt buộc gửi
  // (kể cả `null`): thiếu trường thì báo lỗi thay vì lặng lẽ xoá nội dung.
  value: locTextField(LIMITS.markdown).nullable(),
  expected_updated_at: expectedUpdatedAtSchema,
});

export type SiteContentUpdateInput = z.infer<typeof siteContentUpdateSchema>;
