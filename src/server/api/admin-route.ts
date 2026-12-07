// Khuôn chung của route /api/admin/*. Route lấy `db`, `cfg` (và binding khác) rồi gọi `withAdmin`;
// handler bọc phần việc trong `respond` để mọi lỗi thành JSON theo api-specification.md mục 3.4.
import type { AppConfig } from '../../config/config';
import type { AdminUser } from '../../shared/api-types';
import type { Database } from '../db/client';
import { createAdminContext } from '../lib/admin-context';
import { ApiError, AuthError, errorResponse } from '../lib/errors';
import { log } from '../lib/logger';
import type { AdminContext } from '../lib/write';

/** Ngữ cảnh ghi kèm người dùng đầy đủ (để `assertCan`). */
export type AdminApiContext = AdminContext & { user: AdminUser };

/**
 * Middleware đã xác thực và kiểm Origin; `locals.user` thiếu chỉ khi cổng bị cấu hình sai, khi đó
 * trả 401 JSON. Có user thì dựng AdminContext (`exec` từ `locals.cfContext`) và gọi `handler`.
 */
export function withAdmin(
  locals: App.Locals,
  deps: { db: Database; cfg: AppConfig },
  handler: (ctx: AdminApiContext) => Promise<Response>,
): Promise<Response> {
  const { user, requestId } = locals;
  if (!user) {
    return Promise.resolve(errorResponse(new AuthError(401, 'UNAUTHENTICATED'), requestId));
  }
  const ctx = createAdminContext({ ...deps, user, exec: locals.cfContext });
  return handler({ ...ctx, user });
}

/**
 * Chạy `run`: ApiError thành JSON đúng mã; lỗi khác ghi log (kèm stack, tìm theo `request_id`) và
 * trả 500 INTERNAL_ERROR không lộ chi tiết. Mọi response lỗi có `X-Request-Id`.
 */
export async function respond(requestId: string, run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (err) {
    if (!(err instanceof ApiError)) {
      log('error', 'admin_api_failed', {
        request_id: requestId,
        error: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
      });
    }
    return errorResponse(err, requestId);
  }
}
