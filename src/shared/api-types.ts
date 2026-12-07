import type {
  AdminRole,
  Deliverable,
  GuideMethod,
  MediaContentType,
  MediaKind,
  PackageMethod,
  SiteContentKey,
  ToolType,
} from './enums';
import type { LocList, LocText } from './localized';

// Mã lỗi API (api-specification.md mục 7). Dùng chung cho server và trình duyệt.
export const ERROR_CODES = [
  'INVALID_JSON',
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'ORIGIN_MISMATCH',
  'NOT_FOUND',
  'ID_TAKEN',
  'STALE_WRITE',
  'IN_USE',
  'ACTIVE_CANNOT_DELETE',
  'LAST_ACTIVE_BLESSING',
  'PAYLOAD_TOO_LARGE',
  'FILE_TOO_LARGE',
  'UNSUPPORTED_MEDIA_TYPE',
  'UNSUPPORTED_FILE_TYPE',
  'INTERNAL_ERROR',
] as const;

export const FIELD_ERROR_CODES = [
  'required',
  'too_long',
  'invalid_format',
  'not_found',
  'wrong_media_kind',
  'duplicate',
  'min_items',
  'out_of_range',
  'romance_topic',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];
export type FieldErrorCode = (typeof FIELD_ERROR_CODES)[number];

export type FieldError = { path: string; code: FieldErrorCode; message: string };

// Nơi còn dùng một mục khi xoá bị chặn (409 IN_USE, D-17).
export type Usage = {
  entity_type: 'reader' | 'package' | 'tool' | 'draw_guide';
  entity_id: string;
  label: string;
};

// Dạng lỗi chung của mọi endpoint (api-specification.md mục 3.4).
export type ApiErrorBody = {
  error: { code: ErrorCode; message: string; fields?: FieldError[]; usages?: Usage[] };
};

// Lần lưu cuối của một thực thể (từ audit_log); dạng duy nhất dùng cho mọi form quản trị.
export type LastSaved = { at: string; actor_email: string; actor_display_name: string | null };

export type Paged<T> = { items: T[]; page: number; page_size: number; total: number };

// Bản ghi media (api-specification.md mục 6.9); `uploaded_by` là email người upload (D-08).
export type MediaRecord = {
  id: string;
  kind: MediaKind;
  url: string;
  content_type: MediaContentType;
  size_bytes: number;
  width: number | null;
  height: number | null;
  original_filename: string | null;
  uploaded_by: string;
  created_at: string;
};

// Media đã chọn trong form quản trị (island); payload ghi chỉ gửi `id`.
export type MediaRef = Pick<
  MediaRecord,
  'id' | 'url' | 'kind' | 'original_filename' | 'content_type' | 'size_bytes' | 'width' | 'height'
>;

// Một mục của `GET /api/admin/media`: thêm nơi đang dùng file (D-08).
export type MediaListItem = MediaRecord & { used_in: Usage[] };

