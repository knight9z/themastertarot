// Body ghi của chủ đề (api-specification.md mục 6.5). `POST` gửi `id`; `PUT` không gửi `id` và
// bắt buộc `expected_updated_at` (mục 3.3). Chủ đề tình cảm không bao giờ lưu được (VAL-15, BR-01).
import { z } from 'zod';
import { LIMITS } from '../limits';
import { isRomanceTopic } from '../topics';
import { expectedUpdatedAtSchema, locTextField, slugSchema } from './common';

/** `name.vi` hoặc `name.en` là chủ đề tình cảm → lỗi `romance_topic` tại đúng trường đó. */
const topicName = locTextField(LIMITS.name).superRefine((name, ctx) => {
  for (const lang of ['vi', 'en'] as const) {
    const value: string | undefined = name[lang];
    if (value !== undefined && isRomanceTopic(value)) {
      ctx.addIssue({ code: 'custom', message: 'romance_topic', path: [lang] });
    }
  }
});

export const topicCreateSchema = z.object({ id: slugSchema, name: topicName });
export const topicUpdateSchema = z.object({
  name: topicName,
  expected_updated_at: expectedUpdatedAtSchema,
});

export type TopicCreateInput = z.infer<typeof topicCreateSchema>;
export type TopicUpdateInput = z.infer<typeof topicUpdateSchema>;
