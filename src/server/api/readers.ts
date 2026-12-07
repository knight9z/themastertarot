// Handler của /api/admin/readers và /{id} (api-specification.md mục 6.3). Cùng khuôn với
// `catalog.ts`: đọc body theo schema dùng chung, kiểm quyền, gọi service, lỗi qua `respond`.
// Không chặn quyền theo Reader (Q-A21): người dùng `reader` sửa được hồ sơ của Reader khác.
import { readerCreateSchema, readerUpdateSchema } from '../../shared/schemas/reader';
import { ApiError } from '../lib/errors';
import { json, noContent, readJson } from '../lib/http';
import { assertCan } from '../modules/auth/can';
import { createReader, deleteReader, updateReader } from '../modules/readers/service';
import { respond, type AdminApiContext } from './admin-route';

/** `POST /api/admin/readers` → 201 bản ghi đầy đủ (mặc định đang tắt, cuối danh sách). */
export function handleReaderCreate(
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'create', 'reader');
    const input = await readJson(request, readerCreateSchema);
    return json(await createReader(ctx, input), 201);
  });
}

/** `PUT /api/admin/readers/{id}` → 200 bản ghi đầy đủ; cần `expected_updated_at`. */
export function handleReaderUpdate(
  id: string | undefined,
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'update', 'reader');
    if (!id) throw new ApiError(404, 'NOT_FOUND');
    const input = await readJson(request, readerUpdateSchema);
    return json(await updateReader(ctx, id, input));
  });
}

/** `DELETE /api/admin/readers/{id}` → 204; đang bật thì 409 ACTIVE_CANNOT_DELETE. */
export function handleReaderDelete(
  id: string | undefined,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'delete', 'reader');
    if (!id) throw new ApiError(404, 'NOT_FOUND');
    await deleteReader(ctx, id);
    return noContent();
  });
}
