// Dữ liệu đã dựng sẵn cho component trang quản trị (như views.ts của trang công khai): loader trong
// src/server/admin/ trả các kiểu này, trang truyền xuống component qua props. Component trong
// src/components/admin/** không import src/server/.
import type { AdminSectionGroup } from './admin-sections';
import type {
  BlessingAdminPage,
  CatalogAdminView,
  GuideEditView,
  LineageRecord,
  MediaListItem,
  Paged,
  PackageEditView,
  ReaderEditView,
  SiteContentEditView,
  SiteSettingsRecord,
  ToolRecord,
  TopicRecord,
} from './api-types';
import type {
  AuditAction,
  BlessingFilter,
  EntityType,
  GuideMethod,
  MediaKind,
  SiteContentKey,
} from './enums';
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
  /** Hàng gói (`.ent-link--pkg`, CMP-70): không có ảnh, cột giá bên phải. */
  price?: EntityPriceView;
  /** Thẻ cảnh báo thêm sau "Còn thiếu N mục", vd. "Website hiện Sắp ra mắt" (EX-10). */
  warnTags?: string[];
};

/** Cột giá của hàng gói: "99.000đ", hoặc "Chưa có giá" (`empty`) kèm chữ ẩn "website hiện Liên hệ". */
export type EntityPriceView = { text: string; srText?: string; empty: boolean };

