// Body của `PUT /api/admin/sort-order/{collection}` (api-specification.md mục 6.7). Không có
// `expected_updated_at`: thứ tự gửi sau cùng được giữ. Kiểm "đúng và đủ id của collection" cần D1,
// nằm ở service.
import { z } from 'zod';
import { addDuplicateIssues } from './common';

export const SORTABLE_COLLECTIONS = [
  'readers',
  'packages',
  'categories',
  'lineages',
  'tools',
  'topics',
] as const;

export type SortableCollection = (typeof SORTABLE_COLLECTIONS)[number];

export function isSortableCollection(value: string | undefined): value is SortableCollection {
  return (SORTABLE_COLLECTIONS as readonly (string | undefined)[]).includes(value);
}

// Không đặt trần số phần tử: danh sách phải khớp đúng collection (service kiểm), body đã có trần
// `LIMITS.jsonBodyBytes`.
export const sortOrderSchema = z.object({
  ids: z.array(z.string().min(1)).superRefine((ids, ctx) => addDuplicateIssues(ids, ctx)),
});
