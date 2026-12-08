// Sắp lại thứ tự Reader, gói, nhóm dịch vụ, dòng chảy, công cụ, chủ đề (api-specification.md mục
// 6.7, F45; PG-11, PG-13). `ids` phải chứa đúng và đủ id của collection. Cả thao tác là một batch
// qua commitWrite: một lệnh UPDATE và một dòng audit `update` cho mỗi id đổi `sort_order` (ảnh
// chụp chỉ có `sort_order`, ngoại lệ của database-design.md mục 5.17). Không id nào đổi thì không
// ghi gì. Không kiểm `expected_updated_at` và không đổi `updated_at`: thứ tự gửi sau cùng được giữ.
import { te } from '../../../i18n/t';
import type { FieldError } from '../../../shared/api-types';
import type { EntityType } from '../../../shared/enums';
import type { SortableCollection } from '../../../shared/schemas/sort-order';
import { ApiError } from '../../lib/errors';
import { commitWrite, type AdminContext, type AuditEntry } from '../../lib/write';
import { listSortOrders, reorderStatement } from './repository';

const ENTITY_TYPE: Record<SortableCollection, EntityType> = {
  readers: 'reader',
  packages: 'package',
  categories: 'category',
  lineages: 'lineage',
  tools: 'tool',
  topics: 'topic',
};

/**
 * Id lạ → `not_found` tại `ids.{i}`; thiếu id của collection → `min_items` tại `ids`. Gom vào một
 * 400. `ids` đã không trùng (schema dùng chung).
 */
function assertExactIds(ids: string[], current: Map<string, number>): void {
  const errors: FieldError[] = [];
  ids.forEach((id, i) => {
    if (!current.has(id)) {
      errors.push({ path: `ids.${i}`, code: 'not_found', message: te('not_found') });
    }
  });
  const sent = new Set(ids);
  if ([...current.keys()].some((id) => !sent.has(id))) {
    errors.push({ path: 'ids', code: 'min_items', message: te('sort_ids_incomplete') });
  }
  if (errors.length > 0) throw new ApiError(400, 'VALIDATION_FAILED', errors);
}

export async function reorder(
  ctx: AdminContext,
  collection: SortableCollection,
  ids: string[],
): Promise<void> {
  const current = new Map(
    (await listSortOrders(ctx.db, collection)).map((row) => [row.id, row.sortOrder]),
  );
  assertExactIds(ids, current);
  const entityType = ENTITY_TYPE[collection];
  const audit: AuditEntry[] = ids.flatMap((id, i) =>
    current.get(id) === i
      ? []
      : [
          {
            action: 'update' as const,
            entityType,
            entityId: id,
            before: { sort_order: current.get(id) },
            after: { sort_order: i },
          },
        ],
  );
  if (audit.length === 0) return;
  await commitWrite(ctx, [reorderStatement(ctx.db, collection, ids)], audit);
}
