// Kiểu dữ liệu loader trang công khai trả cho trang và component (src/server/pages/*).
// Chuỗi đã bản địa hoá, Markdown đã thành HTML, URL media đã ghép từ MEDIA_BASE_URL.
import type { SiteLinks } from '../server/modules/settings/repository';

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
