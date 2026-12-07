import { localizedPath } from '../i18n/routes';
import type { UiKey } from '../i18n/t';
import type { Usage } from './api-types';
import type {
  AuditAction,
  BlessingFilter,
  EntityType,
  GuideMethod,
  MediaKind,
  SiteContentKey,
} from './enums';

export const READER_LIST_HREF = `${localizedPath('about', 'vi')}#reader`;

/**
 * Năm mục điều hướng công khai, cùng thứ tự ở menu ngang, menu điện thoại và chân trang
 * (page-specifications.md mục 2.1, 2.3; F52). Trang chủ không có mục riêng: wordmark dẫn về `/`.
 */
export const PUBLIC_NAV = [
  { href: localizedPath('about', 'vi'), label: 'site.nav.about' },
  { href: localizedPath('services', 'vi'), label: 'site.nav.packages' },
  { href: localizedPath('process', 'vi'), label: 'site.nav.process' },
  { href: localizedPath('drawGuide', 'vi'), label: 'site.nav.guides' },
  { href: localizedPath('blessing', 'vi'), label: 'site.nav.blessing' },
] as const satisfies readonly { href: string; label: UiKey }[];

/** `aria-current` của một mục: `page` ở đúng trang, `true` ở trang con (vd. `/dich-vu/x`). */
export function navCurrent(href: string, current: string | undefined): 'page' | 'true' | undefined {
  if (current === undefined) return undefined;
  if (current === href) return 'page';
  return current.startsWith(`${href}/`) ? 'true' : undefined;
}

/** Đăng xuất do Cloudflare Access cung cấp (api-specification.md mục 2.1). */
export const LOGOUT_HREF = '/cdn-cgi/access/logout';

export const ADMIN_HOME_HREF = '/admin';

export const ADMIN_HISTORY_HREF = '/admin/history';

export const ADMIN_READERS_HREF = '/admin/readers';

/** Trang sửa hồ sơ một Reader (PG-12); cũng là "Hồ sơ của tôi" của tài khoản gắn Reader đó. */
export const adminReaderHref = (id: string): string =>
  `${ADMIN_READERS_HREF}/${encodeURIComponent(id)}`;

/** Thêm Reader (PG-12, chế độ thêm mới); slug `new` được giữ chỗ cho trang này (D-20). */
export const ADMIN_READER_NEW_HREF = `${ADMIN_READERS_HREF}/new`;

/** Thẻ của một Reader trên trang Về chúng tôi ("Xem trên website" sau khi lưu hồ sơ). */
export const readerPublicHref = (id: string): string =>
  `${localizedPath('about', 'vi')}#${readerAnchor(id)}`;

export const ADMIN_PACKAGES_HREF = '/admin/packages';

/** Trang sửa một gói (PG-14). */
export const adminPackageHref = (id: string): string =>
  `${ADMIN_PACKAGES_HREF}/${encodeURIComponent(id)}`;

/** Thêm gói (PG-14, chế độ thêm mới); slug `new` được giữ chỗ cho trang này (D-20). */
export const ADMIN_PACKAGE_NEW_HREF = `${ADMIN_PACKAGES_HREF}/new`;

/** "Thêm gói vào nhóm này" (PG-13): form thêm gói chọn sẵn nhóm. */
export const adminPackageNewInCategoryHref = (categoryId: string): string =>
  `${ADMIN_PACKAGE_NEW_HREF}?category=${encodeURIComponent(categoryId)}`;

/** Danh mục (PG-15): dòng chảy, công cụ, nhóm dịch vụ; các mục có neo riêng. */
export const ADMIN_CATALOG_HREF = '/admin/catalog';
export const ADMIN_CATALOG_LINEAGES_HREF = `${ADMIN_CATALOG_HREF}#dong-chay`;
export const ADMIN_CATALOG_TOOLS_HREF = `${ADMIN_CATALOG_HREF}#cong-cu`;
export const ADMIN_CATALOG_CATEGORIES_HREF = `${ADMIN_CATALOG_HREF}#nhom-dich-vu`;

/** Chủ đề (PG-16). */
export const ADMIN_TOPICS_HREF = '/admin/topics';

/** Cài đặt chung (PG-22); chỉ người sửa được cài đặt chung thấy (F-AD10). */
export const ADMIN_SETTINGS_HREF = '/admin/settings';

/** Trang chặn: middleware chuyển `/admin*` bị chặn tới đây bằng `next()` kèm `locals.gate`. */
export const ADMIN_GATE_PATH = '/admin/gate';

export const readerAnchor = (id: string): string => `reader-${id}`;

/** Trang Gói dịch vụ ("Xem trên website" của danh sách gói quản trị). */
export const PACKAGE_LIST_HREF = localizedPath('services', 'vi');

export const packageHref = (id: string): string => `${PACKAGE_LIST_HREF}/${id}`;

/** Anchor công khai của từng hướng dẫn; cũng là slug quản trị `/admin/guides/[method]` (D-04). */
export const GUIDE_ANCHORS = {
  tarot: 'tarot',
  astrology: 'ban-do-sao',
  i_ching: 'kinh-dich',
} as const satisfies Record<GuideMethod, string>;

export type GuideAdminSlug = (typeof GUIDE_ANCHORS)[GuideMethod];

/** Slug quản trị → `method` của API: đảo GUIDE_ANCHORS, không khai báo bảng thứ hai (D-04, F12). */
export const GUIDE_ADMIN_SLUGS = Object.fromEntries(
  Object.entries(GUIDE_ANCHORS).map(([method, slug]) => [slug, method]),
) as Record<GuideAdminSlug, GuideMethod>;

/** Danh sách ba hướng dẫn (PG-17). */
export const ADMIN_GUIDES_HREF = '/admin/guides';

