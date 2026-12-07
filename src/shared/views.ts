// Kiểu dữ liệu các loader trang công khai trả cho trang và component.
// Chuỗi đã bản địa hoá, Markdown đã thành HTML, URL media đã ghép từ MEDIA_BASE_URL.
// File này dùng được ở trình duyệt nên không import gì từ thư mục server.
import type { Deliverable } from './enums';

/** Cài đặt chung (bảng `site_settings`); đọc qua repository của module settings. */
export type SiteSettings = {
  bookingFormUrl: string;
  fanpageUrl: string | null;
  messengerUrl: string | null;
  contactEmail: string | null;
  updatedAt: string;
};

/** Kiểu props cho view, PublicLayout và SiteFooter. */
export type SiteLinks = Omit<SiteSettings, 'updatedAt'>;

export type ImageView = { url: string; width: number | null; height: number | null };
export type AudioView = { url: string };

export type ReaderView = {
  id: string;
  displayName: string;
  lineageName: string;
  lineageFigure: string;
  shortBio: string;
  fullBioHtml: string;
  specialties: string[];
  suitedAudience: string[];
  tools: string[];
  thumbnail: ImageView;
  introAudio: AudioView;
  /** `null` khi chưa có file, hoặc khi trùng file với `introAudio` (xem `introIsConnection`). */
  connectionAudio: AudioView | null;
  /** Audio kết nối là cùng file với audio giới thiệu: một trình phát, nhãn gộp (Q-A14, DS-128). */
  introIsConnection: boolean;
  /** Ảnh của các công cụ Reader dùng, rồi tới ảnh riêng (database-design.md mục 5.4). */
  deckPhotos: ImageView[];
};

export type AboutPageView = {
  missionHtml: string | null;
  philosophyHtml: string | null;
  readers: ReaderView[];
  links: SiteLinks;
};

/** Reader nhận gói trên thẻ gói (ReaderChips, CMP-32): offering bật của Reader đang hiện. */
export type PackageReaderChipView = {
  id: string;
  displayName: string;
  thumbnail: ImageView;
  lineageId: string;
};

export type PackageCardView = {
  id: string;
  name: string;
  /** Chữ thường, không Markdown; cùng một câu ở `/`, `/dich-vu` và `/dich-vu/{id}`. */
  summary: string | null;
  /** `null` = "Liên hệ" (EX-11). */
  priceVnd: number | null;
  maxQuestions: number | null;
  deliverables: Deliverable[];
  /** Theo `readers.sort_order`. */
  readers: PackageReaderChipView[];
  /** Không có Reader nào đang nhận: "Sắp ra mắt", không có nút (EX-10). */
  hasNoReaders: boolean;
};

/** Nhóm dịch vụ có ít nhất một gói đang bật. */
export type CategoryView = { id: string; name: string; packages: PackageCardView[] };

export type PackagesIndexView = {
  categories: CategoryView[];
  /** Đã lọc lại bằng `isRomanceTopic` (VAL-15). */
  topics: string[];
  /** `null` khi khoá NULL; component hiện câu ranh giới mặc định (F-G11). */
  scopeDisclaimerHtml: string | null;
  /** Cùng khoá với `/quy-trinh` và Trang chủ (Q-M08). */
  resultDeliveryHtml: string | null;
  paymentSummaryHtml: string | null;
  links: SiteLinks;
};

export type PackagePageView = {
  id: string;
  name: string;
  categoryName: string;
  /** Số gói đang bật trong nhóm, để quyết định dòng "Thuộc nhóm" (CMP-33). */
  categoryPackageCount: number;
  /** Chữ thường, không Markdown: lời dẫn trang và `meta description`. */
  summary: string | null;
  descriptionHtml: string;
  /** `null` = "Liên hệ" (EX-11). */
  priceVnd: number | null;
  maxQuestions: number | null;
  deliverables: Deliverable[];
  turnaroundMin: number;
  turnaroundMax: number;
  /** Chữ thường, giữ xuống dòng (CMP-35). */
  followUpScope: string | null;
  /** Offering đang bật của Reader đang hiện, theo `readers.sort_order`; rỗng là EX-10. */
  readers: ReaderView[];
  topics: string[];
  scopeDisclaimerHtml: string | null;
  /** Khối PackageNext (PG-04); `null` thì component hiện câu dự phòng trong i18n. */
  energyConnectionHtml: string | null;
  links: SiteLinks;
};
