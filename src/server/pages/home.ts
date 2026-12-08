// Loader Trang chủ `/` (api-specification.md mục 4, database-design.md mục 8): một `db.batch`
// gồm cài đặt chung, chín khoá `site_content`, chủ đề, Reader, nhóm và gói, hướng dẫn trải bài.
// Dựng từ các câu lệnh và hàm `to…` của trang Về chúng tôi, Gói, Quy trình, Hướng dẫn.
import type { AppConfig } from '../../config/config';
import type { Database } from '../db/client';
import { siteSettingsQuery, toSiteLinks } from '../modules/settings/repository';
import { siteContentQuery, toSiteContent } from '../modules/site-content/repository';
import type { Locale } from '../../shared/localized';
import type { HomePageView } from '../../shared/views';
import { readerViewsQueries, toReaderViews } from './about';
import { guideViewsQueries, toGuideViews } from './guides';
import { categoryViewsQueries, toCategoryViews, toTopicNames, topicsQuery } from './packages';
import { PROCESS_CONTENT_KEYS, toProcessContent } from './process';

const HOME_CONTENT_KEYS = [
  'tagline',
  'mission',
  'reading_principles',
  'scope_disclaimer',
  ...PROCESS_CONTENT_KEYS,
] as const;

/**
 * Câu mở đầu nhập ở ô chữ thường (PG-15): không render Markdown để `h1` không chứa khối (`<p>`,
 * tiêu đề, danh sách). Mỗi dòng có chữ thành một dòng hiển thị (DS-123); không còn dòng nào thì `null`.
 */
function taglineLines(text: string | null): string[] | null {
  const lines = (text ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');
  return lines.length > 0 ? lines : null;
}

export async function loadHomePage(
  db: Database,
  cfg: AppConfig,
  locale: Locale,
): Promise<HomePageView> {
  // Batch có nhiều nhóm câu lệnh độ dài cố định: tách kết quả theo vị trí, TypeScript kiểm kiểu.
  const [
    settingsRows,
    contentRows,
    topicRows,
    readerRows,
    readerToolRows,
    readerToolPhotoRows,
    readerDeckPhotoRows,
    categoryRows,
    packageRows,
    packageReaderRows,
    guideRows,
    infographicRows,
  ] = await db.batch([
    siteSettingsQuery(db),
    siteContentQuery(db, HOME_CONTENT_KEYS),
    topicsQuery(db),
    ...readerViewsQueries(db, {}),
    ...categoryViewsQueries(db),
    ...guideViewsQueries(db),
  ]);
  const content = toSiteContent(contentRows, locale);

  return {
    taglineLines: taglineLines(content.markdown('tagline')),
    missionHtml: content.html('mission'),
    readingPrinciplesHtml: content.html('reading_principles'),
    scopeDisclaimerHtml: content.html('scope_disclaimer'),
    ...toProcessContent(content),
    readers: toReaderViews(
      [readerRows, readerToolRows, readerToolPhotoRows, readerDeckPhotoRows],
      cfg,
      locale,
    ),
    categories: toCategoryViews([categoryRows, packageRows, packageReaderRows], cfg, locale),
    topics: toTopicNames(topicRows, locale),
    guides: toGuideViews([guideRows, infographicRows], cfg, locale),
    links: toSiteLinks(settingsRows),
  };
}
