// Đường đọc `site_content` cho các loader trang công khai (database-design.md mục 5.14).
// Khoá NULL hoặc rỗng là chưa có nội dung: trang ẩn phần đó (trừ `scope_disclaimer`, F-G11).
import { inArray } from 'drizzle-orm';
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
