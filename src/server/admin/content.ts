// Dữ liệu trang Nội dung chung quản trị (PG-19): loader mỏng ghép listSiteContentForAdmin và
// getSiteContentForEdit (T4.12); không có SQL riêng. Nhóm, thứ tự và "Hiện ở" theo bảng PG-19
// (CONTENT_GROUPS, CONTENT_WHERE). Đường dẫn quản trị dùng chính khoá (`/admin/content/<khoá>`, D-04);
// khoá lạ → `null` (404). Mục "đang trống" khi `value` NULL; trạng thái nói đúng việc website làm
// (CONTENT_EMPTY: ẩn, câu mặc định, hoặc cả hai). Vai trò chỉ chọn lời nhắc Q-A21, không kiểm quyền.
import { ta } from '../../i18n/t';
import type {
  BlockListItemView,
  ContentEditPageView,
  ContentListPageView,
} from '../../shared/admin-views';
import type { AdminUser, SiteContentRecord } from '../../shared/api-types';
import type { SiteContentKey } from '../../shared/enums';
import { toLastSavedView } from '../../shared/last-saved';
import { adminContentHref } from '../../shared/routes';
import {
  CONTENT_GROUPS,
  CONTENT_WHERE,
  contentStateKey,
  isVerbatimContent,
} from '../../shared/site-content-blocks';
import type { Database } from '../db/client';
import { getSiteContentForEdit, listSiteContentForAdmin } from '../modules/site-content/service';

const isReader = (user: AdminUser) => user.role === 'reader';

/** "Hiện ở: Quy trình, Trang chủ, Gói dịch vụ". */
const whereText = (key: SiteContentKey): string =>
  ta('content.where', {
    pages: CONTENT_WHERE[key]
      .map((page) => ta(`content.page.${page}`))
      .join(ta('content.pageSeparator')),
  });

function contentRow(key: SiteContentKey, record: SiteContentRecord | undefined): BlockListItemView {
  const on = record !== undefined && record.value !== null;
  return {
    href: adminContentHref(key),
    title: ta(`content.label.${key}`),
    where: whereText(key),
    state: { on, text: ta(contentStateKey(key, on)) },
    ...(isVerbatimContent(key) && { tag: ta('content.verbatimTag') }),
  };
}

/** `/admin/content`: 4 nhóm theo trang hiện chính, 10 dòng theo bảng PG-19. Một truy vấn đọc. */
export async function loadContentListPage(
  db: Database,
  user: AdminUser,
): Promise<ContentListPageView> {
  const records = new Map((await listSiteContentForAdmin(db)).map((r) => [r.key, r]));
  return {
    groups: CONTENT_GROUPS.map((group) => ({
      id: `g-${group.page}`,
      title: ta(`content.page.${group.page}`),
      items: group.keys.map((key) => contentRow(key, records.get(key))),
    })),
    agreementNote: isReader(user),
  };
}

/**
 * `/admin/content/[key]`: `key` là tham số đường dẫn thô; ngoài 10 khoá (kể cả `toString`,
 * `__proto__`) thì getSiteContentForEdit trả `null` mà không truy vấn D1 → trang hiện 404.
 */
export async function loadContentEditPage(
  db: Database,
  user: AdminUser,
  key: string,
): Promise<ContentEditPageView | null> {
  const content = await getSiteContentForEdit(db, key);
  if (!content) return null;
  const blockKey = content.record.key;
  return {
    key: blockKey,
    title: ta(`content.label.${blockKey}`),
    content,
    lastSaved: toLastSavedView(content.last_saved),
    agreementNote: isReader(user),
  };
}
