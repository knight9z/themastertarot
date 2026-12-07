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
