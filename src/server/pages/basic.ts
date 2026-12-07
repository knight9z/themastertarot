// Loader cho trang chỉ cần link của chân trang (thông điệp vũ trụ, 404): một câu lệnh đọc
// `site_settings`, không cần batch.
import type { Database } from '../db/client';
import { siteSettingsQuery, toSiteLinks } from '../modules/settings/repository';
import type { BasicPageView } from '../../shared/views';

export async function loadBasicPage(db: Database): Promise<BasicPageView> {
  return { links: toSiteLinks(await siteSettingsQuery(db)) };
}
