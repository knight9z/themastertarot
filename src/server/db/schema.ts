// Schema D1 theo database-design.md mục 2–7. Đây là nguồn gốc của migration:
// sửa ở đây rồi chạy `npm run db:generate` để sinh migration mới, không sửa migration đã áp dụng.
// Tên ràng buộc CHECK theo dạng `<bảng>_<cột>_<quy tắc>`, trừ các tên tài liệu đã đặt
// (`readers_active_complete`, `packages_turnaround`, `packages_active_complete`, `media_kind_type`).
import { desc, sql, type SQL } from 'drizzle-orm';
import {
  check,
  customType,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';
import {
  ADMIN_ROLES,
  AUDIT_ACTIONS,
  ENTITY_TYPES,
  GUIDE_METHODS,
  MEDIA_CONTENT_TYPES,
  MEDIA_KINDS,
  PACKAGE_METHODS,
  SITE_CONTENT_KEYS,
  TOOL_TYPES,
  type Deliverable,
} from '../../shared/enums';
import type { LocList, LocText } from '../../shared/localized';

// --- Ràng buộc dùng lại (mục 2.1, 2.2) ---

// `loc_text`, `loc_list` so sánh `json_type(...)` bằng `IS` thay cho `=` của mục 2.1: thiếu khoá
// `vi` thì `json_type` trả NULL, `NULL = 'text'` là NULL và SQLite coi CHECK có giá trị NULL là đạt.

/** `loc_text(c)`: JSON có khoá `vi` là chuỗi khác rỗng sau khi bỏ khoảng trắng. */
const locText = (c: AnySQLiteColumn): SQL =>
  sql`json_valid(${c}) AND json_type(${c}, '$.vi') IS 'text' AND length(trim(json_extract(${c}, '$.vi'))) > 0`;

/** `loc_list(c)`: JSON có khoá `vi` là mảng. */
const locList = (c: AnySQLiteColumn): SQL =>
  sql`json_valid(${c}) AND json_type(${c}, '$.vi') IS 'array'`;

/** Cột cho phép NULL: `c IS NULL OR <điều kiện>`. */
const nullOr = (c: AnySQLiteColumn, condition: SQL): SQL => sql`${c} IS NULL OR (${condition})`;

const slug = (c: AnySQLiteColumn): SQL =>
  sql`length(${c}) BETWEEN 2 AND 64 AND ${c} NOT GLOB '*[^a-z0-9-]*'`;

const bool = (c: AnySQLiteColumn): SQL => sql`${c} IN (0, 1)`;

/** `c IN ('a', 'b')` dựng từ hằng số trong enums.ts (giá trị cố định, không phải dữ liệu người dùng). */
const oneOf = (c: AnySQLiteColumn, values: readonly string[]): SQL =>
  sql`${c} IN (${sql.raw(values.map((v) => `'${v}'`).join(', '))})`;

const AUDIO_CONTENT_TYPES = MEDIA_CONTENT_TYPES.filter((type) => type.startsWith('audio/'));

const https = (c: AnySQLiteColumn): SQL => sql`${c} LIKE 'https://_%'`;
const email = (c: AnySQLiteColumn): SQL => sql`${c} LIKE '%_@_%'`;
const nameLength = (c: AnySQLiteColumn): SQL => sql`length(trim(${c})) BETWEEN 1 AND 80`;

// --- Cột dùng lại ---

/** Thời gian ISO 8601 UTC có mili giây, vd. `2026-11-30T08:15:00.000Z` (mục 2). */
const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;
const createdAt = () => text('created_at').notNull().default(now);
const updatedAt = () => text('updated_at').notNull().default(now);
const sortOrder = () => integer('sort_order').notNull().default(0);
const isActive = (defaultValue: boolean) =>
  integer('is_active', { mode: 'boolean' }).notNull().default(defaultValue);
const locTextCol = (name: string) => text(name, { mode: 'json' }).$type<LocText>();
const locListCol = (name: string) => text(name, { mode: 'json' }).$type<LocList>();

/** TEXT so sánh không phân biệt hoa thường (email). */
const textNoCase = customType<{ data: string }>({ dataType: () => 'text COLLATE NOCASE' });

// --- Bảng (mục 5) ---

export const lineages = sqliteTable(
  'lineages',
  {
    id: text('id').primaryKey(),
    name: locTextCol('name').notNull(),
    figure: locTextCol('figure').notNull(),
    sortOrder: sortOrder(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('lineages_id_slug', slug(t.id)),
    check('lineages_name_loc', locText(t.name)),
    check('lineages_figure_loc', locText(t.figure)),
  ],
);

export const media = sqliteTable(
  'media',
  {
    id: text('id').primaryKey(),
    r2Key: text('r2_key').notNull().unique(),
    kind: text('kind', { enum: MEDIA_KINDS }).notNull(),
    contentType: text('content_type', { enum: MEDIA_CONTENT_TYPES }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    width: integer('width'),
    height: integer('height'),
    originalFilename: text('original_filename'),
    uploadedBy: text('uploaded_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    check('media_kind', oneOf(t.kind, MEDIA_KINDS)),
    check('media_content_type', oneOf(t.contentType, MEDIA_CONTENT_TYPES)),
    check('media_size_bytes_positive', sql`${t.sizeBytes} > 0`),
    check('media_width_positive', sql`${t.width} IS NULL OR ${t.width} > 0`),
    check('media_height_positive', sql`${t.height} IS NULL OR ${t.height} > 0`),
    check(
      'media_original_filename_length',
      sql`${t.originalFilename} IS NULL OR length(${t.originalFilename}) <= 255`,
    ),
    // Danh sách audio lấy từ MEDIA_CONTENT_TYPES; ảnh theo tiền tố (media_content_type đã giới hạn).
    check(
      'media_kind_type',
      sql`(${t.kind} = 'image' AND ${t.contentType} LIKE 'image/%') OR (${t.kind} = 'audio' AND ${oneOf(t.contentType, AUDIO_CONTENT_TYPES)})`,
    ),
    index('idx_media_kind_created').on(t.kind, desc(t.createdAt)),
  ],
);

export const tools = sqliteTable(
  'tools',
  {
    id: text('id').primaryKey(),
    name: locTextCol('name').notNull(),
    type: text('type', { enum: TOOL_TYPES }).notNull(),
    sortOrder: sortOrder(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('tools_id_slug', slug(t.id)),
    check('tools_name_loc', locText(t.name)),
    check('tools_type', oneOf(t.type, TOOL_TYPES)),
  ],
);

export const toolPhotos = sqliteTable(
  'tool_photos',
  {
    toolId: text('tool_id')
      .notNull()
      .references(() => tools.id, { onDelete: 'cascade' }),
    mediaId: text('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'restrict' }),
    sortOrder: sortOrder(),
  },
  (t) => [primaryKey({ columns: [t.toolId, t.mediaId] })],
);

export const readers = sqliteTable(
  'readers',
  {
    id: text('id').primaryKey(),
    displayName: text('display_name').notNull(),
    lineageId: text('lineage_id')
      .notNull()
      .references(() => lineages.id, { onDelete: 'restrict' }),
    shortBio: locTextCol('short_bio'),
    fullBio: locTextCol('full_bio'),
    specialties: locListCol('specialties'),
    suitedAudience: locListCol('suited_audience'),
    thumbnailId: text('thumbnail_id').references(() => media.id, { onDelete: 'restrict' }),
    introAudioId: text('intro_audio_id').references(() => media.id, { onDelete: 'restrict' }),
    connectionAudioId: text('connection_audio_id').references(() => media.id, {
      onDelete: 'restrict',
    }),
    isActive: isActive(false),
    sortOrder: sortOrder(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('readers_id_slug', slug(t.id)),
    check('readers_display_name_length', nameLength(t.displayName)),
    check('readers_short_bio_loc', nullOr(t.shortBio, locText(t.shortBio))),
    check('readers_full_bio_loc', nullOr(t.fullBio, locText(t.fullBio))),
    check('readers_specialties_loc', nullOr(t.specialties, locList(t.specialties))),
    check('readers_suited_audience_loc', nullOr(t.suitedAudience, locList(t.suitedAudience))),
    check('readers_is_active_bool', bool(t.isActive)),
    check(
      'readers_active_complete',
      sql`${t.isActive} = 0 OR (${t.shortBio} IS NOT NULL AND ${t.fullBio} IS NOT NULL AND ${t.specialties} IS NOT NULL AND ${t.thumbnailId} IS NOT NULL AND ${t.introAudioId} IS NOT NULL)`,
    ),
    index('idx_readers_lineage').on(t.lineageId),
    index('idx_readers_active_order')
      .on(t.sortOrder)
      .where(sql`${t.isActive} = 1`),
  ],
);

export const readerTools = sqliteTable(
  'reader_tools',
  {
    readerId: text('reader_id')
      .notNull()
      .references(() => readers.id, { onDelete: 'cascade' }),
    toolId: text('tool_id')
      .notNull()
      .references(() => tools.id, { onDelete: 'restrict' }),
    sortOrder: sortOrder(),
  },
  (t) => [
    primaryKey({ columns: [t.readerId, t.toolId] }),
    index('idx_reader_tools_tool').on(t.toolId),
  ],
);

export const readerDeckPhotos = sqliteTable(
  'reader_deck_photos',
  {
    readerId: text('reader_id')
      .notNull()
      .references(() => readers.id, { onDelete: 'cascade' }),
    mediaId: text('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'restrict' }),
    sortOrder: sortOrder(),
  },
  (t) => [primaryKey({ columns: [t.readerId, t.mediaId] })],
);

export const categories = sqliteTable(
  'categories',
  {
    id: text('id').primaryKey(),
    name: locTextCol('name').notNull(),
    sortOrder: sortOrder(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check('categories_id_slug', slug(t.id)), check('categories_name_loc', locText(t.name))],
);

export const packages = sqliteTable(
  'packages',
  {
    id: text('id').primaryKey(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    name: locTextCol('name').notNull(),
    summary: locTextCol('summary'),
    description: locTextCol('description'),
    method: text('method', { enum: PACKAGE_METHODS }).notNull(),
    priceVnd: integer('price_vnd'),
    maxQuestions: integer('max_questions'),
    deliverables: text('deliverables', { mode: 'json' })
      .$type<Deliverable[]>()
      .notNull()
      .default(sql`'[]'`),
    turnaroundDaysMin: integer('turnaround_days_min').notNull().default(3),
    turnaroundDaysMax: integer('turnaround_days_max').notNull().default(5),
    followUpScope: locTextCol('follow_up_scope'),
    isActive: isActive(false),
    sortOrder: sortOrder(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('packages_id_slug', slug(t.id)),
    check('packages_name_loc', locText(t.name)),
    check('packages_summary_loc', nullOr(t.summary, locText(t.summary))),
    check('packages_description_loc', nullOr(t.description, locText(t.description))),
    check('packages_method', oneOf(t.method, PACKAGE_METHODS)),
    check('packages_price_vnd_positive', sql`${t.priceVnd} IS NULL OR ${t.priceVnd} > 0`),
    check(
      'packages_max_questions_positive',
      sql`${t.maxQuestions} IS NULL OR ${t.maxQuestions} > 0`,
    ),
    check(
      'packages_deliverables_array',
      sql`json_valid(${t.deliverables}) AND json_type(${t.deliverables}) = 'array'`,
    ),
    check('packages_follow_up_scope_loc', nullOr(t.followUpScope, locText(t.followUpScope))),
    check('packages_is_active_bool', bool(t.isActive)),
    check(
      'packages_turnaround',
      sql`${t.turnaroundDaysMin} >= 1 AND ${t.turnaroundDaysMin} <= ${t.turnaroundDaysMax}`,
    ),
    check(
      'packages_active_complete',
      sql`${t.isActive} = 0 OR (${t.summary} IS NOT NULL AND ${t.description} IS NOT NULL AND json_array_length(${t.deliverables}) >= 1)`,
    ),
    index('idx_packages_category_order')
      .on(t.categoryId, t.sortOrder)
      .where(sql`${t.isActive} = 1`),
  ],
);

export const offerings = sqliteTable(
  'offerings',
  {
    readerId: text('reader_id')
      .notNull()
      .references(() => readers.id, { onDelete: 'cascade' }),
    packageId: text('package_id')
      .notNull()
      .references(() => packages.id, { onDelete: 'cascade' }),
    isActive: isActive(true),
  },
  (t) => [
    primaryKey({ columns: [t.readerId, t.packageId] }),
    check('offerings_is_active_bool', bool(t.isActive)),
    index('idx_offerings_package').on(t.packageId),
  ],
);

export const topics = sqliteTable(
  'topics',
  {
    id: text('id').primaryKey(),
    name: locTextCol('name').notNull(),
    sortOrder: sortOrder(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check('topics_id_slug', slug(t.id)), check('topics_name_loc', locText(t.name))],
);

export const drawGuides = sqliteTable(
  'draw_guides',
  {
    method: text('method', { enum: GUIDE_METHODS }).primaryKey(),
    title: locTextCol('title').notNull(),
    author: text('author'),
    optionReaderDraws: locTextCol('option_reader_draws'),
    optionSelfDraw: locTextCol('option_self_draw'),
    body: locTextCol('body'),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('draw_guides_method', oneOf(t.method, GUIDE_METHODS)),
    check('draw_guides_title_loc', locText(t.title)),
    check(
      'draw_guides_option_reader_draws_loc',
      nullOr(t.optionReaderDraws, locText(t.optionReaderDraws)),
    ),
    check('draw_guides_option_self_draw_loc', nullOr(t.optionSelfDraw, locText(t.optionSelfDraw))),
    check('draw_guides_body_loc', nullOr(t.body, locText(t.body))),
  ],
);

export const drawGuideInfographics = sqliteTable(
  'draw_guide_infographics',
  {
    method: text('method', { enum: GUIDE_METHODS })
      .notNull()
      .references(() => drawGuides.method, { onDelete: 'cascade' }),
    mediaId: text('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'restrict' }),
    sortOrder: sortOrder(),
  },
  (t) => [primaryKey({ columns: [t.method, t.mediaId] })],
);

export const blessings = sqliteTable(
  'blessings',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    text: locTextCol('text').notNull(),
    isActive: isActive(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('blessings_text_loc', locText(t.text)),
    check('blessings_is_active_bool', bool(t.isActive)),
    index('idx_blessings_active')
      .on(t.id)
      .where(sql`${t.isActive} = 1`),
  ],
);

export const siteContent = sqliteTable(
  'site_content',
  {
    key: text('key', { enum: SITE_CONTENT_KEYS }).primaryKey(),
    value: locTextCol('value'),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('site_content_key', oneOf(t.key, SITE_CONTENT_KEYS)),
    check('site_content_value_loc', nullOr(t.value, locText(t.value))),
  ],
);

export const siteSettings = sqliteTable(
  'site_settings',
  {
    id: integer('id').primaryKey().default(1),
    bookingFormUrl: text('booking_form_url').notNull(),
    fanpageUrl: text('fanpage_url'),
    messengerUrl: text('messenger_url'),
    contactEmail: text('contact_email'),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('site_settings_singleton', sql`${t.id} = 1`),
    check('site_settings_booking_form_url_https', https(t.bookingFormUrl)),
    check('site_settings_fanpage_url_https', nullOr(t.fanpageUrl, https(t.fanpageUrl))),
    check('site_settings_messenger_url_https', nullOr(t.messengerUrl, https(t.messengerUrl))),
    check('site_settings_contact_email_format', nullOr(t.contactEmail, email(t.contactEmail))),
  ],
);

export const adminUsers = sqliteTable(
  'admin_users',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    email: textNoCase('email').notNull().unique(),
    displayName: text('display_name').notNull(),
    role: text('role', { enum: ADMIN_ROLES }).notNull(),
    readerId: text('reader_id').references(() => readers.id, { onDelete: 'set null' }),
    isActive: isActive(true),
    createdAt: createdAt(),
  },
  (t) => [
    check('admin_users_email_format', email(t.email)),
    check('admin_users_display_name_length', nameLength(t.displayName)),
    check('admin_users_role', oneOf(t.role, ADMIN_ROLES)),
    check('admin_users_is_active_bool', bool(t.isActive)),
    uniqueIndex('uq_admin_users_reader')
      .on(t.readerId)
      .where(sql`${t.readerId} IS NOT NULL`),
  ],
);

export const auditLog = sqliteTable(
  'audit_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    occurredAt: text('occurred_at').notNull().default(now),
    actorEmail: text('actor_email').notNull(),
    action: text('action', { enum: AUDIT_ACTIONS }).notNull(),
    entityType: text('entity_type', { enum: ENTITY_TYPES }).notNull(),
    entityId: text('entity_id').notNull(),
    beforeJson: text('before_json'),
    afterJson: text('after_json'),
  },
  (t) => [
    check('audit_log_action', oneOf(t.action, AUDIT_ACTIONS)),
    check('audit_log_entity_type', oneOf(t.entityType, ENTITY_TYPES)),
    check('audit_log_before_json_valid', nullOr(t.beforeJson, sql`json_valid(${t.beforeJson})`)),
    check('audit_log_after_json_valid', nullOr(t.afterJson, sql`json_valid(${t.afterJson})`)),
    index('idx_audit_entity').on(t.entityType, t.entityId, desc(t.occurredAt)),
    index('idx_audit_time').on(desc(t.occurredAt)),
  ],
);
