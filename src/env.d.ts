declare namespace App {
  interface Locals {
    /** Request id do middleware tính một lần (`requestIdFrom`); dùng cho header, log, lỗi. */
    requestId: string;
    /** Người dùng quản trị đã xác thực; chỉ có ở `/admin*` và `/api/admin/*` (T3.2). */
    user?: import('./shared/api-types').AdminUser;
  }
}
