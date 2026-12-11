// Handler của /api/admin/site-content/{key} (api-specification.md mục 6.6). Chỉ có PUT: 10 khoá tạo
// sẵn (database-design.md mục 5.14), không tạo hay xoá. Khoá khác → 404.
import { isSiteContentKey, siteContentUpdateSchema } from '../../shared/schemas/site-content';
import { ApiError } from '../lib/errors';
import { json, readJson } from '../lib/http';
import { assertCan } from '../modules/auth/can';
import { updateSiteContent } from '../modules/site-content/service';
import { respond, type AdminApiContext } from './admin-route';

/** `PUT /api/admin/site-content/{key}` → 200 bản ghi đầy đủ; cần `expected_updated_at`. */
export function handleSiteContentUpdate(
  key: string | undefined,
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    if (!isSiteContentKey(key)) throw new ApiError(404, 'NOT_FOUND');
    assertCan(ctx.user, 'update', 'site_content');
    const input = await readJson(request, siteContentUpdateSchema);
    return json(await updateSiteContent(ctx, key, input));
  });
}
