// Loader trang Về chúng tôi (api-specification.md mục 4, database-design.md mục 8): một `db.batch`
// gồm cài đặt chung, `site_content` (mission, philosophy) và các câu lệnh dựng ReaderView.
// `readerViewsQueries` và `toReaderViews` dùng lại cho loader khác (trang gói lọc theo `packageId`).
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { mediaUrl, type AppConfig } from '../../config/config';
import type { BatchResults, Database } from '../db/client';
import {
  lineages,
  media,
  offerings,
  readerDeckPhotos,
  readers,
  readerTools,
  toolPhotos,
  tools,
} from '../db/schema';
import { siteSettingsQuery, toSiteLinks } from '../modules/settings/repository';
import { siteContentQuery, toSiteContent } from '../modules/site-content/repository';
import { localize, localizeList, type Locale } from '../../shared/localized';
import { renderMarkdown } from '../../shared/markdown';
import { isRomanceTopic } from '../../shared/topics';
import type { AboutPageView, ImageView, ReaderView } from '../../shared/views';

type ReaderFilter = { packageId?: string };

/** Reader đang hiện; có `packageId` thì chỉ Reader có offering đang bật của gói đó. */
function readerCondition(db: Database, opts: ReaderFilter) {
  const active = eq(readers.isActive, true);
  if (opts.packageId === undefined) return active;
  const offering = db
    .select({ readerId: offerings.readerId })
    .from(offerings)
    .where(and(eq(offerings.packageId, opts.packageId), eq(offerings.isActive, true)));
  return and(active, inArray(readers.id, offering));
}

/** Câu lệnh dựng ReaderView, độ dài cố định, để ghép vào `db.batch` của loader. Không tự chạy. */
export function readerViewsQueries(db: Database, opts: ReaderFilter) {
  const thumbnail = alias(media, 'thumbnail');
  const introAudio = alias(media, 'intro_audio');
  const connectionAudio = alias(media, 'connection_audio');

  // `readers_active_complete` bảo đảm Reader đang hiện có thumbnail và audio giới thiệu.
  // Cột của ba bản `media` phải có tên riêng: trong batch, Drizzle đọc kết quả D1 dạng object
  // theo tên cột, các cột trùng tên (`r2_key`) sẽ đè lên nhau.
  const readerRows = db
    .select({
      id: readers.id,
      displayName: readers.displayName,
      shortBio: readers.shortBio,
      fullBio: readers.fullBio,
      specialties: readers.specialties,
      suitedAudience: readers.suitedAudience,
      lineageName: lineages.name,
      lineageFigure: lineages.figure,
      thumbnailKey: sql<string>`${thumbnail.r2Key}`.as('thumbnail_key'),
      thumbnailWidth: sql<number | null>`${thumbnail.width}`.as('thumbnail_width'),
      thumbnailHeight: sql<number | null>`${thumbnail.height}`.as('thumbnail_height'),
      introAudioId: readers.introAudioId,
      introAudioKey: sql<string>`${introAudio.r2Key}`.as('intro_audio_key'),
      connectionAudioId: readers.connectionAudioId,
      connectionAudioKey: sql<string | null>`${connectionAudio.r2Key}`.as('connection_audio_key'),
    })
    .from(readers)
    .innerJoin(lineages, eq(lineages.id, readers.lineageId))
    .innerJoin(thumbnail, eq(thumbnail.id, readers.thumbnailId))
    .innerJoin(introAudio, eq(introAudio.id, readers.introAudioId))
    .leftJoin(connectionAudio, eq(connectionAudio.id, readers.connectionAudioId))
    .where(readerCondition(db, opts))
    .orderBy(asc(readers.sortOrder), asc(readers.id));

  const toolRows = db
    .select({ readerId: readerTools.readerId, name: tools.name })
    .from(readerTools)
    .innerJoin(readers, eq(readers.id, readerTools.readerId))
    .innerJoin(tools, eq(tools.id, readerTools.toolId))
    .where(readerCondition(db, opts))
    .orderBy(asc(readerTools.sortOrder), asc(readerTools.toolId));

  // Ảnh công cụ: theo thứ tự công cụ của Reader, trong mỗi công cụ theo thứ tự ảnh.
  const toolPhotoRows = db
    .select({
      readerId: readerTools.readerId,
      r2Key: media.r2Key,
      width: media.width,
      height: media.height,
    })
    .from(readerTools)
    .innerJoin(readers, eq(readers.id, readerTools.readerId))
    .innerJoin(toolPhotos, eq(toolPhotos.toolId, readerTools.toolId))
    .innerJoin(media, eq(media.id, toolPhotos.mediaId))
    .where(readerCondition(db, opts))
    .orderBy(
      asc(readerTools.sortOrder),
      asc(readerTools.toolId),
      asc(toolPhotos.sortOrder),
      asc(toolPhotos.mediaId),
    );

  const deckPhotoRows = db
    .select({
      readerId: readerDeckPhotos.readerId,
      r2Key: media.r2Key,
      width: media.width,
      height: media.height,
    })
    .from(readerDeckPhotos)
    .innerJoin(readers, eq(readers.id, readerDeckPhotos.readerId))
    .innerJoin(media, eq(media.id, readerDeckPhotos.mediaId))
    .where(readerCondition(db, opts))
    .orderBy(asc(readerDeckPhotos.sortOrder), asc(readerDeckPhotos.mediaId));

  return [readerRows, toolRows, toolPhotoRows, deckPhotoRows] as const;
}

