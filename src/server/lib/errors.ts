import type { ZodError } from 'zod';
import { te } from '../../i18n/t';
import type { ApiErrorBody, ErrorCode, FieldError, Usage } from '../../shared/api-types';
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
 */
export class AuthError extends ApiError {
  constructor(
    status: 401 | 403,
    code: Extract<ErrorCode, 'UNAUTHENTICATED' | 'FORBIDDEN'>,
    public email?: string,
    detail?: string,
  ) {
    super(status, code, undefined, undefined, detail);
    this.name = 'AuthError';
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
