// Handler của /api/admin/draw-guides/{method} (api-specification.md mục 6.6). Chỉ có PUT: ba hướng
// dẫn tạo sẵn, không tạo hay xoá. `method` ngoài `tarot`, `astrology`, `i_ching` → 404 (slug quản
// trị như `ban-do-sao` không phải `method` của API, D-04).
import { drawGuideUpdateSchema } from '../../shared/schemas/guide';
import { isGuideMethod } from '../../shared/routes';
import { ApiError } from '../lib/errors';
import { json, readJson } from '../lib/http';
import { assertCan } from '../modules/auth/can';
import { updateDrawGuide } from '../modules/guides/service';
import { respond, type AdminApiContext } from './admin-route';

/** `PUT /api/admin/draw-guides/{method}` → 200 bản ghi đầy đủ; cần `expected_updated_at`. */
export function handleDrawGuideUpdate(
  method: string | undefined,
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    if (!isGuideMethod(method)) throw new ApiError(404, 'NOT_FOUND');
    assertCan(ctx.user, 'update', 'draw_guide');
    const input = await readJson(request, drawGuideUpdateSchema);
    return json(await updateDrawGuide(ctx, method, input));
  });
}
