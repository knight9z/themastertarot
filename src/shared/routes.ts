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

export const GUIDE_ANCHORS: Record<GuideMethod, string> = {
  tarot: 'tarot',
  astrology: 'ban-do-sao',
  i_ching: 'kinh-dich',
};

const ADMIN_GUIDES_HREF = '/admin/guides';

const isGuideMethod = (value: string): value is GuideMethod => Object.hasOwn(GUIDE_ANCHORS, value);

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
