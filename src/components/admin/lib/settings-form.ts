// Dữ liệu của form Cài đặt chung (PG-22, VAL-23): giá trị đang sửa, dựng body `PUT` (thuần; ô không
// bắt buộc để trống → `null`, website ẩn link tương ứng), kiểm tra phía trình duyệt bằng schema dùng
// chung với server. Lỗi của ô link dùng cùng câu với UrlField (urlFieldState, `http://` có câu riêng);
// email sai dạng có câu riêng kèm ví dụ.
// `bookingLinkChanged` quyết định có nhắc thử lại nút Đặt lịch sau khi lưu (EX-20, TR-02).
import { z } from 'zod';
import { ta } from '../../../i18n/t';
import type { SiteSettingsRecord } from '../../../shared/api-types';
import { siteSettingsUpdateSchema } from '../../../shared/schemas/site-settings';
import { urlFieldState } from './url-field';

export type SettingsFormState = {
  booking_form_url: string;
  fanpage_url: string;
  messenger_url: string;
  contact_email: string;
  /** `updated_at` lúc mở form (hoặc lần lưu gần nhất). */
  expected_updated_at: string;
};

/** Ba ô link (UrlField); chỉ link Google Form là bắt buộc. */
export const SETTINGS_URL_FIELDS = ['booking_form_url', 'fanpage_url', 'messenger_url'] as const;
type UrlFieldKey = (typeof SETTINGS_URL_FIELDS)[number];

export const isRequiredUrl = (key: UrlFieldKey): boolean => key === 'booking_form_url';

export const settingsFormState = (record: SiteSettingsRecord): SettingsFormState => ({
  booking_form_url: record.booking_form_url,
  fanpage_url: record.fanpage_url ?? '',
  messenger_url: record.messenger_url ?? '',
  contact_email: record.contact_email ?? '',
  expected_updated_at: record.updated_at,
});

const orNull = (value: string): string | null => value.trim() || null;

/** Body của `PUT /api/admin/site-settings` (api-specification.md mục 6.6): đủ bốn trường. */
export const settingsRequestBody = (state: SettingsFormState) => ({
  booking_form_url: state.booking_form_url.trim(),
  fanpage_url: orNull(state.fanpage_url),
  messenger_url: orNull(state.messenger_url),
  contact_email: orNull(state.contact_email),
  expected_updated_at: state.expected_updated_at,
});

/**
 * Link Google Form đã lưu khác link trước đó: so như server lưu (bỏ khoảng trắng đầu cuối, giữ
 * nguyên hoa thường). Đúng thì nhắc thử lại các nút Đặt lịch và tự sửa danh sách trong Google Form.
 */
export function bookingLinkChanged(prev: string, saved: string): boolean {
  return prev.trim() !== saved.trim();
}

const isUrlField = (key: unknown): key is UrlFieldKey =>
  (SETTINGS_URL_FIELDS as readonly unknown[]).includes(key);

/**
 * Kiểm tra trước khi gửi: body dựng từ form qua đúng schema của server (cùng path). Lỗi định dạng
 * của ô link đổi sang câu của UrlField (thiếu, `http://`, không bắt đầu bằng `https://`, sai dạng)
 * để tóm tắt lỗi và dòng dưới ô nói cùng một câu; lỗi khác (quá dài, email) giữ nguyên.
 */
export function settingsFormSchema() {
  return z.custom<SettingsFormState>().superRefine((state, ctx) => {
    const parsed = siteSettingsUpdateSchema.safeParse(settingsRequestBody(state), {
      reportInput: true,
    });
    if (parsed.success) return;
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === 'contact_email' && issue.code !== 'too_big') {
        // Email sai dạng: câu riêng có ví dụ (bản mẫu PG-22) thay cho "Định dạng chưa đúng".
        ctx.addIssue({
          code: 'custom',
          path: issue.path,
          message: 'invalid_format',
          params: { text: ta('settings.field.email.invalid') },
        });
        continue;
      }
      const error = isUrlField(key)
        ? urlFieldState(state[key], { required: isRequiredUrl(key) }).error
        : null;
      if (error === null) {
        ctx.addIssue({ ...issue });
        continue;
      }
      ctx.addIssue({
        code: 'custom',
        path: issue.path,
        message: error === 'required' ? 'required' : 'invalid_format',
        params: { text: ta(`url.error.${error}`) },
      });
    }
  });
}
