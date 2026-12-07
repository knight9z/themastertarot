// Loader danh mục gói `/dich-vu` và trang gói `/dich-vu/{id}` (api-specification.md mục 4,
// database-design.md mục 8): mỗi loader một `db.batch`. `categoryViewsQueries`, `topicsQuery`
// và các hàm `to…` dùng lại cho batch của Trang chủ.
import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { mediaUrl, type AppConfig } from '../../config/config';
import type { Database } from '../db/client';
import { categories, media, offerings, packages, readers, siteContent, topics } from '../db/schema';
import { siteSettingsQuery, toSiteLinks } from '../modules/settings/repository';
import type { SiteContentKey } from '../../shared/enums';
import { localize, type Locale, type LocText } from '../../shared/localized';
import { renderMarkdown } from '../../shared/markdown';
import { isRomanceTopic } from '../../shared/topics';
import type {
  CategoryView,
  PackageCardView,
  PackagePageView,
  PackageReaderChipView,
  PackagesIndexView,
} from '../../shared/views';
import { readerViewsQueries, toReaderViews, type BatchResults } from './about';

/** Câu lệnh dựng CategoryView (nhóm, gói đang bật, Reader nhận gói), để ghép vào `db.batch`. */
export function categoryViewsQueries(db: Database) {
  const categoryRows = db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.id));

  const packageRows = db
    .select({
      id: packages.id,
      categoryId: packages.categoryId,
      name: packages.name,
      summary: packages.summary,
      priceVnd: packages.priceVnd,
      maxQuestions: packages.maxQuestions,
      deliverables: packages.deliverables,
    })
    .from(packages)
    .where(eq(packages.isActive, true))
    .orderBy(asc(packages.sortOrder), asc(packages.id));

  // Offering đang bật của Reader đang hiện, chỉ của gói đang bật. Các cột đều khác tên nhau
  // (Drizzle đọc kết quả batch theo tên cột).
  const readerRows = db
    .select({
      packageId: offerings.packageId,
      readerId: sql<string>`${readers.id}`.as('reader_id'),
      displayName: readers.displayName,
      lineageId: readers.lineageId,
      thumbnailKey: sql<string>`${media.r2Key}`.as('thumbnail_key'),
      thumbnailWidth: sql<number | null>`${media.width}`.as('thumbnail_width'),
      thumbnailHeight: sql<number | null>`${media.height}`.as('thumbnail_height'),
    })
    .from(offerings)
    .innerJoin(packages, eq(packages.id, offerings.packageId))
    .innerJoin(readers, eq(readers.id, offerings.readerId))
    .innerJoin(media, eq(media.id, readers.thumbnailId))
    .where(
      and(eq(offerings.isActive, true), eq(readers.isActive, true), eq(packages.isActive, true)),
    )
    .orderBy(asc(readers.sortOrder), asc(readers.id));

  return [categoryRows, packageRows, readerRows] as const;
}

export type CategoryQueries = ReturnType<typeof categoryViewsQueries>;
/** Phần kết quả batch ứng với `CategoryQueries`, cùng thứ tự. */
export type CategoryQueryResults = BatchResults<CategoryQueries>;

/** Nhóm theo `sort_order`, gói theo `sort_order`; nhóm không có gói đang bật bị bỏ. */
export function toCategoryViews(
  results: CategoryQueryResults,
  cfg: Pick<AppConfig, 'mediaBaseUrl'>,
  locale: Locale,
): CategoryView[] {
  const [categoryRows, packageRows, readerRows] = results;

  const chipsByPackage = new Map<string, PackageReaderChipView[]>();
  for (const row of readerRows) {
    const chip: PackageReaderChipView = {
      id: row.readerId,
      displayName: row.displayName,
      lineageId: row.lineageId,
      thumbnail: {
        url: mediaUrl(cfg, row.thumbnailKey),
        width: row.thumbnailWidth,
        height: row.thumbnailHeight,
      },
    };
    const list = chipsByPackage.get(row.packageId);
    if (list) list.push(chip);
    else chipsByPackage.set(row.packageId, [chip]);
  }

  const cardsByCategory = new Map<string, PackageCardView[]>();
  for (const row of packageRows) {
    const chips = chipsByPackage.get(row.id) ?? [];
    const card: PackageCardView = {
      id: row.id,
      name: localize(row.name, locale) ?? '',
      summary: localize(row.summary, locale),
      priceVnd: row.priceVnd,
      maxQuestions: row.maxQuestions,
      deliverables: row.deliverables,
      readers: chips,
      hasNoReaders: chips.length === 0,
    };
    const list = cardsByCategory.get(row.categoryId);
    if (list) list.push(card);
    else cardsByCategory.set(row.categoryId, [card]);
  }

  return categoryRows.flatMap((row) => {
    const cards = cardsByCategory.get(row.id);
    return cards ? [{ id: row.id, name: localize(row.name, locale) ?? '', packages: cards }] : [];
  });
}

