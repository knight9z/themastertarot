// Dữ liệu trang đầu quản trị `/admin` (PG-10): thẻ "Hồ sơ của tôi" đọc bằng getReaderForEdit
// (T4.9); không có SQL riêng (F48).
import type { AppConfig } from '../../config/config';
import type { AdminUser } from '../../shared/api-types';
import { toLastSavedView, type LastSavedView } from '../../shared/last-saved';
import type { Database } from '../db/client';
import { getReaderForEdit } from '../modules/readers/service';

/** Thẻ "Hồ sơ của tôi" (CMP-76). */
export type MyProfileView = {
  id: string;
  displayName: string;
  thumbnailUrl: string | null;
  isActive: boolean;
  lastSaved: LastSavedView | null;
};

export type AdminHomeView = {
  /** Tên trong lời chào (`admin_users.display_name`); `null` → "Chào bạn" (chủ dự án không gắn hồ sơ). */
  greetingName: string | null;
  /** Hồ sơ Reader gắn với tài khoản; hồ sơ đã bị xoá thì coi như chưa gắn. */
  myProfile: MyProfileView | null;
  /** Tài khoản Reader chưa gắn hồ sơ: thông báo info thay thẻ. */
  unlinked: boolean;
  /** Lời nhắc thoả thuận Q-A21 cho tài khoản Reader (chỉ nhắc, không chặn). */
  agreementNote: boolean;
};

export async function loadAdminHome(
  db: Database,
  cfg: AppConfig,
  user: AdminUser,
): Promise<AdminHomeView> {
  const view = user.readerId ? await getReaderForEdit(db, cfg, user.readerId) : null;
  const myProfile: MyProfileView | null = view && {
    id: view.record.id,
    displayName: view.record.display_name,
    thumbnailUrl: view.record.thumbnail?.url ?? null,
    isActive: view.record.is_active,
    lastSaved: toLastSavedView(view.last_saved),
  };
  // Vai trò ở đây chỉ chọn nội dung hiển thị (PG-10: thẻ, lời nhắc dành cho Reader), không phải
  // kiểm quyền: quyền luôn qua `can()`.
  const isReaderAccount = user.role === 'reader';
  return {
    greetingName: myProfile || isReaderAccount ? user.displayName : null,
    myProfile,
    unlinked: isReaderAccount && !myProfile,
    agreementNote: isReaderAccount,
  };
}
