// Mục quản trị người dùng được thấy (menu và trang đầu): mục `ownerOnly` chỉ hiện khi `can()` cho
// sửa cài đặt chung (F-AD10, DS-116). Không so `role` trực tiếp (TD-12).
import {
  ADMIN_SECTION_GROUPS,
  type AdminSectionGroup,
} from '../../components/admin/lib/admin-sections';
import type { AdminUser } from '../../shared/api-types';
import { can } from '../modules/auth/can';

export function visibleSectionGroups(user: AdminUser): AdminSectionGroup[] {
  const canEditSettings = can(user, 'update', 'site_settings');
  return ADMIN_SECTION_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.ownerOnly || canEditSettings),
  }));
}
