// Ranh giới lỗi của trang quản trị (PG-24, T5.18): lỗi khi xác thực hoặc render `/admin*` (frontmatter,
// loader, D1 lỗi, và cả layout, component con, SSR của island) thành trang chặn 500 có mã request, thay
// vì trang 500 công khai. Astro render layout và component con bên trong stream sau khi đã có Response,
// nên ranh giới đọc hết body trước khi trả: lỗi trong stream thành promise bị reject ở đây (trang quản
// trị nhỏ và no-store nên đọc hết không tốn; trang công khai không đi qua đây). Middleware truyền
// `toGate` (đặt `locals.gate` rồi `next('/admin/gate')`): trang chặn không đọc D1 nên vẫn hiện được
// khi D1 lỗi.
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
 * Chạy `run` và đọc hết body; lỗi (ném đồng bộ, promise bị reject, hay stream của body lỗi giữa
 * chừng) → log `error` có stack (tìm theo `request_id`) rồi trả trang chặn 500 từ `toGate`,
 * `Cache-Control: no-store`. Body không bao giờ có chi tiết lỗi.
 */
export async function adminErrorBoundary(
  run: () => Promise<Response>,
  deps: AdminBoundaryDeps,
): Promise<Response> {
  try {
    const response = await run();
    // Body rỗng (vd. chuyển hướng) thì không có stream để đọc; status 204/304 không nhận body.
    if (response.body === null) return response;
    const body = await response.arrayBuffer();
    return new Response(body, response);
  } catch (err) {
    deps.log('error', 'admin_render_failed', {
      request_id: deps.requestId,
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
    return withNoStore(await deps.toGate({ kind: 500, requestId: deps.requestId }));
  }
}
