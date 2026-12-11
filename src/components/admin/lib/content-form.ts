// Dữ liệu của form sửa một khoá Nội dung chung (PG-19): giá trị đang sửa, dựng body `PUT` (thuần),
// kiểm tra phía trình duyệt bằng schema dùng chung với server (lỗi mang cùng path với lỗi 400).
// Trống ở cả hai bản thì gửi `value: null` (website ẩn phần đó; riêng `scope_disclaimer` dùng câu
// mặc định).
import { z } from 'zod';
import type { SiteContentRecord } from '../../../shared/api-types';
import { siteContentUpdateSchema } from '../../../shared/schemas/site-content';
import { locTextOrNull, textPair, type TextPair } from './loc-text';

export type ContentFormState = {
  value: TextPair;
  /** `updated_at` lúc mở form (hoặc lần lưu gần nhất). */
  expected_updated_at: string;
};

export const contentFormState = (record: SiteContentRecord): ContentFormState => ({
  value: textPair(record.value),
  expected_updated_at: record.updated_at,
});

/** Body của `PUT /api/admin/site-content/{key}` (api-specification.md mục 6.6). */
export const contentRequestBody = (state: ContentFormState) => ({
  value: locTextOrNull(state.value),
  expected_updated_at: state.expected_updated_at,
});

/**
 * Website hiện nội dung đã nhập: bản tiếng Việt có chữ. Chỉ có bản tiếng Anh thì server không lưu
 * (bản tiếng Việt bắt buộc), nên không tính là có nội dung.
 */
export const contentShown = (state: ContentFormState): boolean => state.value.vi.trim() !== '';

/** Kiểm tra trước khi gửi: body dựng từ form qua đúng schema của server (lỗi cùng path, cùng câu). */
export function contentFormSchema() {
  return z.custom<ContentFormState>().superRefine((state, ctx) => {
    const parsed = siteContentUpdateSchema.safeParse(contentRequestBody(state), {
      reportInput: true,
    });
    if (!parsed.success) for (const issue of parsed.error.issues) ctx.addIssue({ ...issue });
  });
}
