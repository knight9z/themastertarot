// Ranh giới lỗi của trang quản trị (PG-24, T5.18): lỗi khi xác thực hoặc render `/admin*` (frontmatter,
// loader, D1 lỗi) thành trang chặn 500 có mã request, thay vì trang 500 công khai. Middleware truyền
// `toGate` (đặt `locals.gate` rồi `next('/admin/gate')`): trang chặn không đọc D1 nên vẫn hiện được
// khi D1 lỗi. Lỗi sau khi trang đã bắt đầu stream không bắt được ở đây (dữ liệu đọc trong frontmatter).
import type { log as logFn } from './logger';

export type AdminErrorGate = { kind: 500; requestId: string };

export type AdminBoundaryDeps = {
  requestId: string;
  log: typeof logFn;
  toGate: (gate: AdminErrorGate) => Promise<Response>;
};

function withNoStore(response: Response): Response {
  try {
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (err) {
    // Header bất biến: chép sang response mới rồi đặt lại.
    if (!(err instanceof TypeError)) throw err;
    const copy = new Response(response.body, response);
    copy.headers.set('Cache-Control', 'no-store');
    return copy;
  }
}

/**
 * Chạy `run`; lỗi (ném đồng bộ hay promise bị reject) → log `error` có stack (tìm theo `request_id`)
 * rồi trả trang chặn 500 từ `toGate`, `Cache-Control: no-store`. Body không bao giờ có chi tiết lỗi.
 */
export async function adminErrorBoundary(
  run: () => Promise<Response>,
  deps: AdminBoundaryDeps,
): Promise<Response> {
  try {
    return await run();
  } catch (err) {
    deps.log('error', 'admin_render_failed', {
      request_id: deps.requestId,
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
    return withNoStore(await deps.toGate({ kind: 500, requestId: deps.requestId }));
  }
}
