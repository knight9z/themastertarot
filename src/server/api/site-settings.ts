// Handler của /api/admin/site-settings (api-specification.md mục 6.6). Chỉ có PUT, chỉ `owner`
// (mục 2.2, F-AD10): dòng duy nhất của `site_settings`, không tạo hay xoá.
import { siteSettingsUpdateSchema } from '../../shared/schemas/site-settings';
import { json, readJson } from '../lib/http';
import { assertCan } from '../modules/auth/can';
import { updateSiteSettings } from '../modules/settings/service';
import { respond, type AdminApiContext } from './admin-route';

/** `PUT /api/admin/site-settings` → 200 bản ghi đầy đủ; cần `expected_updated_at`. */
export function handleSiteSettingsUpdate(
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'update', 'site_settings');
    const input = await readJson(request, siteSettingsUpdateSchema);
    return json(await updateSiteSettings(ctx, input));
  });
}
