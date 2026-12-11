// Chỗ duy nhất quyết định quyền theo vai trò (api-specification.md mục 2.2, TD-12). Không chặn
// theo Reader (Q-A21); ngoại lệ duy nhất: chỉ `owner` sửa cài đặt chung (F-AD10). Chỗ để mở
// rộng nếu khách bật chặn quyền theo Reader (F-AD13, chưa làm).
import type { AdminUser } from '../../../shared/api-types';
import { ApiError } from '../../lib/errors';

export type AdminAction = 'read' | 'create' | 'update' | 'delete';
export type AdminResource =
  | 'reader'
  | 'package'
  | 'catalog'
  | 'topic'
  | 'draw_guide'
  | 'site_content'
  | 'site_settings'
  | 'blessing'
  | 'media'
  | 'audit';

export function can(user: AdminUser, action: AdminAction, resource: AdminResource): boolean {
  if (resource === 'site_settings' && action !== 'read') return user.role === 'owner';
  return true;
}

export function assertCan(user: AdminUser, action: AdminAction, resource: AdminResource): void {
  if (!can(user, action, resource)) throw new ApiError(403, 'FORBIDDEN');
}
