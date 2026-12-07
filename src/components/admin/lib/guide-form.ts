// Dữ liệu của form hướng dẫn trải bài (PG-18): giá trị đang sửa, dựng body `PUT` (thuần), kiểm tra
// phía trình duyệt bằng schema dùng chung với server (lỗi mang cùng path với lỗi 400). Hướng dẫn
// hiện trên website khi và chỉ khi Cách 1 (`option_reader_draws`) có nội dung (database-design 5.11).
import { z } from 'zod';
import type { DrawGuideRecord, MediaRef } from '../../../shared/api-types';
import { drawGuideUpdateSchema } from '../../../shared/schemas/guide';
import { locTextOf, locTextOrNull, textPair, type TextPair } from './loc-text';

/** Giá trị đang sửa. Chữ giữ chuỗi (rỗng = chưa có); infographic giữ `MediaRef` để xem trước. */
export type GuideFormState = {
  title: TextPair;
  author: string;
  body: TextPair;
  option_reader_draws: TextPair;
  option_self_draw: TextPair;
  infographics: MediaRef[];
  /** `updated_at` lúc mở form (hoặc lần lưu gần nhất). */
  expected_updated_at: string;
};

/**
 * Giá trị từ bản ghi. `infographics` là ảnh đã có (của `getGuideForEdit`, hoặc ảnh vừa gửi khi lưu
 * xong); xếp theo `record.infographic_ids`.
 */
export function guideFormState(
  record: DrawGuideRecord,
  infographics: readonly MediaRef[],
): GuideFormState {
  const byId = new Map(infographics.map((photo) => [photo.id, photo]));
  return {
    title: textPair(record.title),
    author: record.author ?? '',
    body: textPair(record.body),
    option_reader_draws: textPair(record.option_reader_draws),
    option_self_draw: textPair(record.option_self_draw),
    infographics: record.infographic_ids.flatMap((id) => byId.get(id) ?? []),
    expected_updated_at: record.updated_at,
  };
}

/** Body của `PUT /api/admin/draw-guides/{method}` (api-specification.md mục 6.6). */
export function guideRequestBody(state: GuideFormState) {
  return {
    title: locTextOf(state.title),
    author: state.author.trim() === '' ? null : state.author,
    body: locTextOrNull(state.body),
    option_reader_draws: locTextOrNull(state.option_reader_draws),
    option_self_draw: locTextOrNull(state.option_self_draw),
    infographic_ids: state.infographics.map((photo) => photo.id),
    expected_updated_at: state.expected_updated_at,
  };
}

/**
 * Website hiện mục này: bản tiếng Việt của Cách 1 có nội dung (trống thì cả mục bị ẩn, DS-134). Chỉ
 * có bản tiếng Anh thì server không lưu (bản tiếng Việt bắt buộc), nên không tính là "sẽ hiện".
 */
export const guideShown = (state: GuideFormState): boolean =>
  state.option_reader_draws.vi.trim() !== '';

/** Kiểm tra trước khi gửi: body dựng từ form qua đúng schema của server (lỗi cùng path, cùng câu). */
export function guideFormSchema() {
  return z.custom<GuideFormState>().superRefine((state, ctx) => {
    const parsed = drawGuideUpdateSchema.safeParse(guideRequestBody(state), { reportInput: true });
    if (!parsed.success) for (const issue of parsed.error.issues) ctx.addIssue({ ...issue });
  });
}
