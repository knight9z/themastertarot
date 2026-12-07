// Dữ liệu trang Nhật ký thay đổi (PG-23, CMP-79): loader mỏng trên listAuditLog, listAuditActors
// (T4.5), không có SQL riêng. Bộ lọc và "Xem thêm" là link (`?entity_type=…&actor_email=…&action=…&page=N`),
// không có API đọc: trang N lấy một lần N × 30 dòng mới nhất (cộng dồn, như /admin/blessings). Giá trị
// trước/sau của Cài đặt chung chỉ tới người sửa được cài đặt chung (F-AD10): lọc ở đây, phía server.
import { auditFieldLabel, diffFields } from '../../shared/audit-diff';
import type { HistoryChangeView, HistoryPageView, HistoryRowView } from '../../shared/admin-views';
import type { AdminUser } from '../../shared/api-types';
import { vnDateDisplay, vnTimeDisplay } from '../../shared/dates';
import {
  AUDIT_ACTIONS,
  ENTITY_TYPES,
  SITE_CONTENT_KEYS,
  type AuditAction,
  type EntityType,
  type SiteContentKey,
} from '../../shared/enums';
import { LIMITS } from '../../shared/limits';
import {
  ADMIN_BLESSINGS_HREF,
  ADMIN_CATALOG_CATEGORIES_HREF,
  ADMIN_CATALOG_LINEAGES_HREF,
  ADMIN_CATALOG_TOOLS_HREF,
  ADMIN_CONTENT_HREF,
  ADMIN_GUIDES_HREF,
  ADMIN_MEDIA_HREF,
  ADMIN_SETTINGS_HREF,
  ADMIN_TOPICS_HREF,
  adminContentHref,
  adminGuideHref,
  adminHistoryHref,
  adminPackageHref,
  adminReaderHref,
  isGuideMethod,
} from '../../shared/routes';
import { ta } from '../../i18n/t';
import type { Database } from '../db/client';
import { listAuditActors } from '../modules/audit/repository';
import { listAuditLog, type AuditRow } from '../modules/audit/service';
import { can } from '../modules/auth/can';

export type HistoryQuery = {
  entityType: EntityType | null;
  actorEmail: string | null;
  action: AuditAction | null;
  page: number;
};

/** Email dài hơn mức này không thể là người làm (RFC 5321), coi như không lọc. */
const MAX_EMAIL_LENGTH = 254;

/** Trường sổ sách đổi ở mọi lần lưu; giờ của dòng nhật ký đã nói lúc nào. */
const HIDDEN_PATHS = new Set(['updated_at', 'created_at']);

const DAY_MS = 24 * 60 * 60 * 1000;

const oneOf = <T extends string>(values: readonly T[], value: string | null): T | null =>
  (values as readonly (string | null)[]).includes(value) ? (value as T) : null;

/**
 * Tham số của `/admin/history`. Loại nội dung và thao tác phải đúng một giá trị enum, khác đi → không
 * lọc. `actor_email` ở đây chỉ kiểm độ dài; loader so với danh sách người làm. `page` chỉ nhận số
 * nguyên dương viết bằng chữ số; khác đi → 1; lớn hơn LIMITS.historyMaxPages → trần đó, để một request
 * không bao giờ đòi D1 trả số dòng không giới hạn.
 */
export function parseHistoryQuery(params: URLSearchParams): HistoryQuery {
  const actor = params.get('actor_email') ?? '';
  const raw = params.get('page') ?? '';
  const page = /^\d+$/.test(raw) ? Number(raw) : 1;
  return {
    entityType: oneOf(ENTITY_TYPES, params.get('entity_type')),
    actorEmail: actor !== '' && actor.length <= MAX_EMAIL_LENGTH ? actor : null,
    action: oneOf(AUDIT_ACTIONS, params.get('action')),
    page: Math.min(Math.max(page, 1), LIMITS.historyMaxPages),
  };
}

const isSiteContentKey = (id: string): id is SiteContentKey =>
  (SITE_CONTENT_KEYS as readonly string[]).includes(id);

/**
 * Trang quản trị của mục trong một dòng nhật ký. `null` khi mục không còn, và với Cài đặt chung khi
 * người xem không sửa được cài đặt chung. Hướng dẫn dùng slug quản trị (GUIDE_ANCHORS).
 */
