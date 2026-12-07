// Dữ liệu form của thông điệp vũ trụ (PG-20, CMP-77): ô Thêm thông điệp và ô sửa ngay trong hàng.
// Thuần: giá trị đang sửa, body gửi API (mục 6.8), kiểm tra trước khi gửi bằng schema của server (lỗi
// cùng path `text.vi`, `text.en`, cùng câu), số đếm theo bộ lọc.
import { z } from 'zod';
import { ta } from '../../../i18n/t';
import type { BlessingAdminItem } from '../../../shared/api-types';
import type { BlessingFilter } from '../../../shared/enums';
import { blessingCreateSchema } from '../../../shared/schemas/blessing';
import type { FieldMeta } from './form-state';
import { locTextOf, textPair, type TextPair } from './loc-text';

export const BLESSINGS_API = '/api/admin/blessings';

export type BlessingFormState = { text: TextPair };

export const blessingFormState = (item: BlessingAdminItem | null): BlessingFormState => ({
  text: textPair(item?.text ?? null),
});

/** Body `POST` (thông điệp mới luôn bật, CMP-77 GĐ). */
export const blessingCreateBody = (state: BlessingFormState) => ({
  text: locTextOf(state.text),
  is_active: true,
});

/** Body `PUT` khi sửa chữ: giữ trạng thái và `updated_at` của bản đang hiện trong danh sách. */
export const blessingUpdateBody = (state: BlessingFormState, item: BlessingAdminItem) => ({
  text: locTextOf(state.text),
  is_active: item.is_active,
  expected_updated_at: item.updated_at,
});

/** Body `PUT` của công tắc: giữ nguyên chữ, đổi `is_active`. */
export const blessingToggleBody = (item: BlessingAdminItem, isActive: boolean) => ({
  text: item.text,
  is_active: isActive,
  expected_updated_at: item.updated_at,
});

/**
 * Kiểm tra trước khi gửi (thêm và sửa): trường chữ của `POST` và `PUT` là cùng một `locTextField`
 * (src/shared/schemas/blessing.ts), nên kiểm body `POST` là đủ (trống, quá 1.000 ký tự).
 */
export const blessingFormSchema = z.custom<BlessingFormState>().superRefine((state, ctx) => {
  const parsed = blessingCreateSchema.safeParse(blessingCreateBody(state), { reportInput: true });
  if (!parsed.success) for (const issue of parsed.error.issues) ctx.addIssue({ ...issue });
});

/** Nhãn các trường cho tóm tắt lỗi và ô sao chép khi 409 STALE_WRITE. */
export const blessingFieldMeta = (): FieldMeta[] => [
  { path: 'text.vi', label: ta('blessings.field.text'), copy: true },
  { path: 'text.en', label: ta('blessings.field.textEn'), copy: true },
];

/** Thông điệp có thuộc bộ lọc không. */
export const inFilter = (item: Pick<BlessingAdminItem, 'is_active'>, filter: BlessingFilter) =>
  filter === 'all' || item.is_active === (filter === 'active');

/** Số thông điệp khớp bộ lọc, từ hai số đếm không phụ thuộc bộ lọc. */
export function filterTotal(filter: BlessingFilter, all: number, active: number): number {
  if (filter === 'all') return all;
  return filter === 'active' ? active : all - active;
}
