// Dữ liệu trang hướng dẫn quản trị (PG-17, PG-18): loader mỏng ghép listGuidesForAdmin và
// getGuideForEdit (T4.12); không có SQL riêng. Đường dẫn quản trị dùng slug của anchor công khai
// (`tarot`, `ban-do-sao`, `kinh-dich`), tra GUIDE_ADMIN_SLUGS (D-04); slug lạ → `null` (404).
// Hướng dẫn "đang trống" khi `option_reader_draws` NULL: website ẩn mục đó (database-design 5.11,
// DS-134), không có trạng thái "đang cập nhật". Vai trò chỉ chọn lời nhắc Q-A21, không kiểm quyền.
import type { AppConfig } from '../../config/config';
import { ta } from '../../i18n/t';
import type {
  BlockListItemView,
  GuideEditPageView,
  GuideListPageView,
} from '../../shared/admin-views';
import type { AdminUser, DrawGuideRecord } from '../../shared/api-types';
import type { GuideMethod } from '../../shared/enums';
import { toLastSavedView } from '../../shared/last-saved';
import { adminGuideHref, guideMethodFromSlug } from '../../shared/routes';
import type { Database } from '../db/client';
import { getGuideForEdit, listGuidesForAdmin } from '../modules/guides/service';

const isReader = (user: AdminUser) => user.role === 'reader';

/**
 * Dòng phụ: Tarot tóm tắt nội dung (kèm số ảnh infographic khi có), hai hướng dẫn còn lại ghi người
 * viết theo phân công (Q-M05).
 */
function guideWhere(guide: DrawGuideRecord): string {
  const photos = guide.infographic_ids.length;
  if (guide.method !== 'tarot') return ta(`guides.where.${guide.method}`);
  return photos > 0
    ? ta('guides.where.tarot.infographics', { n: photos })
    : ta('guides.where.tarot');
}

function guideRow(guide: DrawGuideRecord): BlockListItemView {
  const on = guide.option_reader_draws !== null;
  return {
    href: adminGuideHref(guide.method),
    title: ta('guide.title', { method: ta(`guide.method.${guide.method}`) }),
    where: guideWhere(guide),
    state: { on, text: ta(on ? 'guides.state.shown' : 'guides.state.empty') },
  };
}

/** `/admin/guides`: đúng ba hướng dẫn theo thứ tự trên website (tarot, bản đồ sao, Kinh Dịch). */
export async function loadGuideListPage(db: Database, user: AdminUser): Promise<GuideListPageView> {
  const guides = await listGuidesForAdmin(db);
  return { items: guides.map(guideRow), agreementNote: isReader(user) };
}

/**
 * `/admin/guides/[method]`: `slug` là tham số đường dẫn; không phải slug quản trị (kể cả method
 * thô của API như `i_ching`) → `null` (trang hiện 404 trong khung). Lời nhắc Q-A21 cho tài khoản
 * Reader, trừ hướng dẫn Kinh Dịch (Mèo viết theo phân công, Q-M05).
 */
export async function loadGuideEditPage(
  db: Database,
  cfg: AppConfig,
  user: AdminUser,
  slug: string,
): Promise<GuideEditPageView | null> {
  const method: GuideMethod | null = guideMethodFromSlug(slug);
  if (method === null) return null;
  const guide = await getGuideForEdit(db, cfg, method);
  return {
    method,
    guide,
    lastSaved: toLastSavedView(guide.last_saved),
    agreementNote: isReader(user) && method !== 'i_ching',
  };
}
