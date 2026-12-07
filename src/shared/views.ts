// Kiểu dữ liệu các loader trang công khai trả cho trang và component.
// Chuỗi đã bản địa hoá, Markdown đã thành HTML, URL media đã ghép từ MEDIA_BASE_URL.
// File này dùng được ở trình duyệt nên không import gì từ thư mục server.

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
