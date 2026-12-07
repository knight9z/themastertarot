import type { AdminUser } from '../../shared/api-types';

/**
 * Người dùng của một trang `/admin*`. Middleware đã xác thực trước khi trang render; thiếu
 * `locals.user` chỉ khi cổng bị cấu hình sai, khi đó ném lỗi (trang lỗi) thay vì render khung trống.
 */
export function pageUser(locals: App.Locals): AdminUser {
  if (!locals.user) throw new Error('Thiếu locals.user ở trang quản trị: cổng xác thực chưa chạy');
  return locals.user;
}
