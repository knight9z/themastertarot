// Dữ liệu đã dựng sẵn cho component trang quản trị (như views.ts của trang công khai): loader trong
// src/server/admin/ trả các kiểu này, trang truyền xuống component qua props. Component trong
// src/components/admin/** không import src/server/.
import type { AdminSectionGroup } from './admin-sections';
import type { LineageRecord, ReaderEditView, ToolRecord } from './api-types';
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

/** Một hàng của danh sách bản ghi (EntityList, CMP-70): link tới form sửa, trạng thái, mục thiếu. */
export type EntityListItemView = {
  id: string;
  name: string;
  /** Trang sửa bản ghi. */
  href: string;
  /** Dòng phụ, vd. dòng chảy của Reader như website hiện: "Trung Hoa, Trương Quả Lão". */
  sub: string;
  /** Ảnh tỉ lệ lá bài; `null` = chưa có ảnh (ô viền đứt). */
  thumbnailUrl: string | null;
  isActive: boolean;
  /** Số mục còn thiếu để hiện trên website (Reader: `readerMissingFields(...).length`, VAL-13). */
  missingCount: number;
  /** Hồ sơ gắn với tài khoản đang xem: thẻ "Hồ sơ của bạn". */
  mine: boolean;
};

/** Trang danh sách Reader `/admin/readers` (PG-11), theo `sort_order`. */
export type ReaderListPageView = { items: EntityListItemView[] };

/**
 * Trang sửa và thêm Reader (PG-12). `reader` là dữ liệu ban đầu của form (`null` khi thêm mới);
 * dòng chảy và công cụ là danh sách để chọn (không kèm nơi đang dùng).
 */
export type ReaderEditPageView = {
  reader: ReaderEditView | null;
  lineages: LineageRecord[];
  tools: ToolRecord[];
  /** Đầu trang "Lưu lần cuối…" (`toLastSavedView` trên `reader.last_saved`). */
  lastSaved: LastSavedView | null;
  /** Hồ sơ gắn với tài khoản đang xem: menu đánh dấu "Hồ sơ của tôi". */
  mine: boolean;
  /** Tài khoản Reader mở hồ sơ người khác: lời nhắc thoả thuận Q-A21 (chỉ nhắc, không chặn). */
  agreementNote: boolean;
};