/** Trang sửa một hướng dẫn (PG-18), theo slug quản trị (D-04). */
export const adminGuideHref = (method: GuideMethod): string =>
  `${ADMIN_GUIDES_HREF}/${GUIDE_ANCHORS[method]}`;

/**
 * Slug của `/admin/guides/[method]` → `method` của API; slug lạ → `null` (trang hiện 404). Chỉ khoá
 * riêng của GUIDE_ADMIN_SLUGS: `i_ching` (method thô), `toString`, `__proto__` đều không phải slug.
 */
export const guideMethodFromSlug = (slug: string | undefined): GuideMethod | null =>
  slug !== undefined && Object.hasOwn(GUIDE_ADMIN_SLUGS, slug)
    ? GUIDE_ADMIN_SLUGS[slug as GuideAdminSlug]
    : null;

/** Mục của một hướng dẫn trên trang Hướng dẫn trải bài ("Hiện ở", "Xem trên website"). */
export const guidePublicHref = (method: GuideMethod): string =>
  `${localizedPath('drawGuide', 'vi')}#${GUIDE_ANCHORS[method]}`;

/** Danh sách Nội dung chung (PG-19). */
export const ADMIN_CONTENT_HREF = '/admin/content';

/** Màn hình sửa một khoá của Nội dung chung `/admin/content/[key]` (PG-19, D-04). */
export const adminContentHref = (key: SiteContentKey): string => `${ADMIN_CONTENT_HREF}/${key}`;

/** Trang Thông điệp vũ trụ công khai ("Xem trên website" sau khi lưu thông điệp). */
export const BLESSING_PUBLIC_HREF = localizedPath('blessing', 'vi');

/** Thông điệp vũ trụ quản trị (PG-20). */
export const ADMIN_BLESSINGS_HREF = '/admin/blessings';
export const ADMIN_MEDIA_HREF = '/admin/media';

/** `/admin/media` với bộ lọc loại file (`?kind=image|audio`; tất cả thì không có tham số). */
export const adminMediaHref = (kind: MediaKind | null): string =>
  kind === null ? ADMIN_MEDIA_HREF : `${ADMIN_MEDIA_HREF}?kind=${kind}`;

/** Neo của một dòng nhật ký thay đổi (`li#log-<id>`, mục đầu tiên mới hiện của "Xem thêm"). */
export const historyAnchor = (id: number): string => `log-${id}`;

/** Tham số `before` của `/admin/history`: mốc keyset `<occurred_at>_<id>` của dòng cuối đã hiện. */
export const historyCursorParam = (occurredAt: string, id: number): string => `${occurredAt}_${id}`;

/**
 * `/admin/history` với bộ lọc, mốc "cũ hơn" và số trang cộng dồn
 * (`?entity_type=…&actor_email=…&action=…&before=…&page=N`, bỏ mục không lọc và trang 1);
 * `anchorId`: nhảy tới dòng đó (`#log-<id>`).
 */
export function adminHistoryHref(
  filters: {
    entityType: EntityType | null;
    actorEmail: string | null;
    action: AuditAction | null;
  },
  opts: { before?: string | null; page?: number; anchorId?: number | null } = {},
): string {
  const { before = null, page = 1, anchorId = null } = opts;
  const params = new URLSearchParams();
  if (filters.entityType) params.set('entity_type', filters.entityType);
  if (filters.actorEmail) params.set('actor_email', filters.actorEmail);
  if (filters.action) params.set('action', filters.action);
  if (before) params.set('before', before);
  if (page > 1) params.set('page', String(page));
  const search = params.toString();
  const query = search === '' ? '' : `?${search}`;
  const hash = anchorId === null ? '' : `#${historyAnchor(anchorId)}`;
  return `${ADMIN_HISTORY_HREF}${query}${hash}`;
}

/** Neo của một thông điệp trong danh sách quản trị (`li#b-<id>`). */
export const blessingAnchor = (id: number): string => `b-${id}`;

/**
 * `/admin/blessings` với bộ lọc và số trang cộng dồn (`?filter=…&page=N`, bỏ giá trị mặc định
 * `all`, 1); `anchorId`: nhảy tới thông điệp đó (`#b-<id>`, mục đầu tiên mới hiện của "Xem thêm").
 */
export function adminBlessingsHref(
  filter: BlessingFilter,
  page = 1,
  anchorId: number | null = null,
): string {
  const params = new URLSearchParams();
  if (filter !== 'all') params.set('filter', filter);
  if (page > 1) params.set('page', String(page));
  // `toString()` thay cho `params.size` (WebKit cũ chưa có `size`).
  const search = params.toString();
  const query = search === '' ? '' : `?${search}`;
  const hash = anchorId === null ? '' : `#${blessingAnchor(anchorId)}`;
  return `${ADMIN_BLESSINGS_HREF}${query}${hash}`;
}

/** `method` của API (tham số đường dẫn, `entity_id` của nhật ký); chỉ khoá riêng của GUIDE_ANCHORS. */
export const isGuideMethod = (value: string | undefined): value is GuideMethod =>
  value !== undefined && Object.hasOwn(GUIDE_ANCHORS, value);

/** Trang quản trị của nơi đang dùng một mục (D-08, D-17); hướng dẫn dùng slug quản trị. */
export function mediaUsageHref(u: Usage): string {
  switch (u.entity_type) {
    case 'reader':
      return adminReaderHref(u.entity_id);
    case 'package':
      return adminPackageHref(u.entity_id);
    case 'tool':
      return ADMIN_CATALOG_TOOLS_HREF;
    case 'draw_guide':
      return isGuideMethod(u.entity_id) ? adminGuideHref(u.entity_id) : ADMIN_GUIDES_HREF;
  }
}
