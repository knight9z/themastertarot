// Body ghi của cài đặt chung (api-specification.md mục 6.6, VAL-23). Chỉ chủ dự án gọi được.
// Bắt buộc gửi đủ bốn trường (kể cả `null`): thiếu trường thì báo lỗi thay vì lặng lẽ xoá link.
import { z } from 'zod';
import { canParseUrl } from '../url';
import { expectedUpdatedAtSchema } from './common';

const URL_MAX = 2048;
const EMAIL_MAX = 254;

/** URL `https://` hợp lệ, không khoảng trắng (khớp `CHECK ... LIKE 'https://_%'` của D1). */
const httpsUrl = z
  .string()
  .trim()
  .min(1)
  .max(URL_MAX)
  .pipe(
    z.string().refine((value) => /^https:\/\/\S+$/.test(value) && canParseUrl(value), {
      message: 'invalid_format',
    }),
  );

export const siteSettingsUpdateSchema = z.object({
  booking_form_url: httpsUrl,
  fanpage_url: httpsUrl.nullable(),
  messenger_url: httpsUrl.nullable(),
  contact_email: z.string().trim().min(1).max(EMAIL_MAX).pipe(z.email()).nullable(),
  expected_updated_at: expectedUpdatedAtSchema,
});

export type SiteSettingsUpdateInput = z.infer<typeof siteSettingsUpdateSchema>;
