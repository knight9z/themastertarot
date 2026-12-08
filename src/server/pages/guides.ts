// Loader trang Hướng dẫn trải bài `/huong-dan-trai-bai` (api-specification.md mục 4,
// database-design.md mục 5.11, 8): một `db.batch`. `guideViewsQueries` và `toGuideViews` dùng
// lại cho bản gọn ở Trang chủ, cùng quy tắc ẩn hướng dẫn chưa viết.
import { asc, eq, isNotNull } from 'drizzle-orm';
import { mediaUrl, type AppConfig } from '../../config/config';
import type { BatchResults, Database } from '../db/client';
import { drawGuideInfographics, drawGuides, media } from '../db/schema';
import { siteSettingsQuery, toSiteLinks } from '../modules/settings/repository';
import { GUIDE_METHODS } from '../../shared/enums';
import { parseTopicCounts } from '../../shared/guide-parse';
import { localize, type Locale } from '../../shared/localized';
import { renderMarkdown } from '../../shared/markdown';
import { GUIDE_ANCHORS } from '../../shared/routes';
import type { GuideView, GuidesPageView, ImageView } from '../../shared/views';

/**
 * Câu lệnh dựng GuideView, để ghép vào `db.batch`. Chỉ hướng dẫn có `option_reader_draws`:
 * NULL là chưa viết, trang công khai ẩn mục đó (Q-M05), kể cả ảnh của nó.
 */
export function guideViewsQueries(db: Database) {
  const written = isNotNull(drawGuides.optionReaderDraws);

  const guideRows = db
    .select({
      method: drawGuides.method,
      title: drawGuides.title,
      author: drawGuides.author,
      optionReaderDraws: drawGuides.optionReaderDraws,
      optionSelfDraw: drawGuides.optionSelfDraw,
      body: drawGuides.body,
    })
    .from(drawGuides)
    .where(written);

  // Một cột `method` duy nhất (của bảng ảnh): Drizzle đọc kết quả batch theo tên cột.
  const infographicRows = db
    .select({
      method: drawGuideInfographics.method,
      r2Key: media.r2Key,
      width: media.width,
      height: media.height,
    })
    .from(drawGuideInfographics)
    .innerJoin(drawGuides, eq(drawGuides.method, drawGuideInfographics.method))
    .innerJoin(media, eq(media.id, drawGuideInfographics.mediaId))
    .where(written)
    .orderBy(asc(drawGuideInfographics.sortOrder), asc(drawGuideInfographics.mediaId));

  return [guideRows, infographicRows] as const;
}

export type GuideQueries = ReturnType<typeof guideViewsQueries>;
/** Phần kết quả batch ứng với `GuideQueries`, cùng thứ tự. */
export type GuideQueryResults = BatchResults<GuideQueries>;

/** Theo thứ tự tarot, astrology, i_ching. Chỉ Tarot tách dòng số lá thành `topicCounts` (D-07). */
export function toGuideViews(
  results: GuideQueryResults,
  cfg: Pick<AppConfig, 'mediaBaseUrl'>,
  locale: Locale,
): GuideView[] {
  const [guideRows, infographicRows] = results;

  const imagesByMethod = new Map<string, ImageView[]>();
  for (const row of infographicRows) {
    const image = { url: mediaUrl(cfg, row.r2Key), width: row.width, height: row.height };
    const list = imagesByMethod.get(row.method);
    if (list) list.push(image);
    else imagesByMethod.set(row.method, [image]);
  }

  return [...guideRows]
    .sort((a, b) => GUIDE_METHODS.indexOf(a.method) - GUIDE_METHODS.indexOf(b.method))
    .map((row) => {
      const selfDraw = localize(row.optionSelfDraw, locale);
      const { counts, before, after } =
        row.method === 'tarot' && selfDraw !== null
          ? parseTopicCounts(selfDraw)
          : { counts: [], before: selfDraw, after: null };
      return {
        method: row.method,
        anchor: GUIDE_ANCHORS[row.method],
        title: localize(row.title, locale) ?? '',
        author: row.author,
        optionReaderDrawsHtml: renderMarkdown(localize(row.optionReaderDraws, locale)) ?? '',
        optionSelfDrawHtml: renderMarkdown(before),
        optionSelfDrawAfterHtml: renderMarkdown(after),
        topicCounts: counts,
        bodyHtml: renderMarkdown(localize(row.body, locale)),
        infographics: imagesByMethod.get(row.method) ?? [],
      };
    });
}

export async function loadGuidesPage(
  db: Database,
  cfg: AppConfig,
  locale: Locale,
): Promise<GuidesPageView> {
  const [settingsRows, ...guideResults] = await db.batch([
    siteSettingsQuery(db),
    ...guideViewsQueries(db),
  ]);
  return {
    guides: toGuideViews(guideResults, cfg, locale),
    links: toSiteLinks(settingsRows),
  };
}
