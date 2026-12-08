// Body ghi của Reader (api-specification.md mục 6.3). `POST` gửi `id`; `PUT` không nhận `id` (lấy từ
// URL, `id` gửi kèm bị bỏ qua) và bắt buộc `expected_updated_at` (mục 3.3). Trường trống là `null`.
// Kiểm tra cần D1 (dòng chảy, công cụ, media tồn tại và đúng loại; VAL-13) nằm ở service.
import { z } from 'zod';
import { LIMITS } from '../limits';
import type { LocList } from '../localized';
import { isRomanceTopic } from '../topics';
import {
  expectedUpdatedAtSchema,
  locListField,
  locTextField,
  routeSlugSchema,
  uniqueIdsSchema,
} from './common';

const mediaId = z.string().min(1).nullable().default(null);
const locList = locListField(LIMITS.listItems, LIMITS.listItem).nullable().default(null);

/**
 * "Sở trường" hiện dưới dạng chủ đề Reader nhận xem, nên cũng không được có chủ đề tình cảm (VAL-15,
 * BR-01): lỗi `romance_topic` tại đúng dòng (`specialties.vi.2`).
 */
const specialties = locListField(LIMITS.listItems, LIMITS.listItem)
  .superRefine((list: LocList, ctx) => {
    for (const lang of ['vi', 'en'] as const) {
      list[lang]?.forEach((item, i) => {
        if (isRomanceTopic(item)) {
          ctx.addIssue({ code: 'custom', message: 'romance_topic', path: [lang, i] });
        }
      });
    }
  })
  .nullable()
  .default(null);

const readerFields = {
  display_name: z.string().trim().min(1).max(LIMITS.displayName),
  lineage_id: z.string().min(1),
  short_bio: locTextField(LIMITS.shortText).nullable().default(null),
  full_bio: locTextField(LIMITS.markdown).nullable().default(null),
  specialties,
  suited_audience: locList,
  thumbnail_id: mediaId,
  // Hai trường audio được trỏ cùng một media (Q-A14).
  intro_audio_id: mediaId,
  connection_audio_id: mediaId,
};
// Danh mục công cụ nhỏ; trần chỉ để giữ số tham số của truy vấn kiểm tra dưới giới hạn D1.
const toolIds = uniqueIdsSchema(LIMITS.listItems);
// Thứ tự là thứ tự hiển thị.
const deckPhotoIds = uniqueIdsSchema(LIMITS.photos);

export const readerCreateSchema = z.object({
  id: routeSlugSchema,
  ...readerFields,
  tool_ids: toolIds.default([]),
  deck_photo_ids: deckPhotoIds.default([]),
  is_active: z.boolean().default(false),
});

// PUT thay toàn bộ bản ghi, kể cả công cụ và ảnh bộ bài (mục 3.2).
export const readerUpdateSchema = z.object({
  ...readerFields,
  tool_ids: toolIds,
  deck_photo_ids: deckPhotoIds,
  is_active: z.boolean(),
  expected_updated_at: expectedUpdatedAtSchema,
});

export type ReaderCreateInput = z.infer<typeof readerCreateSchema>;
export type ReaderUpdateInput = z.infer<typeof readerUpdateSchema>;
