// Trường chữ hai ngôn ngữ trong form quản trị: form giữ chuỗi (rỗng = chưa có), body gửi `LocText`
// hoặc `null` (api-specification.md mục 3.1: giá trị trống không dùng chuỗi rỗng). Thuần.
import type { LocText } from '../../../shared/localized';

/** Giá trị đang sửa của một trường `LocText`. */
export type TextPair = { vi: string; en: string };

export const textPair = (value: LocText | null): TextPair => ({
  vi: value?.vi ?? '',
  en: value?.en ?? '',
});

/** Trường bắt buộc: luôn gửi `vi` (trống thì schema báo `required` tại `….vi`); bỏ `en` trống. */
export function locTextOf(value: TextPair): LocText {
  return value.en.trim() === '' ? { vi: value.vi } : { vi: value.vi, en: value.en };
}

/** Trường không bắt buộc: trống ở cả hai bản → `null`; bản tiếng Anh trống thì bỏ. */
export function locTextOrNull(value: TextPair): LocText | null {
  if (value.vi.trim() === '' && value.en.trim() === '') return null;
  return locTextOf(value);
}