export type ReaderQueries = ReturnType<typeof readerViewsQueries>;
/** Phần kết quả batch ứng với `ReaderQueries`, cùng thứ tự. */
export type ReaderQueryResults = BatchResults<ReaderQueries>;

function groupByReader<T extends { readerId: string }>(rows: T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const list = groups.get(row.readerId);
    if (list) list.push(row);
    else groups.set(row.readerId, [row]);
  }
  return groups;
}

/** Bỏ phần tử trùng khoá, giữ lần xuất hiện đầu (một ảnh vừa của công cụ vừa là ảnh riêng). */
function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const k = key(item);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function toReaderViews(
  results: ReaderQueryResults,
  cfg: Pick<AppConfig, 'mediaBaseUrl'>,
  locale: Locale,
): ReaderView[] {
  const [readerRows, toolRows, toolPhotoRows, deckPhotoRows] = results;
  const toolsByReader = groupByReader(toolRows);
  const toolPhotosByReader = groupByReader(toolPhotoRows);
  const deckPhotosByReader = groupByReader(deckPhotoRows);
  const image = (p: { r2Key: string; width: number | null; height: number | null }): ImageView => ({
    url: mediaUrl(cfg, p.r2Key),
    width: p.width,
    height: p.height,
  });

  return readerRows.map((row) => {
    // Không suy cờ từ `connectionAudio === null`: `null` còn có nghĩa là chưa có file.
    const introIsConnection =
      row.connectionAudioId !== null && row.connectionAudioId === row.introAudioId;
    return {
      id: row.id,
      displayName: row.displayName,
      lineageName: localize(row.lineageName, locale) ?? '',
      lineageFigure: localize(row.lineageFigure, locale) ?? '',
      shortBio: localize(row.shortBio, locale) ?? '',
      // Dưới tên Reader h3 trong ReaderCard: tiêu đề trong mô tả dài bắt đầu từ h4.
      fullBioHtml: renderMarkdown(localize(row.fullBio, locale), { headingBase: 4 }) ?? '',
      // Lọc lại khi render (VAL-15): dữ liệu lưu trước khi API chặn, hoặc ghi ngoài API.
      specialties: localizeList(row.specialties, locale).filter((s) => !isRomanceTopic(s)),
      suitedAudience: localizeList(row.suitedAudience, locale),
      tools: (toolsByReader.get(row.id) ?? []).map((t) => localize(t.name, locale) ?? ''),
      thumbnail: image({
        r2Key: row.thumbnailKey,
        width: row.thumbnailWidth,
        height: row.thumbnailHeight,
      }),
      introAudio: { url: mediaUrl(cfg, row.introAudioKey) },
      connectionAudio:
        row.connectionAudioKey !== null && !introIsConnection
          ? { url: mediaUrl(cfg, row.connectionAudioKey) }
          : null,
      introIsConnection,
      deckPhotos: uniqueBy(
        [...(toolPhotosByReader.get(row.id) ?? []), ...(deckPhotosByReader.get(row.id) ?? [])],
        (p) => p.r2Key,
      ).map(image),
    };
  });
}

export async function loadAboutPage(
  db: Database,
  cfg: AppConfig,
  locale: Locale,
): Promise<AboutPageView> {
  const [settingsRows, contentRows, ...readerResults] = await db.batch([
    siteSettingsQuery(db),
    siteContentQuery(db, ['mission', 'philosophy']),
    ...readerViewsQueries(db, {}),
  ]);
  const content = toSiteContent(contentRows, locale);

  return {
    missionHtml: content.html('mission'),
    philosophyHtml: content.html('philosophy'),
    readers: toReaderViews(readerResults, cfg, locale),
    links: toSiteLinks(settingsRows),
  };
}