export function auditEntityHref(row: AuditRow, viewer: AdminUser): string | null {
  if (!row.entityExists) return null;
  const id = row.entityId;
  switch (row.entityType) {
    case 'reader':
      return adminReaderHref(id);
    case 'package':
      return adminPackageHref(id);
    case 'lineage':
      return ADMIN_CATALOG_LINEAGES_HREF;
    case 'tool':
      return ADMIN_CATALOG_TOOLS_HREF;
    case 'category':
      return ADMIN_CATALOG_CATEGORIES_HREF;
    case 'topic':
      return ADMIN_TOPICS_HREF;
    case 'draw_guide':
      return isGuideMethod(id) ? adminGuideHref(id) : ADMIN_GUIDES_HREF;
    case 'site_content':
      return isSiteContentKey(id) ? adminContentHref(id) : ADMIN_CONTENT_HREF;
    case 'blessing':
      return ADMIN_BLESSINGS_HREF;
    case 'media':
      return ADMIN_MEDIA_HREF;
    case 'site_settings':
      return can(viewer, 'update', 'site_settings') ? ADMIN_SETTINGS_HREF : null;
  }
}

function changesOf(row: AuditRow): HistoryChangeView[] {
  return diffFields(row.before, row.after)
    .filter((c) => !HIDDEN_PATHS.has(c.path))
    .map((c) => ({ label: auditFieldLabel(c.path), before: c.before, after: c.after }));
}

function toRowView(row: AuditRow, viewer: AdminUser): HistoryRowView {
  const ownerOnly = row.entityType === 'site_settings' && !can(viewer, 'update', 'site_settings');
  const at = new Date(row.occurredAt);
  return {
    id: row.id,
    time: vnTimeDisplay(at),
    iso: row.occurredAt,
    action: row.action,
    entityType: row.entityType,
    entityLabel: row.entityLabel,
    href: auditEntityHref(row, viewer),
    gone: !row.entityExists,
    actorEmail: row.actorEmail,
    actorName: row.actorDisplayName,
    // Không so sánh, không đưa giá trị nào vào dữ liệu trang khi người xem không được thấy.
    changes: ownerOnly ? [] : changesOf(row),
    ownerOnly,
  };
}

function dayLabel(date: string, now: Date): string {
  if (date === vnDateDisplay(now)) return ta('history.day.today', { date });
  if (date === vnDateDisplay(new Date(now.getTime() - DAY_MS))) {
    return ta('history.day.yesterday', { date });
  }
  return date;
}

/**
 * Trang N: N × 30 dòng mới nhất khớp bộ lọc, nhóm theo ngày giờ Việt Nam. Đọc thêm một dòng để biết
 * dòng đầu tiên của lần "Xem thêm" kế tiếp; ở trang trần thì không đọc thêm và không có "Xem thêm".
 * `actor_email` chỉ lọc khi khớp (không phân biệt hoa thường) một người trong nhật ký.
 */
export async function loadHistoryPage(
  db: Database,
  viewer: AdminUser,
  query: HistoryQuery,
  now: Date = new Date(),
): Promise<HistoryPageView> {
  const actorRows = await listAuditActors(db);
  const wanted = query.actorEmail?.toLowerCase();
  const actor = actorRows.find((a) => a.email.toLowerCase() === wanted);
  const filters = {
    entityType: query.entityType,
    actorEmail: actor?.email ?? null,
    action: query.action,
  };

  const pageSize = query.page * LIMITS.historyPage;
  const canMore = query.page < LIMITS.historyMaxPages;
  const result = await listAuditLog(db, {
    ...(filters.entityType ? { entityType: filters.entityType } : {}),
    ...(filters.actorEmail ? { actorEmail: filters.actorEmail } : {}),
    ...(filters.action ? { action: filters.action } : {}),
    page: 1,
    pageSize: canMore ? pageSize + 1 : pageSize,
  });
  const rows = result.items.slice(0, pageSize);
  const next = canMore ? result.items[pageSize] : undefined;

  const days: HistoryPageView['days'] = [];
  for (const row of rows) {
    const key = vnDateDisplay(new Date(row.occurredAt));
    let day = days.at(-1);
    if (day?.key !== key) {
      day = { key, label: dayLabel(key, now), items: [] };
      days.push(day);
    }
    day.items.push(toRowView(row, viewer));
  }

  return {
    filters,
    actors: actorRows.map((a) => ({ email: a.email, label: a.displayName ?? a.email })),
    hasAny: actorRows.length > 0,
    total: result.total,
    shown: rows.length,
    days,
    moreHref: next ? adminHistoryHref(filters, query.page + 1, next.id) : null,
    atCap: !canMore && rows.length < result.total,
  };
}
