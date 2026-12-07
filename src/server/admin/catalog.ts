// Dữ liệu trang Danh mục và Chủ đề quản trị (PG-15, PG-16): loader mỏng ghép listCatalogForAdmin
// (T4.7) và listTopicsForAdmin (T4.8); không có SQL riêng. Vai trò chỉ chọn lời nhắc Q-A21, không
// kiểm quyền: mọi tài khoản sửa được danh mục và chủ đề (Q-A21).
import type { AppConfig } from '../../config/config';
import type { CatalogPageView, TopicsPageView } from '../../shared/admin-views';
import type { AdminUser } from '../../shared/api-types';
import { isRomanceTopic } from '../../shared/topics';
import type { Database } from '../db/client';
import { listCatalogForAdmin } from '../modules/catalog/service';
import { listTopicsForAdmin } from '../modules/topics/service';

/** Lời nhắc Q-A21 cho tài khoản Reader: phần chung do chủ dự án sửa (chỉ nhắc, không chặn). */
const agreementNoteFor = (user: AdminUser) => user.role === 'reader';

/** `/admin/catalog`: dòng chảy, công cụ (kèm ảnh), nhóm dịch vụ; mỗi mục kèm nơi đang dùng. */
export async function loadCatalogPage(
  db: Database,
  cfg: AppConfig,
  user: AdminUser,
): Promise<CatalogPageView> {
  return { catalog: await listCatalogForAdmin(db, cfg), agreementNote: agreementNoteFor(user) };
}

/**
 * `/admin/topics`. API không bao giờ lưu chủ đề tình cảm; dòng lọt vào D1 bằng đường khác (sửa tay,
 * khôi phục bản sao lưu cũ) cũng không hiện ở đây (BR-01, VAL-15).
 */
export async function loadTopicsPage(db: Database, user: AdminUser): Promise<TopicsPageView> {
  const topics = (await listTopicsForAdmin(db)).filter(
    (topic) => !isRomanceTopic(topic.name.vi) && !isRomanceTopic(topic.name.en ?? ''),
  );
  return { topics, agreementNote: agreementNoteFor(user) };
}
