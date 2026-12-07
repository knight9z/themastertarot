// Dữ liệu đã dựng sẵn cho component trang quản trị (như views.ts của trang công khai): loader trong
// src/server/admin/ trả các kiểu này, trang truyền xuống component qua props. Component trong
// src/components/admin/** không import src/server/.
import type { AdminSectionGroup } from './admin-sections';
import type { LastSavedView } from './last-saved';

/** Thẻ "Hồ sơ của tôi" (CMP-76). */
export type MyProfileView = {
  id: string;
  displayName: string;
  thumbnailUrl: string | null;
  isActive: boolean;
  lastSaved: LastSavedView | null;
};

/** Trang đầu quản trị (PG-10). */
export type AdminHomeView = {
  /** Tên trong lời chào (`admin_users.display_name`); `null` → "Chào bạn" (chủ dự án không gắn hồ sơ). */
  greetingName: string | null;
  /** Hồ sơ Reader gắn với tài khoản; hồ sơ đã bị xoá thì coi như chưa gắn. */
  myProfile: MyProfileView | null;
  /** Tài khoản Reader chưa gắn hồ sơ: thông báo info thay thẻ. */
  unlinked: boolean;
  /** Lời nhắc thoả thuận Q-A21 cho tài khoản Reader (chỉ nhắc, không chặn). */
  agreementNote: boolean;
  /** Các mục quản trị người dùng được thấy (đã lọc theo `can()`). */
  sections: AdminSectionGroup[];
};
