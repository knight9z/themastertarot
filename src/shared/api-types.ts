import type { AdminRole } from './enums';

// Mã lỗi API (api-specification.md mục 7). Dùng chung cho server và trình duyệt.
export const ERROR_CODES = [
  'INVALID_JSON',
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'ORIGIN_MISMATCH',
  'NOT_FOUND',
  'ID_TAKEN',
  'STALE_WRITE',
  'IN_USE',
  'ACTIVE_CANNOT_DELETE',
  'LAST_ACTIVE_BLESSING',
  'PAYLOAD_TOO_LARGE',
  'FILE_TOO_LARGE',
  'UNSUPPORTED_MEDIA_TYPE',
  'UNSUPPORTED_FILE_TYPE',
  'INTERNAL_ERROR',
] as const;

export const FIELD_ERROR_CODES = [
  'required',
  'too_long',
  'invalid_format',
  'not_found',
  'wrong_media_kind',
  'duplicate',
  'min_items',
  'out_of_range',
  'romance_topic',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];
export type FieldErrorCode = (typeof FIELD_ERROR_CODES)[number];

export type FieldError = { path: string; code: FieldErrorCode; message: string };

// Nơi còn dùng một mục khi xoá bị chặn (409 IN_USE, D-17).
export type Usage = {
  entity_type: 'reader' | 'package' | 'tool' | 'draw_guide';
  entity_id: string;
  label: string;
};

// Dạng lỗi chung của mọi endpoint (api-specification.md mục 3.4).
export type ApiErrorBody = {
  error: { code: ErrorCode; message: string; fields?: FieldError[]; usages?: Usage[] };
};

// Lần lưu cuối của một thực thể (từ audit_log); dạng duy nhất dùng cho mọi form quản trị.
export type LastSaved = { at: string; actor_email: string; actor_display_name: string | null };

export type Paged<T> = { items: T[]; page: number; page_size: number; total: number };

export type AdminUser = {
  id: number;
  email: string;
  displayName: string;
  role: AdminRole;
  readerId: string | null;
};
