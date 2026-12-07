import { localizedPath } from '../i18n/routes';
import type { Usage } from './api-types';
import type { GuideMethod } from './enums';

export const READER_LIST_HREF = `${localizedPath('about', 'vi')}#reader`;

/** Đăng xuất do Cloudflare Access cung cấp (api-specification.md mục 2.1). */
export const LOGOUT_HREF = '/cdn-cgi/access/logout';

export const ADMIN_HOME_HREF = '/admin';

export const ADMIN_HISTORY_HREF = '/admin/history';

/** Trang chặn: middleware chuyển `/admin*` bị chặn tới đây bằng `next()` kèm `locals.gate`. */
export const ADMIN_GATE_PATH = '/admin/gate';

export const readerAnchor = (id: string): string => `reader-${id}`;

export const packageHref = (id: string): string => `${localizedPath('services', 'vi')}/${id}`;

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

const ADMIN_GUIDES_HREF = '/admin/guides';

/** `method` của API (tham số đường dẫn, `entity_id` của nhật ký); chỉ khoá riêng của GUIDE_ANCHORS. */
export const isGuideMethod = (value: string | undefined): value is GuideMethod =>
  value !== undefined && Object.hasOwn(GUIDE_ANCHORS, value);

/** Trang quản trị của nơi đang dùng một mục (D-08, D-17); hướng dẫn dùng slug quản trị. */
export function mediaUsageHref(u: Usage): string {
  const id = encodeURIComponent(u.entity_id);
  switch (u.entity_type) {
    case 'reader':
      return `/admin/readers/${id}`;
    case 'package':
      return `/admin/packages/${id}`;
    case 'tool':
      return '/admin/catalog#cong-cu';
    case 'draw_guide':
      return isGuideMethod(u.entity_id)
        ? `${ADMIN_GUIDES_HREF}/${GUIDE_ANCHORS[u.entity_id]}`
        : ADMIN_GUIDES_HREF;
  }
}
