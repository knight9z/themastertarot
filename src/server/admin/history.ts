// Dữ liệu trang Nhật ký thay đổi (PG-23, CMP-79): loader mỏng trên listAuditLog, listAuditActors,
// resolveAuditRefs của module audit, không có SQL riêng. Bộ lọc và "Xem thêm" là link
// (`?entity_type=…&actor_email=…&action=…&before=…&page=N`), không có API đọc: trang N lấy một lần
// N × 30 dòng mới nhất (cộng dồn, như /admin/blessings); ở trần số trang, "Xem các thay đổi cũ hơn" mở
// một khung mới bắt đầu sau dòng cuối đã hiện (`before=<occurred_at>_<id>`). Giá trị trước/sau của Cài
// đặt chung chỉ tới người sửa được cài đặt chung (F-AD10): lọc ở đây, phía server.
import {
  auditFieldLabel,
  auditValueText,
  diffFields,
  type AuditRefs,
} from '../../shared/audit-diff';
import type { HistoryChangeView, HistoryPageView, HistoryRowView } from '../../shared/admin-views';
import type { AdminUser } from '../../shared/api-types';
import { vnDateDisplay, vnDateTimeDisplay, vnTimeDisplay } from '../../shared/dates';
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
  historyCursorParam,
  isGuideMethod,
} from '../../shared/routes';
import { ta } from '../../i18n/t';
import type { Database } from '../db/client';
import {
  listAuditActors,
  listAuditLog,
  resolveAuditRefs,
  type AuditCursor,
  type AuditRow,
} from '../modules/audit/service';
import { can } from '../modules/auth/can';

export type HistoryQuery = {
  entityType: EntityType | null;
  actorEmail: string | null;
  action: AuditAction | null;
  /** Mốc "cũ hơn" (`?before=<occurred_at>_<id>`); `null` = khung mới nhất. */
  before: AuditCursor | null;
  page: number;
};

/** Email dài hơn mức này không thể là người làm (RFC 5321), coi như không lọc. */
const MAX_EMAIL_LENGTH = 254;

/** Trường sổ sách đổi ở mọi lần lưu; giờ của dòng nhật ký đã nói lúc nào. */
const HIDDEN_PATHS = new Set(['updated_at', 'created_at']);

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * `<occurred_at>_<id>`: giờ đúng dạng cột occurred_at (`YYYY-MM-DDTHH:MM:SS.sssZ`, UTC), id nguyên
 * dương. Mốc so với cột bằng so sánh chữ, nên dạng khác (thiếu hoặc ít chữ số phần nghìn giây) sẽ so sai
 * thứ tự: không nhận.
 */
const CURSOR = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)_([1-9]\d{0,14})$/;

function parseCursor(raw: string | null): AuditCursor | null {
  const match = raw === null ? null : CURSOR.exec(raw);
  if (!match?.[1] || !match[2] || Number.isNaN(Date.parse(match[1]))) return null;
  return { occurredAt: match[1], id: Number(match[2]) };
}

const oneOf = <T extends string>(values: readonly T[], value: string | null): T | null =>
  (values as readonly (string | null)[]).includes(value) ? (value as T) : null;

/**
 * Tham số của `/admin/history`. Loại nội dung và thao tác phải đúng một giá trị enum, khác đi → không
 * lọc. `actor_email` ở đây chỉ kiểm độ dài; loader so với danh sách người làm. `before` phải đúng dạng
 * `<occurred_at>_<id>`, sai thì bỏ qua (khung mới nhất). `page` chỉ nhận số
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
    before: parseCursor(params.get('before')),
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

function changesOf(row: AuditRow, refs: AuditRefs): HistoryChangeView[] {
  const format = (path: string, value: unknown) =>
    auditValueText(row.entityType, refs, path, value);
  return diffFields(row.before, row.after, format)
    .filter((c) => !HIDDEN_PATHS.has(c.path))
    .map((c) => ({ label: auditFieldLabel(c.path), before: c.before, after: c.after }));
}

/** Cài đặt chung với người không sửa được cài đặt chung (F-AD10): không có giá trị trước/sau. */
const isOwnerOnly = (row: AuditRow, viewer: AdminUser) =>
  row.entityType === 'site_settings' && !can(viewer, 'update', 'site_settings');

function toRowView(row: AuditRow, viewer: AdminUser, refs: AuditRefs): HistoryRowView {
  const ownerOnly = isOwnerOnly(row, viewer);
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
    changes: ownerOnly ? [] : changesOf(row, refs),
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
 * Trang N của một khung: N × 30 dòng mới nhất khớp bộ lọc (cũ hơn mốc `before` nếu có), nhóm theo ngày
 * giờ Việt Nam. Đọc thêm một dòng để biết dòng đầu tiên của lần "Xem thêm" kế tiếp; ở trang trần thì
 * không đọc thêm: còn dòng thì "Xem các thay đổi cũ hơn" mở khung mới từ dòng cuối đã hiện (keyset theo
 * occurred_at rồi id, đúng thứ tự sắp xếp), nên mọi dòng đều tới được mà mỗi request đọc có giới hạn.
 * `actor_email` chỉ lọc khi khớp (không phân biệt hoa thường) một người trong nhật ký. Tên các mục được
 * tham chiếu (Reader, công cụ, file…) đọc thêm một batch.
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
  const before = query.before ? historyCursorParam(query.before.occurredAt, query.before.id) : null;

  const pageSize = query.page * LIMITS.historyPage;
  const canMore = query.page < LIMITS.historyMaxPages;
  const result = await listAuditLog(db, {
    ...(filters.entityType ? { entityType: filters.entityType } : {}),
    ...(filters.actorEmail ? { actorEmail: filters.actorEmail } : {}),
    ...(filters.action ? { action: filters.action } : {}),
    ...(query.before ? { before: query.before } : {}),
    page: 1,
    pageSize: canMore ? pageSize + 1 : pageSize,
  });
  const rows = result.items.slice(0, pageSize);
  const next = canMore ? result.items[pageSize] : undefined;
  const last = rows.at(-1);
  const refs = await resolveAuditRefs(
    db,
    rows.filter((row) => !isOwnerOnly(row, viewer)),
  );

  const days: HistoryPageView['days'] = [];
  for (const row of rows) {
    const key = vnDateDisplay(new Date(row.occurredAt));
    let day = days.at(-1);
    if (day?.key !== key) {
      day = { key, label: dayLabel(key, now), items: [] };
      days.push(day);
    }
    day.items.push(toRowView(row, viewer, refs));
  }

  return {
    filters,
    actors: actorRows.map((a) => ({ email: a.email, label: a.displayName ?? a.email })),
    hasAny: actorRows.length > 0,
    total: result.total,
    shown: rows.length,
    days,
    moreHref: next
      ? adminHistoryHref(filters, { before, page: query.page + 1, anchorId: next.id })
      : null,
    olderHref:
      !canMore && last && rows.length < result.total
        ? adminHistoryHref(filters, { before: historyCursorParam(last.occurredAt, last.id) })
        : null,
    window: query.before
      ? {
          since: vnDateTimeDisplay(new Date(query.before.occurredAt)),
          newestHref: adminHistoryHref(filters),
        }
      : null,
  };
}