// Danh mục (api-specification.md mục 6.5): dạng trả về của POST/PUT và dữ liệu ban đầu của island.
export type LineageRecord = {
  id: string;
  name: LocText;
  figure: LocText;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

// `photos` theo thứ tự hiển thị; body ghi gửi `photo_ids`.
export type ToolRecord = {
  id: string;
  name: LocText;
  type: ToolType;
  photos: MediaRef[];
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type CategoryRecord = {
  id: string;
  name: LocText;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type TopicRecord = {
  id: string;
  name: LocText;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

// Trang Danh mục (PG-15): mỗi mục kèm nơi đang dùng ("Dùng trong hồ sơ: …", "N gói: …") để hộp
// "Chưa xoá được" mở trước khi gọi DELETE (D-17).
export type CatalogAdminView = {
  lineages: (LineageRecord & { usages: Usage[] })[];
  tools: (ToolRecord & { usages: Usage[] })[];
  categories: (CategoryRecord & { usages: Usage[] })[];
};

// Reader (api-specification.md mục 6.3): dạng trả về của POST/PUT. Body ghi gửi id media
// (`thumbnail_id`, `intro_audio_id`, `connection_audio_id`, `deck_photo_ids`).
export type ReaderRecord = {
  id: string;
  display_name: string;
  lineage_id: string;
  short_bio: LocText | null;
  full_bio: LocText | null;
  specialties: LocList | null;
  suited_audience: LocList | null;
  tool_ids: string[];
  thumbnail: MediaRef | null;
  intro_audio: MediaRef | null;
  connection_audio: MediaRef | null;
  // Ảnh riêng của Reader, theo thứ tự hiển thị (không gồm ảnh công cụ).
  deck_photos: MediaRef[];
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

// Dữ liệu ban đầu của `ReaderForm` (PG-12): `tool_photos` là ảnh của các công cụ trong
// `record.tool_ids` (theo thứ tự công cụ, rồi thứ tự ảnh); `last_saved` lấy từ audit_log.
export type ReaderEditView = {
  record: ReaderRecord;
  tool_photos: MediaRef[];
  last_saved: LastSaved | null;
};

// Reader nhận gói (bảng `offerings`), theo thứ tự Reader; body ghi gửi `{ reader_id, is_active }`.
export type PackageOffering = { reader_id: string; display_name: string; is_active: boolean };

// Gói (api-specification.md mục 6.4): dạng trả về của POST/PUT.
export type PackageRecord = {
  id: string;
  category_id: string;
  name: LocText;
  summary: LocText | null;
  description: LocText | null;
  method: PackageMethod;
  price_vnd: number | null;
  max_questions: number | null;
  deliverables: Deliverable[];
  turnaround_days_min: number;
  turnaround_days_max: number;
  follow_up_scope: LocText | null;
  offerings: PackageOffering[];
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

// Dữ liệu ban đầu của `PackageForm` (PG-14); `last_saved` lấy từ audit_log.
export type PackageEditView = { record: PackageRecord; last_saved: LastSaved | null };

// Hướng dẫn trải bài (api-specification.md mục 6.6): dạng trả về của PUT, cũng là ảnh chụp ghi vào
// audit_log. `infographic_ids` theo thứ tự hiển thị; `option_reader_draws = null` là chưa viết.
export type DrawGuideRecord = {
  method: GuideMethod;
  title: LocText;
  author: string | null;
  body: LocText | null;
  option_reader_draws: LocText | null;
  option_self_draw: LocText | null;
  infographic_ids: string[];
  updated_at: string;
};

// Dữ liệu ban đầu của `GuideForm` (PG-18): `infographics` theo thứ tự `record.infographic_ids`.
export type GuideEditView = {
  record: DrawGuideRecord;
  infographics: MediaRef[];
  last_saved: LastSaved | null;
};

// Một khoá nội dung chung (api-specification.md mục 6.6): `value = null` là chưa có nội dung.
export type SiteContentRecord = { key: SiteContentKey; value: LocText | null; updated_at: string };

// Dữ liệu ban đầu của `ContentBlockForm` (PG-19).
export type SiteContentEditView = { record: SiteContentRecord; last_saved: LastSaved | null };

// Thông điệp vũ trụ (api-specification.md mục 6.8): dạng trả về của POST/PUT, cũng là ảnh chụp ghi
// vào audit_log. `id` là số nguyên (mục 3.1).
export type BlessingAdminItem = {
  id: number;
  text: LocText;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

// Dữ liệu ban đầu của `BlessingList` (PG-20, T5.15): `total` là số dòng khớp bộ lọc (phân trang);
// `all_count`, `active_count` không phụ thuộc bộ lọc (đầu trang "n thông điệp, m đang bật").
export type BlessingAdminPage = Paged<BlessingAdminItem> & {
  all_count: number;
  active_count: number;
};

// Cài đặt chung (api-specification.md mục 6.6): dòng duy nhất của `site_settings`.
export type SiteSettingsRecord = {
  booking_form_url: string;
  fanpage_url: string | null;
  messenger_url: string | null;
  contact_email: string | null;
  updated_at: string;
};

// Dữ liệu ban đầu của `SettingsForm` (PG-22); `last_saved` lấy từ audit_log.
export type SiteSettingsEditView = { record: SiteSettingsRecord; last_saved: LastSaved | null };

export type AdminUser = {
  id: number;
  email: string;
  displayName: string;
  role: AdminRole;
  readerId: string | null;
};
