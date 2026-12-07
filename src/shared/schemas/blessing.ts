// Body ghi của thông điệp vũ trụ (api-specification.md mục 6.8): `text` là `LocText` ≤ 1.000 ký tự
// (mục 3.8). `POST` mặc định đang bật; `PUT` gửi đủ bản ghi kèm `expected_updated_at` (mục 3.3).
import { z } from 'zod';
import { LIMITS } from '../limits';
import { expectedUpdatedAtSchema, locTextField } from './common';

const blessingText = locTextField(LIMITS.blessing);

export const blessingCreateSchema = z.object({
  text: blessingText,
  is_active: z.boolean().default(true),
});

export const blessingUpdateSchema = z.object({
  text: blessingText,
  is_active: z.boolean(),
  expected_updated_at: expectedUpdatedAtSchema,
});

export type BlessingCreateInput = z.infer<typeof blessingCreateSchema>;
export type BlessingUpdateInput = z.infer<typeof blessingUpdateSchema>;
