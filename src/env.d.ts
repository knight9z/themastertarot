declare namespace App {
  interface Locals {
    /** Request id do middleware tính một lần (`requestIdFrom`); dùng cho header, log, lỗi. */
    requestId: string;
    /** Người dùng quản trị đã xác thực; chỉ có ở `/admin*` và `/api/admin/*` (T3.2). */
    user?: import('./shared/api-types').AdminUser;
    /**
     * Trang chặn cần hiện (T3.5, F32): middleware đặt rồi `next('/admin/gate')`; có giá trị thì
     * không xác thực lại. `email` chỉ có ở 403 (F28).
     */
    gate?: { kind: 401 | 403 | 500; email?: string; requestId: string };
  }
}
