// Giá trị enum dùng chung cho schema D1 (danh sách trong CHECK), zod schema và giao diện.
// Nguồn: database-design.md mục 5, api-specification.md mục 6.9.

export const DELIVERABLES = ['audio', 'pdf', 'spread_photo', 'summary', 'meditation'] as const;
export type Deliverable = (typeof DELIVERABLES)[number];

export const PACKAGE_METHODS = ['tarot', 'astrology', 'mixed', 'other'] as const;
export type PackageMethod = (typeof PACKAGE_METHODS)[number];

export const TOOL_TYPES = ['tarot_deck', 'oracle_deck', 'i_ching', 'astrology', 'other'] as const;
export type ToolType = (typeof TOOL_TYPES)[number];

export const GUIDE_METHODS = ['tarot', 'astrology', 'i_ching'] as const;
export type GuideMethod = (typeof GUIDE_METHODS)[number];

export const SITE_CONTENT_KEYS = [
  'tagline',
  'mission',
  'philosophy',
  'reading_principles',
  'process_steps',
  'reader_choice_guidance',
  'result_delivery',
  'energy_connection',
  'payment_summary',
  'scope_disclaimer',
] as const;
export type SiteContentKey = (typeof SITE_CONTENT_KEYS)[number];

export const ENTITY_TYPES = [
  'reader',
  'package',
  'lineage',
  'tool',
  'category',
  'topic',
  'draw_guide',
  'blessing',
  'site_content',
  'site_settings',
  'media',
] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

export const AUDIT_ACTIONS = ['create', 'update', 'delete'] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/** Bộ lọc danh sách thông điệp vũ trụ quản trị (PG-20, `?filter=`). */
export const BLESSING_FILTERS = ['all', 'active', 'inactive'] as const;
export type BlessingFilter = (typeof BLESSING_FILTERS)[number];

export const ADMIN_ROLES = ['owner', 'reader'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const MEDIA_KINDS = ['image', 'audio'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

export const MEDIA_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'audio/mpeg',
  'audio/mp4',
] as const;
export type MediaContentType = (typeof MEDIA_CONTENT_TYPES)[number];
