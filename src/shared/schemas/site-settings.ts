// Body ghi của cài đặt chung (api-specification.md mục 6.6, VAL-23). Chỉ chủ dự án gọi được.
// Bắt buộc gửi đủ bốn trường (kể cả `null`): thiếu trường thì báo lỗi thay vì lặng lẽ xoá link.
import { z } from 'zod';
import { LIMITS } from '../limits';
import { isSettingsUrl } from '../url';
import { expectedUpdatedAtSchema } from './common';

/** URL `https://` hợp lệ theo `isSettingsUrl`. */
const httpsUrl = z
  .string()
  .trim()
  .min(1)
  .max(LIMITS.url)
  .pipe(z.string().refine(isSettingsUrl, { message: 'invalid_format' }));

export const siteSettingsUpdateSchema = z.object({
  booking_form_url: httpsUrl,
  fanpage_url: httpsUrl.nullable(),
  messenger_url: httpsUrl.nullable(),
  contact_email: z.string().trim().min(1).max(LIMITS.email).pipe(z.email()).nullable(),
  expected_updated_at: expectedUpdatedAtSchema,
});

export type SiteSettingsUpdateInput = z.infer<typeof siteSettingsUpdateSchema>;
