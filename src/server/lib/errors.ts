import type { ZodError } from 'zod';
import { te } from '../../i18n/t';
import type {
  ApiErrorBody,
  ErrorCode,
  FieldError,
  FieldErrorCode,
  Usage,
} from '../../shared/api-types';
import { fieldErrorsFromZod } from '../../shared/field-errors';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode,
    public fields?: FieldError[],
    // Chỉ dùng cho 409 IN_USE (D-17).
    public usages?: Usage[],
    // Chi tiết cho log, không bao giờ gửi cho client.
    public detail?: string,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

/**
 * Lỗi xác thực quản trị (api-specification.md mục 2.1). 403 mang email đăng nhập (JWT hoặc
 * DEV_ADMIN_EMAIL) để trang chặn hiện cho người dùng; `errorResponse` không đưa email vào JSON.
 * Chỉ tạo qua `unauthenticated()` / `forbidden()`, nên mã và status luôn đi đúng cặp.
 */
export class AuthError extends ApiError {
  private constructor(
    status: 401 | 403,
    code: Extract<ErrorCode, 'UNAUTHENTICATED' | 'FORBIDDEN'>,
    public email?: string,
    detail?: string,
  ) {
    super(status, code, undefined, undefined, detail);
    this.name = 'AuthError';
  }

  /** 401 UNAUTHENTICATED: thiếu hoặc sai JWT, thiếu cấu hình Access. `detail` chỉ để log. */
  static unauthenticated(detail?: string): AuthError {
    return new AuthError(401, 'UNAUTHENTICATED', undefined, detail);
  }

  /** 403 FORBIDDEN: email không có trong admin_users hoặc đã tắt. */
  static forbidden(email: string): AuthError {
    return new AuthError(403, 'FORBIDDEN', email);
  }
}

export function errorResponse(err: unknown, requestId: string): Response {
  const apiError = err instanceof ApiError ? err : new ApiError(500, 'INTERNAL_ERROR');
  const body: ApiErrorBody = {
    error: { code: apiError.code, message: te(apiError.code) },
  };
  if (apiError.fields) body.error.fields = apiError.fields;
  if (apiError.usages) body.error.usages = apiError.usages;
  return new Response(JSON.stringify(body), {
    status: apiError.status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Request-Id': requestId,
    },
  });
}

export function fromZodError(error: ZodError): ApiError {
  return new ApiError(400, 'VALIDATION_FAILED', fieldErrorsFromZod(error));
}

/** Lỗi của một trường, câu thông báo lấy theo mã (errors.vi.json). */
export function fieldError(path: string, code: FieldErrorCode): FieldError {
  return { path, code, message: te(code) };
}

/** 400 VALIDATION_FAILED gom các lỗi trường. */
export function validationFailed(fields: FieldError[]): ApiError {
  return new ApiError(400, 'VALIDATION_FAILED', fields);
}

/**
 * Lý do lệnh xoá có guard (đang tắt, `updated_at` như lúc đọc) đổi 0 dòng, theo bản đọc lại: mất →
 * 404; đang bật → `activeError`; còn lại là đã bị sửa giữa chừng → 409 STALE_WRITE.
 */
export function zeroDeleteError(
  current: { isActive: boolean } | undefined,
  activeError: ApiError,
): ApiError {
  if (!current) return new ApiError(404, 'NOT_FOUND');
  if (current.isActive) return activeError;
  return new ApiError(409, 'STALE_WRITE');
}