/** Một nhóm của danh sách theo nhóm (GroupedEntityList): nhóm dịch vụ và các gói, theo `sort_order`. */
export type EntityGroupView = {
  id: string;
  name: string;
  /** "Thêm gói vào nhóm này" khi nhóm chưa có gói (form chọn sẵn nhóm). */
  addHref: string;
  items: EntityListItemView[];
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

/** Trang danh sách gói `/admin/packages` (PG-13): mọi nhóm dịch vụ theo `sort_order`, cả nhóm trống. */
export type PackageListPageView = {
  groups: EntityGroupView[];
  /** Tài khoản Reader: lời nhắc Q-A21 "gói và giá do chủ dự án sửa" (chỉ nhắc, không chặn). */
  agreementNote: boolean;
};

/** Một nhóm dịch vụ để chọn trong form gói (tên đầy đủ, theo `sort_order`). */
export type PackageCategoryChoice = { id: string; name: string };

/** Một Reader để chọn ở "Reader nhận gói" (PG-14 khối 6), theo thứ tự Reader. */
export type PackageReaderChoice = {
  id: string;
  name: string;
  /** Dòng chảy như website hiện: "Trung Hoa, Trương Quả Lão". */
  sub: string;
  /** Hồ sơ đang hiện; đang ẩn thì chưa hiện ở trang gói (dòng phụ cảnh báo). */
  isActive: boolean;
};

/**
 * Trang sửa và thêm gói (PG-14). `pkg` là dữ liệu ban đầu (`null` khi thêm mới); island chỉ nhận
 * `pkg.record` (không gửi email người lưu xuống trình duyệt).
 */
export type PackageEditPageView = {
  pkg: PackageEditView | null;
  categories: PackageCategoryChoice[];
  readers: PackageReaderChoice[];
  /** Đầu trang "Lưu lần cuối…" (`toLastSavedView` trên `pkg.last_saved`). */
  lastSaved: LastSavedView | null;
  /** Tài khoản Reader: lời nhắc Q-A21 (chỉ nhắc, không chặn). */
  agreementNote: boolean;
  /** Thêm mới từ "Thêm gói vào nhóm này" (`?category=`): chỉ khi là nhóm có thật. */
  defaultCategoryId: string | null;
};

/**
 * Trang Danh mục `/admin/catalog` (PG-15): ba danh sách theo `sort_order`, mỗi mục kèm nơi đang dùng
 * (dòng "Dùng trong hồ sơ: …", "N gói: …"; hộp "Chưa xoá được" mở trước khi gọi DELETE, D-17).
 */
export type CatalogPageView = {
  catalog: CatalogAdminView;
  /** Tài khoản Reader: lời nhắc Q-A21 ở khối Nhóm dịch vụ (chỉ nhắc, không chặn). */
  agreementNote: boolean;
};

/**
 * Trang Chủ đề `/admin/topics` (PG-16), theo `sort_order`. Dòng chủ đề tình cảm lọt vào D1 vẫn có,
 * để đổi tên hoặc xoá (island gắn lời nhắc); trang công khai mới lọc.
 */
export type TopicsPageView = {
  topics: TopicRecord[];
  /** Tài khoản Reader: lời nhắc Q-A21 "danh sách chủ đề do chủ dự án sửa" (chỉ nhắc, không chặn). */
  agreementNote: boolean;
};

/**
 * Một dòng của BlockList (CMP-71): mục cố định mở màn hình sửa riêng (`/admin/guides`,
 * `/admin/content`). Chữ dựng sẵn ở loader; `state.on = false` là mục đang trống, website ẩn.
 */
export type BlockListItemView = {
  href: string;
  title: string;
  /** Dòng phụ: nơi hiện, hoặc người viết theo phân công (hướng dẫn). */
  where: string;
  state: { on: boolean; text: string };
  /** Thẻ cạnh tên, vd. "Nguyên văn" (BR-17). */
  tag?: string;
};

/** Trang `/admin/guides` (PG-17): đúng ba hướng dẫn theo thứ tự trên website. */
export type GuideListPageView = {
  items: BlockListItemView[];
  /** Tài khoản Reader: lời nhắc Q-A21 (riêng Kinh Dịch do Mèo viết; chỉ nhắc, không chặn). */
  agreementNote: boolean;
};

/**
 * Trang `/admin/guides/[method]` (PG-18). Island chỉ nhận `guide.record` và `guide.infographics`
 * (không gửi email người lưu xuống trình duyệt).
 */
export type GuideEditPageView = {
  method: GuideMethod;
  guide: GuideEditView;
  /** Đầu trang "Lưu lần cuối…" (`toLastSavedView` trên `guide.last_saved`). */
  lastSaved: LastSavedView | null;
  /** Tài khoản Reader, trừ hướng dẫn Kinh Dịch (Mèo viết theo phân công): lời nhắc Q-A21. */
  agreementNote: boolean;
};

/** Một nhóm của `/admin/content` (PG-19): trang hiện chính, h2 và các dòng BlockList. */
export type ContentGroupView = { id: string; title: string; items: BlockListItemView[] };

/** Trang `/admin/content` (PG-19): 4 nhóm, 10 dòng theo bảng PG-19. */
export type ContentListPageView = {
  groups: ContentGroupView[];
  /** Tài khoản Reader: lời nhắc Q-A21 (chỉ nhắc, không chặn). */
  agreementNote: boolean;
};

/**
 * Trang `/admin/content/[key]` (PG-19). Island chỉ nhận `content.record` (không gửi email người lưu
 * xuống trình duyệt).
 */
export type ContentEditPageView = {
  key: SiteContentKey;
  /** Tên mục (h1, title). */
  title: string;
  content: SiteContentEditView;
  /** Đầu trang "Lưu lần cuối…" (`toLastSavedView` trên `content.last_saved`). */
  lastSaved: LastSavedView | null;
  /** Tài khoản Reader: lời nhắc Q-A21. */
  agreementNote: boolean;
};

/**
 * Trang Cài đặt chung (PG-22), chỉ chủ dự án. Island chỉ nhận `record` (không gửi email người lưu
 * xuống trình duyệt).
 */
export type SettingsPageView = {
  record: SiteSettingsRecord;
  /** Đầu trang "Lưu lần cuối…" (`toLastSavedView` trên `last_saved`). */
  lastSaved: LastSavedView | null;
};

/**
 * Trang Thông điệp vũ trụ (PG-20). `initial`: trang cộng dồn `page_size = N × 30` (để "Đang hiện x/y"
 * đúng); `nextId`: mục đầu tiên của lần "Xem thêm" kế tiếp (neo `#b-<id>`), `null` khi đã hiện hết
 * hoặc đã tới trần LIMITS.blessingMaxPages.
 */
export type BlessingsPageView = {
  initial: BlessingAdminPage;
  filter: BlessingFilter;
  nextId: number | null;
  /** Lời nhắc thoả thuận Q-A21 cho tài khoản Reader (chỉ nhắc, không chặn). */
  agreementNote: boolean;
};

/**
 * Thư viện ảnh và audio (PG-21). `initial`: trang 1 của bộ lọc (page_size mặc định của API, các trang
 * sau island đọc qua `GET /api/admin/media`); `kind`: bộ lọc từ `?kind=`, `null` là tất cả.
 */
export type MediaPageView = {
  initial: Paged<MediaListItem>;
  kind: MediaKind | null;
};

/** Bộ lọc đang áp dụng của `/admin/history` (`null` = không lọc theo mục đó). */
export type HistoryFilters = {
  entityType: EntityType | null;
  actorEmail: string | null;
  action: AuditAction | null;
};

/** Một trường đổi trong "Xem thay đổi": nhãn dễ hiểu, giá trị trước và sau (`null` = trống). */
export type HistoryChangeView = { label: string; before: string | null; after: string | null };

/** Một dòng nhật ký (CMP-79). */
export type HistoryRowView = {
  /** `audit_log.id`: neo `#log-<id>` của "Xem thêm". */
  id: number;
  /** `HH:mm` giờ Việt Nam; `iso` giữ UTC cho `<time datetime>`. */
  time: string;
  iso: string;
  action: AuditAction;
  entityType: EntityType;
  entityLabel: string;
  /** Trang quản trị của mục; `null` khi mục đã xoá hoặc người xem không mở được (Cài đặt chung). */
  href: string | null;
  /** Mục không còn tồn tại: ghi "(đã xoá)". */
  gone: boolean;
  actorEmail: string;
  /** `admin_users.display_name`; `null` khi người làm đã bị xoá khỏi admin_users. */
  actorName: string | null;
  /** Các trường đổi; rỗng khi `ownerOnly`. */
  changes: HistoryChangeView[];
  /** Cài đặt chung với người không sửa được (F-AD10): không có giá trị trước/sau. */
  ownerOnly: boolean;
};

/** Trang Nhật ký thay đổi `/admin/history` (PG-23). */
export type HistoryPageView = {
  filters: HistoryFilters;
  /** Bộ lọc "Người làm": mọi người từng ghi nhật ký, kể cả người đã bị xoá (nhãn là email). */
  actors: { email: string; label: string }[];
  /** Nhật ký có ít nhất một dòng (không xét bộ lọc). */
  hasAny: boolean;
  /** Số dòng khớp bộ lọc (trong khung cũ hơn: số dòng cũ hơn mốc). */
  total: number;
  /** Số dòng đang hiện (trang cộng dồn). */
  shown: number;
  /** Nhóm theo ngày giờ Việt Nam, mới nhất trước: "Hôm nay, dd/mm/yyyy", "Hôm qua, …", "dd/mm/yyyy". */
  days: { key: string; label: string; items: HistoryRowView[] }[];
  /** Link "Xem thêm" giữ bộ lọc; `null` khi đã hiện hết hoặc tới trần. */
  moreHref: string | null;
  /**
   * Tới trần số trang mà còn dòng chưa hiện: "Xem các thay đổi cũ hơn" mở một khung mới bắt đầu ngay
   * sau dòng cuối đã hiện (mốc keyset), giữ bộ lọc.
   */
  olderHref: string | null;
  /**
   * Đang xem khung cũ hơn: `since` là giờ của mốc (`dd/mm/yyyy HH:mm` giờ Việt Nam), `newestHref` về
   * các thay đổi mới nhất với cùng bộ lọc. `null` ở khung mới nhất.
   */
  window: { since: string; newestHref: string } | null;
};