/** Chủ đề theo `sort_order`, để ghép vào `db.batch`. */
export function topicsQuery(db: Database) {
  return db
    .select({ name: topics.name })
    .from(topics)
    .orderBy(asc(topics.sortOrder), asc(topics.id));
}

export type TopicRow = { name: LocText };

/**
 * Lọc lại chủ đề tình cảm trước khi hiển thị (VAL-15, BR-01), kể cả khi đã lọt vào DB.
 * Bỏ chủ đề nếu bất kỳ bản ngôn ngữ nào khớp, để bản dịch vô hại không che bản `vi`.
 */
export function toTopicNames(rows: TopicRow[], locale: Locale): string[] {
  return rows
    .filter(({ name }) => ![name.vi, name.en].some((n) => n !== undefined && isRomanceTopic(n)))
    .map(({ name }) => localize(name, locale) ?? '');
}

function siteContentQuery(db: Database, keys: SiteContentKey[]) {
  return db
    .select({ key: siteContent.key, value: siteContent.value })
    .from(siteContent)
    .where(inArray(siteContent.key, keys));
}

/** Hàm đọc HTML của một khoá `site_content`; khoá NULL hoặc rỗng trả `null`. */
function contentHtml(rows: { key: SiteContentKey; value: LocText | null }[], locale: Locale) {
  const content = new Map(rows.map((row) => [row.key, row.value]));
  return (key: SiteContentKey) => renderMarkdown(localize(content.get(key) ?? null, locale));
}

export async function loadPackagesIndex(
  db: Database,
  cfg: AppConfig,
  locale: Locale,
): Promise<PackagesIndexView> {
  const [settingsRows, contentRows, topicRows, ...categoryResults] = await db.batch([
    siteSettingsQuery(db),
    siteContentQuery(db, ['scope_disclaimer', 'result_delivery', 'payment_summary']),
    topicsQuery(db),
    ...categoryViewsQueries(db),
  ]);
  const html = contentHtml(contentRows, locale);

  return {
    categories: toCategoryViews(categoryResults, cfg, locale),
    topics: toTopicNames(topicRows, locale),
    scopeDisclaimerHtml: html('scope_disclaimer'),
    resultDeliveryHtml: html('result_delivery'),
    paymentSummaryHtml: html('payment_summary'),
    links: toSiteLinks(settingsRows),
  };
}

/** Gói không tồn tại hoặc đang tắt thì trả `null` (trang trả 404). */
export async function loadPackagePage(
  db: Database,
  cfg: AppConfig,
  id: string,
  locale: Locale,
): Promise<PackagePageView | null> {
  // `packages` và `categories` cùng có cột `name`: tên nhóm phải mang tên riêng trong batch.
  const packageRow = db
    .select({
      id: packages.id,
      name: packages.name,
      categoryName: sql`${categories.name}`.mapWith(categories.name).as('category_name'),
      summary: packages.summary,
      description: packages.description,
      priceVnd: packages.priceVnd,
      maxQuestions: packages.maxQuestions,
      deliverables: packages.deliverables,
      turnaroundMin: packages.turnaroundDaysMin,
      turnaroundMax: packages.turnaroundDaysMax,
      followUpScope: packages.followUpScope,
    })
    .from(packages)
    .innerJoin(categories, eq(categories.id, packages.categoryId))
    .where(and(eq(packages.id, id), eq(packages.isActive, true)))
    .limit(1);

  const target = alias(packages, 'target');
  const categoryPackageCount = db
    .select({ count: count() })
    .from(packages)
    .where(
      and(
        eq(packages.isActive, true),
        inArray(
          packages.categoryId,
          db.select({ categoryId: target.categoryId }).from(target).where(eq(target.id, id)),
        ),
      ),
    );

  const [settingsRows, packageRows, countRows, topicRows, contentRows, ...readerResults] =
    await db.batch([
      siteSettingsQuery(db),
      packageRow,
      categoryPackageCount,
      topicsQuery(db),
      siteContentQuery(db, ['scope_disclaimer', 'energy_connection']),
      ...readerViewsQueries(db, { packageId: id }),
    ]);
  const row = packageRows[0];
  if (!row) return null;
  const html = contentHtml(contentRows, locale);

  return {
    id: row.id,
    name: localize(row.name, locale) ?? '',
    categoryName: localize(row.categoryName, locale) ?? '',
    categoryPackageCount: countRows[0]?.count ?? 0,
    summary: localize(row.summary, locale),
    // `packages_active_complete` bảo đảm gói đang bật có mô tả.
    descriptionHtml: renderMarkdown(localize(row.description, locale)) ?? '',
    priceVnd: row.priceVnd,
    maxQuestions: row.maxQuestions,
    deliverables: row.deliverables,
    turnaroundMin: row.turnaroundMin,
    turnaroundMax: row.turnaroundMax,
    followUpScope: localize(row.followUpScope, locale),
    readers: toReaderViews(readerResults, cfg, locale),
    topics: toTopicNames(topicRows, locale),
    scopeDisclaimerHtml: html('scope_disclaimer'),
    energyConnectionHtml: html('energy_connection'),
    links: toSiteLinks(settingsRows),
  };
}
