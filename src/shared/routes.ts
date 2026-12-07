import { localizedPath } from '../i18n/routes';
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
