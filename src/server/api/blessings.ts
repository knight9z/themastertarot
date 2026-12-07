// Handler của /api/admin/blessings và /{id} (api-specification.md mục 6.8). Cùng khuôn với
// `topics.ts`: đọc body theo schema dùng chung, kiểm quyền, gọi service, lỗi qua `respond`.
// Không có API đọc: trang PG-20 gọi `listBlessingsForAdmin` phía server (T5.15).
import { blessingCreateSchema, blessingUpdateSchema } from '../../shared/schemas/blessing';
import { ApiError } from '../lib/errors';
import { json, noContent, readJson } from '../lib/http';
import { assertCan } from '../modules/auth/can';
import { createBlessing, deleteBlessing, updateBlessing } from '../modules/blessings/service';
import { respond, type AdminApiContext } from './admin-route';

/** Id thông điệp là số nguyên dương (mục 3.1); dạng khác không thể có bản ghi → 404. */
function parseBlessingId(id: string | undefined): number {
  const n = /^[1-9][0-9]*$/.test(id ?? '') ? Number(id) : NaN;
  if (!Number.isSafeInteger(n)) throw new ApiError(404, 'NOT_FOUND');
  return n;
}

/** `POST /api/admin/blessings` → 201 bản ghi đầy đủ (mặc định đang bật). */
export function handleBlessingCreate(
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'create', 'blessing');
    const input = await readJson(request, blessingCreateSchema);
    return json(await createBlessing(ctx, input), 201);
  });
}

/** `PUT /api/admin/blessings/{id}` → 200 bản ghi đầy đủ; tắt cái đang bật cuối cùng → 409. */
export function handleBlessingUpdate(
  id: string | undefined,
  request: Request,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'update', 'blessing');
    const blessingId = parseBlessingId(id);
    const input = await readJson(request, blessingUpdateSchema);
    return json(await updateBlessing(ctx, blessingId, input));
  });
}

/** `DELETE /api/admin/blessings/{id}` → 204; xoá cái đang bật cuối cùng → 409. */
export function handleBlessingDelete(
  id: string | undefined,
  ctx: AdminApiContext,
  requestId: string,
): Promise<Response> {
  return respond(requestId, async () => {
    assertCan(ctx.user, 'delete', 'blessing');
    await deleteBlessing(ctx, parseBlessingId(id));
    return noContent();
  });
}
