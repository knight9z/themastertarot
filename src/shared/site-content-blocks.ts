// Bảng mục của Nội dung chung (PG-19): nhóm theo trang hiện chính, nơi hiện của từng khoá (liệt kê
// mọi trang dùng khoá, database-design 5.14), mục nguyên văn đã chốt với khách (BR-17), mục dùng ô
// chữ thường. Một nguồn cho loader danh sách (server) và form sửa (island). Thuần.
import type { AdminKey } from '../i18n/t';
import { localizedPath } from '../i18n/routes';
import type { SiteContentKey } from './enums';

/** Trang công khai dùng một khoá. `package`: trang riêng của từng gói (không có một link chung). */
export type ContentPage = 'home' | 'about' | 'process' | 'services' | 'package';

/** 4 nhóm theo trang hiện chính, các mục theo thứ tự của bảng PG-19. */
export const CONTENT_GROUPS = [
  { page: 'home', keys: ['tagline', 'reading_principles'] },
  { page: 'about', keys: ['mission', 'philosophy'] },
  {
    page: 'process',
    keys: [
      'process_steps',
      'reader_choice_guidance',
      'result_delivery',
      'energy_connection',
      'payment_summary',
    ],
  },
  { page: 'services', keys: ['scope_disclaimer'] },
] as const satisfies readonly { page: ContentPage; keys: readonly SiteContentKey[] }[];

/** "Hiện ở": mọi trang dùng khoá, trang hiện chính đứng đầu (PG-19). */
export const CONTENT_WHERE = {
  tagline: ['home'],
  reading_principles: ['home'],
  mission: ['about', 'home'],
  philosophy: ['about'],
  process_steps: ['process', 'home'],
  reader_choice_guidance: ['process', 'home'],
  result_delivery: ['process', 'home', 'services'],
  energy_connection: ['process', 'home', 'package'],
  payment_summary: ['process', 'home', 'services'],
  scope_disclaimer: ['services', 'home', 'package'],
} as const satisfies Record<SiteContentKey, readonly [ContentPage, ...ContentPage[]]>;

/** Nội dung nguyên văn đã chốt với khách (BR-17): chỉ thông báo, ô vẫn sửa được. */
export const isVerbatimContent = (key: SiteContentKey): boolean =>
  key === 'process_steps' || key === 'reader_choice_guidance';

/** Câu mở đầu dùng ô chữ thường (GĐ); các khoá khác là Markdown. */
export const isPlainTextContent = (key: SiteContentKey): boolean => key === 'tagline';

/**
 * Khoá trống mà website không ẩn: `scope_disclaimer` NULL thì website dùng câu ranh giới mặc định
 * (F-G11, api-specification.md mục 4).
 */
export const hasDefaultContent = (key: SiteContentKey): boolean => key === 'scope_disclaimer';

const PAGE_ROUTES = {
  home: 'home',
  about: 'about',
  process: 'process',
  services: 'services',
} as const satisfies Record<Exclude<ContentPage, 'package'>, Parameters<typeof localizedPath>[0]>;

/** Link công khai của một trang; trang riêng của từng gói thì `null`. */
export const contentPageHref = (page: ContentPage): string | null =>
  page === 'package' ? null : localizedPath(PAGE_ROUTES[page], 'vi');

/**
 * Nhãn trạng thái trên website (`state-pill`). `saved`: bản đang lưu có nội dung; `next`: bản đang
 * sửa có nội dung (mặc định bằng `saved`). Có nội dung = bản tiếng Việt khác rỗng, giống server
 * (trống thì `value` NULL).
 */
export function contentStateKey(key: SiteContentKey, saved: boolean, next = saved): AdminKey {
  const fallback = hasDefaultContent(key);
  if (next === saved) {
    if (saved) return 'content.state.shown';
    return fallback ? 'content.state.emptyDefault' : 'content.state.empty';
  }
  if (next) return 'content.state.willShow';
  return fallback ? 'content.state.willDefault' : 'content.state.willHide';
}
