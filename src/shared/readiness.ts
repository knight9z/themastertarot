// Điều kiện để một bản ghi hiện được trên website (hàm thuần, dùng chung cho API và trang quản trị).
// Reader: VAL-13 (api-specification.md mục 6.3, database-design.md mục 5.4 và 6).
// Gói: `packages_active_complete` (api-specification.md mục 6.4, database-design.md mục 5.8; D-11).
import type { FieldErrorCode } from './api-types';

export const READER_MISSING_FIELDS = [
  'short_bio',
  'full_bio',
  'specialties',
  'thumbnail_id',
  'intro_audio_id',
  'tool_ids',
  'deck_photo_ids',
] as const;
export type ReaderMissingField = (typeof READER_MISSING_FIELDS)[number];

/** `path`/`code` của lỗi 400 cho từng mục thiếu; form quản trị gắn lỗi vào ô theo `path`. */
export const READER_MISSING_FIELD_ERRORS: Record<
  ReaderMissingField,
  { path: string; code: Extract<FieldErrorCode, 'required' | 'min_items'> }
> = {
  short_bio: { path: 'short_bio.vi', code: 'required' },
  full_bio: { path: 'full_bio.vi', code: 'required' },
  specialties: { path: 'specialties.vi', code: 'min_items' },
  thumbnail_id: { path: 'thumbnail_id', code: 'required' },
  intro_audio_id: { path: 'intro_audio_id', code: 'required' },
  tool_ids: { path: 'tool_ids', code: 'min_items' },
  deck_photo_ids: { path: 'deck_photo_ids', code: 'min_items' },
};

function viOf(value: unknown): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>).vi
    : undefined;
}

const isFilled = (text: unknown) => typeof text === 'string' && text.trim() !== '';

/** `LocText` có bản `vi` khác rỗng. */
const hasText = (value: unknown) => isFilled(viOf(value));

/** `LocList` có ít nhất một dòng `vi` khác rỗng. */
function hasItems(value: unknown): boolean {
  const items = viOf(value);
  return Array.isArray(items) && items.some(isFilled);
}

/**
 * Mục còn thiếu theo VAL-13, theo thứ tự của danh sách kiểm tra. `deckPhotoCount` là tổng ảnh bộ
 * bài: ảnh của các công cụ trong `toolIds` cộng ảnh riêng của Reader.
 */
export function readerMissingFields(r: {
  shortBio: unknown;
  fullBio: unknown;
  specialties: unknown;
  thumbnailId: string | null;
  introAudioId: string | null;
  toolIds: string[];
  deckPhotoCount: number;
}): ReaderMissingField[] {
  const filled: Record<ReaderMissingField, boolean> = {
    short_bio: hasText(r.shortBio),
    full_bio: hasText(r.fullBio),
    specialties: hasItems(r.specialties),
    thumbnail_id: r.thumbnailId !== null,
    intro_audio_id: r.introAudioId !== null,
    tool_ids: r.toolIds.length > 0,
    deck_photo_ids: r.deckPhotoCount > 0,
  };
  return READER_MISSING_FIELDS.filter((field) => !filled[field]);
}

export const PACKAGE_MISSING_FIELDS = ['summary', 'description', 'deliverables'] as const;
export type PackageMissingField = (typeof PACKAGE_MISSING_FIELDS)[number];

/** `path`/`code` của lỗi 400 cho từng mục thiếu khi bật hiện gói. */
export const PACKAGE_MISSING_FIELD_ERRORS: Record<
  PackageMissingField,
  { path: string; code: Extract<FieldErrorCode, 'required' | 'min_items'> }
> = {
  summary: { path: 'summary.vi', code: 'required' },
  description: { path: 'description.vi', code: 'required' },
  deliverables: { path: 'deliverables', code: 'min_items' },
};

/** Mục còn thiếu để bật hiện gói (mô tả ngắn, giới thiệu chi tiết, ≥ 1 kết quả nhận được). */
export function packageMissingFields(p: {
  summary: unknown;
  description: unknown;
  deliverables: readonly unknown[];
}): PackageMissingField[] {
  const filled: Record<PackageMissingField, boolean> = {
    summary: hasText(p.summary),
    description: hasText(p.description),
    deliverables: p.deliverables.length > 0,
  };
  return PACKAGE_MISSING_FIELDS.filter((field) => !filled[field]);
}
