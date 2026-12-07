// Đường đọc duy nhất của site_settings (database-design.md mục 5.18). Mọi trang và component
// nhận link qua đây; không nơi nào khác truy vấn bảng này.
import { eq } from 'drizzle-orm';
import type { Database } from '../../db/client';
import { siteSettings } from '../../db/schema';
import type { SiteLinks, SiteSettings } from '../../../shared/views';

// Kiểu khai báo ở src/shared/views.ts (trình duyệt dùng được); xuất lại để import cũ vẫn chạy.
export type { SiteLinks, SiteSettings };

type SiteSettingsRow = typeof siteSettings.$inferSelect;

/** Câu lệnh để loader gộp vào `db.batch`. */
export function siteSettingsQuery(db: Database) {
  return db.select().from(siteSettings).where(eq(siteSettings.id, 1)).limit(1);
}

export function toSiteSettings(rows: SiteSettingsRow[]): SiteSettings {
  const row = rows[0];
  if (!row) throw new Error('Thiếu dòng site_settings (id = 1); migration seed chưa chạy.');
  return {
    bookingFormUrl: row.bookingFormUrl,
    fanpageUrl: row.fanpageUrl,
    messengerUrl: row.messengerUrl,
    contactEmail: row.contactEmail,
    updatedAt: row.updatedAt,
  };
}

/** Phần link công khai (bỏ `updatedAt`) cho view của các trang công khai. */
export function toSiteLinks(rows: SiteSettingsRow[]): SiteLinks {
  const { bookingFormUrl, fanpageUrl, messengerUrl, contactEmail } = toSiteSettings(rows);
  return { bookingFormUrl, fanpageUrl, messengerUrl, contactEmail };
}

export async function getSiteSettings(db: Database): Promise<SiteSettings> {
  return toSiteSettings(await siteSettingsQuery(db));
}
