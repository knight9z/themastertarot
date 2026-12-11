// Câu lệnh của `site_content` (database-design.md mục 5.14): đường đọc cho các loader trang công
// khai và lệnh của trang quản trị. 10 khoá tạo sẵn; không có lệnh tạo hay xoá khoá.
// Khoá NULL hoặc rỗng là chưa có nội dung: trang ẩn phần đó hoặc dùng câu mặc định tuỳ khoá
// (`CONTENT_EMPTY` trong src/shared/site-content-blocks.ts; `scope_disclaimer` không bao giờ ẩn, F-G11).
import { and, eq, inArray } from 'drizzle-orm';
import type { Database } from '../../db/client';
import { siteContent } from '../../db/schema';
import type { SiteContentKey } from '../../../shared/enums';
import { localize, type Locale, type LocText } from '../../../shared/localized';
import { renderMarkdown } from '../../../shared/markdown';

export type SiteContentRow = { key: SiteContentKey; value: LocText | null };

/** Câu lệnh đọc các khoá cần cho một trang, để loader gộp vào `db.batch`. */
export function siteContentQuery(db: Database, keys: readonly SiteContentKey[]) {
  return db
    .select({ key: siteContent.key, value: siteContent.value })
    .from(siteContent)
    .where(inArray(siteContent.key, [...keys]));
}

export type SiteContent = {
  markdown: (key: SiteContentKey) => string | null;
  html: (key: SiteContentKey) => string | null;
};

/** Đọc từng khoá theo `locale`: Markdown nguồn, hoặc HTML đã render; khoá NULL trả `null`. */
export function toSiteContent(rows: SiteContentRow[], locale: Locale): SiteContent {
  const content = new Map(rows.map((row) => [row.key, row.value]));
  const markdown = (key: SiteContentKey) => localize(content.get(key) ?? null, locale);
  const html = (key: SiteContentKey) => renderMarkdown(markdown(key));
  return { markdown, html };
}

// --- Trang quản trị ---

export type SiteContentFullRow = typeof siteContent.$inferSelect;

export function findSiteContent(
  db: Database,
  key: SiteContentKey,
): Promise<SiteContentFullRow | undefined> {
  return db.select().from(siteContent).where(eq(siteContent.key, key)).get();
}

/** Mọi khoá; thứ tự hiển thị (theo `SITE_CONTENT_KEYS`) do service sắp. */
export function listSiteContent(db: Database): Promise<SiteContentFullRow[]> {
  return db.select().from(siteContent);
}

/** `UPDATE` chỉ đổi dòng khi `updated_at` còn bằng `expected` (guard của commitWrite). */
export function updateSiteContentStatement(
  db: Database,
  key: SiteContentKey,
  expected: string,
  patch: Pick<SiteContentFullRow, 'value' | 'updatedAt'>,
) {
  return db
    .update(siteContent)
    .set(patch)
    .where(and(eq(siteContent.key, key), eq(siteContent.updatedAt, expected)));
}
