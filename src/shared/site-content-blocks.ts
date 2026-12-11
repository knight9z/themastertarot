// Bảng mục của Nội dung chung (PG-19): nhóm theo trang hiện chính, nơi hiện của từng khoá (liệt kê
// mọi trang dùng khoá, database-design 5.14), mục nguyên văn đã chốt với khách (BR-17), mục dùng ô
// chữ thường, việc website làm khi khoá trống. Một nguồn cho loader danh sách (server) và form sửa
// (island). Thuần.
import { t, type AdminKey } from '../i18n/t';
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
 * Website làm gì khi khoá trống (`value` NULL), theo đúng trang công khai: `hide` ẩn phần đó;
 * `default` hiện câu mặc định trong i18n (`tagline`: HomeContent, `scope_disclaimer`: ranh giới
 * không bao giờ ẩn, F-G11); `mixed` (`energy_connection`): Trang chủ và Quy trình ẩn, trang riêng
 * của từng gói hiện câu mặc định (PackageDetail).
 */
export type EmptyBehaviour = 'hide' | 'default' | 'mixed';

export const CONTENT_EMPTY = {
  tagline: 'default',
  reading_principles: 'hide',
  mission: 'hide',
  philosophy: 'hide',
  process_steps: 'hide',
  reader_choice_guidance: 'hide',
  result_delivery: 'hide',
  energy_connection: 'mixed',
  payment_summary: 'hide',
  scope_disclaimer: 'default',
} as const satisfies Record<SiteContentKey, EmptyBehaviour>;

/**
 * Câu mặc định trang công khai hiện khi khoá trống, đọc từ chính khoá i18n mà component công khai
 * dùng (không chép chữ); khoá bị ẩn khi trống thì `null`.
 */
export function contentDefaultText(key: SiteContentKey): string | null {
  switch (key) {
    case 'tagline':
      return t('home.taglineDefault');
    case 'energy_connection':
      return t('package.energyConnectionFallback');
    case 'scope_disclaimer':
      return `${t('topics.boundaryLead')} ${t('topics.boundaryDefault')}`;
    default:
      return null;
  }
}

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
 * (trống thì `value` NULL). Khi trống, câu theo CONTENT_EMPTY.
 */
export function contentStateKey(key: SiteContentKey, saved: boolean, next = saved): AdminKey {
  const empty = CONTENT_EMPTY[key];
  if (next === saved) return saved ? 'content.state.shown' : `content.state.empty.${empty}`;
  return next ? 'content.state.willShow' : `content.state.will.${empty}`;
}

/** Gợi ý dưới ô: để trống rồi bấm Lưu thì website làm gì. */
export const contentEmptyHintKey = (key: SiteContentKey): AdminKey =>
  `content.field.hint.${CONTENT_EMPTY[key]}`;

/** Câu thành công khi vừa lưu bản trống. */
export const contentSavedEmptyKey = (key: SiteContentKey): AdminKey =>
  `content.savedEmpty.${CONTENT_EMPTY[key]}`;
