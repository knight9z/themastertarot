// Kiểu dữ liệu các loader trang công khai trả cho trang và component.
// Chuỗi đã bản địa hoá, Markdown đã thành HTML, URL media đã ghép từ MEDIA_BASE_URL.
// File này dùng được ở trình duyệt nên không import gì từ thư mục server.
import type { Deliverable, GuideMethod } from './enums';
import type { TopicCount } from './guide-parse';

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

/**
 * Các bước đăng ký tách từ `site_content.process_steps` theo D-07 (`parseSteps`), đã bỏ tiền tố
 * "Bước N:". `null` khi khoá NULL hoặc nội dung không mở đầu bằng danh sách: khi đó trang hiện
 * `processStepsHtml` như văn xuôi.
 */
export type ProcessStepsView = {
  /** HTML nội dòng của từng bước, không bọc `<p>` (đặt trong `p.step-text`, CMP-38). */
  stepsHtml: string[];
  /** Đoạn sau danh sách (`.steps-after`); `null` khi không có. */
  afterHtml: string | null;
};

/** Phần nội dung chung của trang Quy trình, dùng lại ở khối Cách đăng ký của Trang chủ. */
export type ProcessContentView = {
  /** Cả khối `process_steps` dạng văn xuôi; `null` khi khoá NULL. */
  processStepsHtml: string | null;
  processSteps: ProcessStepsView | null;
  /** Cả khối, bọc trong `figure.intuition` (D-07, CMP-39). */
  readerChoiceGuidanceHtml: string | null;
  /** Cùng khoá với `/dich-vu` (Q-M08). */
  resultDeliveryHtml: string | null;
  energyConnectionHtml: string | null;
  /** Cùng khoá với `/dich-vu` (Q-M08). */
  paymentSummaryHtml: string | null;
};

export type ProcessPageView = ProcessContentView & { links: SiteLinks };

/** Một phương pháp trải bài có nội dung (`option_reader_draws` khác NULL; database-design 5.11). */
export type GuideView = {
  method: GuideMethod;
  /** `tarot`, `ban-do-sao`, `kinh-dich` (GUIDE_ANCHORS). */
  anchor: string;
  title: string;
  /** Người viết hướng dẫn (Q-M05); `null` khi chưa ghi. */
  author: string | null;
  optionReaderDrawsHtml: string;
  /**
   * Cách 2; với Tarot là chữ trước dòng số lá đầu tiên (hiện trên TopicCountList). `null` khi không
   * còn chữ.
   */
  optionSelfDrawHtml: string | null;
  /** Tarot: chữ sau dòng số lá đầu tiên (vd. câu "Lưu ý"), hiện dưới TopicCountList; khác thì `null`. */
  optionSelfDrawAfterHtml: string | null;
  /** Số con số theo chủ đề khi tự bốc (TopicCountList, CMP-44); chỉ Tarot, phương pháp khác rỗng. */
  topicCounts: TopicCount[];
  bodyHtml: string | null;
  infographics: ImageView[];
};

export type GuidesPageView = { guides: GuideView[]; links: SiteLinks };

export type HomePageView = ProcessContentView & {
  /** Câu mở đầu: chữ thường (không phải Markdown), mỗi phần tử một dòng; `null` khi chưa có. */
  taglineLines: string[] | null;
  missionHtml: string | null;
  readingPrinciplesHtml: string | null;
  /** `null` khi khoá NULL; component hiện câu ranh giới mặc định (F-G11). */
  scopeDisclaimerHtml: string | null;
  /** Reader đang hiện theo `sort_order`; Trang chủ chỉ dùng phần rút gọn (DS-121). */
  readers: ReaderView[];
  categories: CategoryView[];
  /** Đã lọc lại bằng `isRomanceTopic` (VAL-15). */
  topics: string[];
  /** Bản gọn, cùng quy tắc ẩn với `/huong-dan-trai-bai`. */
  guides: GuideView[];
  links: SiteLinks;
};

/** Trang chỉ cần chân trang: thông điệp vũ trụ, trang lỗi 404. */
export type BasicPageView = { links: SiteLinks };
