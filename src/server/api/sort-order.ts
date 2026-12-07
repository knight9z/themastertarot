// Handler của /api/admin/sort-order/{collection} (api-specification.md mục 6.7). Collection nằm
// ngoài danh sách cố định (vd. `media`) → 404.
import { isSortableCollection, sortOrderSchema } from '../../shared/schemas/sort-order';
import type { SortableCollection } from '../../shared/schemas/sort-order';
import { ApiError } from '../lib/errors';
import { json, readJson } from '../lib/http';
import { assertCan, type AdminResource } from '../modules/auth/can';
import { reorder } from '../modules/sort-order/service';
import { respond, type AdminApiContext } from './admin-route';

const RESOURCE: Record<SortableCollection, AdminResource> = {
  readers: 'reader',
  packages: 'package',
  categories: 'catalog',
  lineages: 'catalog',
  tools: 'catalog',
  topics: 'topic',
};

/** `PUT /api/admin/sort-order/{collection}` → 200 `{ ids }` theo thứ tự đã lưu. */
export function handleSortOrderUpdate(
  collection: string | undefined,
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    if (!isSortableCollection(collection)) throw new ApiError(404, 'NOT_FOUND');
    assertCan(ctx.user, 'update', RESOURCE[collection]);
    const { ids } = await readJson(request, sortOrderSchema);
    await reorder(ctx, collection, ids);
    return json({ ids });
  });
}
