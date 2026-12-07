// Handler của /api/admin/packages và /{id} (api-specification.md mục 6.4). Cùng khuôn với
// `readers.ts`: đọc body theo schema dùng chung, kiểm quyền, gọi service, lỗi qua `respond`.
import { packageCreateSchema, packageUpdateSchema } from '../../shared/schemas/package';
import { ApiError } from '../lib/errors';
import { json, noContent, readJson } from '../lib/http';
import { assertCan } from '../modules/auth/can';
import { createPackage, deletePackage, updatePackage } from '../modules/packages/service';
import { respond, type AdminApiContext } from './admin-route';

/** `POST /api/admin/packages` → 201 bản ghi đầy đủ (mặc định đang tắt, cuối danh sách). */
export function handlePackageCreate(
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'create', 'package');
    const input = await readJson(request, packageCreateSchema);
    return json(await createPackage(ctx, input), 201);
  });
}

/** `PUT /api/admin/packages/{id}` → 200 bản ghi đầy đủ; cần `expected_updated_at`. */
export function handlePackageUpdate(
  id: string | undefined,
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'update', 'package');
    if (!id) throw new ApiError(404, 'NOT_FOUND');
    const input = await readJson(request, packageUpdateSchema);
    return json(await updatePackage(ctx, id, input));
  });
}

/** `DELETE /api/admin/packages/{id}` → 204; đang bật thì 409 ACTIVE_CANNOT_DELETE. */
export function handlePackageDelete(
  id: string | undefined,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'delete', 'package');
    if (!id) throw new ApiError(404, 'NOT_FOUND');
    await deletePackage(ctx, id);
    return noContent();
  });
}
