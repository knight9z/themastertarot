// Body ghi của danh mục (api-specification.md mục 6.5): dòng chảy, công cụ, nhóm dịch vụ.
// `POST` gửi `id`; `PUT` không gửi `id` (lấy từ URL) và bắt buộc `expected_updated_at` (mục 3.3).
// Kiểm tra cần D1 (media tồn tại, đúng loại; VAL-13) nằm ở service.
import { z } from 'zod';
import { TOOL_TYPES } from '../enums';
import { LIMITS } from '../limits';
import { expectedUpdatedAtSchema, locTextField, slugSchema, uniqueIdsSchema } from './common';

const lineageFields = {
  name: locTextField(LIMITS.name),
  figure: locTextField(LIMITS.name),
};

export const lineageCreateSchema = z.object({ id: slugSchema, ...lineageFields });
export const lineageUpdateSchema = z.object({
  ...lineageFields,
  expected_updated_at: expectedUpdatedAtSchema,
});

const toolFields = {
  name: locTextField(LIMITS.name),
  type: z.enum(TOOL_TYPES),
};
const photoIds = uniqueIdsSchema(LIMITS.photos);

export const toolCreateSchema = z.object({
  id: slugSchema,
  ...toolFields,
  photo_ids: photoIds.default([]),
});
// PUT thay toàn bộ bản ghi, kể cả danh sách ảnh (mục 3.2).
export const toolUpdateSchema = z.object({
  ...toolFields,
  photo_ids: photoIds,
  expected_updated_at: expectedUpdatedAtSchema,
});

const categoryFields = { name: locTextField(LIMITS.name) };

export const categoryCreateSchema = z.object({ id: slugSchema, ...categoryFields });
export const categoryUpdateSchema = z.object({
  ...categoryFields,
  expected_updated_at: expectedUpdatedAtSchema,
});

export type LineageCreateInput = z.infer<typeof lineageCreateSchema>;
export type LineageUpdateInput = z.infer<typeof lineageUpdateSchema>;
export type ToolCreateInput = z.infer<typeof toolCreateSchema>;
export type ToolUpdateInput = z.infer<typeof toolUpdateSchema>;
export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;
