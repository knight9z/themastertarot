// Body ghi của hướng dẫn trải bài (api-specification.md mục 6.6). Chỉ có `PUT`: đúng ba hướng dẫn
// tạo sẵn, không tạo hay xoá. Bắt buộc `expected_updated_at` (mục 3.3). Kiểm tra cần D1
// (infographic tồn tại, là ảnh) nằm ở service.
import { z } from 'zod';
import { LIMITS } from '../limits';
import { expectedUpdatedAtSchema, locTextField, uniqueIdsSchema } from './common';

/** Phần Markdown tuỳ chọn; `null` = chưa viết (`option_reader_draws = null` thì web ẩn hướng dẫn). */
const markdown = locTextField(LIMITS.markdown).nullable().default(null);

export const drawGuideUpdateSchema = z.object({
  title: locTextField(LIMITS.name),
  // Quy ước nội dung (Q-C02): Kinh Dịch ghi "Mèo"; API không kiểm tra tên. Chuỗi rỗng coi như không có.
  author: z
    .string()
    .trim()
    .max(LIMITS.name)
    .transform((author) => (author === '' ? null : author))
    .nullable()
    .default(null),
  body: markdown,
  option_reader_draws: markdown,
  option_self_draw: markdown,
  // Thứ tự là thứ tự hiển thị.
  infographic_ids: uniqueIdsSchema(LIMITS.photos),
  expected_updated_at: expectedUpdatedAtSchema,
});

export type DrawGuideUpdateInput = z.infer<typeof drawGuideUpdateSchema>;
