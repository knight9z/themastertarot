import type { ZodError } from 'zod';
import { te, type ErrorKey } from '../../i18n/t';
import {
  FIELD_ERROR_CODES,
  type ApiErrorBody,
  type ErrorCode,
  type FieldError,
  type FieldErrorCode,
  type Usage,
} from '../../shared/api-types';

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

function isFieldErrorCode(value: string): value is FieldErrorCode {
  return (FIELD_ERROR_CODES as readonly string[]).includes(value);
}

type Mapped = { code: FieldErrorCode; key?: ErrorKey; params?: Record<string, number> };

// Thông báo cho out_of_range chỉ nêu những cận đã biết, không bao giờ in cận thiếu.
function outOfRange(min?: number, max?: number): Mapped {
  const code = 'out_of_range';
  if (min !== undefined && max !== undefined) return { code, params: { min, max } };
  if (min !== undefined) return { code, key: 'out_of_range_min', params: { min } };
  if (max !== undefined) return { code, key: 'out_of_range_max', params: { max } };
  return { code, key: 'out_of_range_any' };
}

function numberParam(params: unknown, name: string): number | undefined {
  const value = (params as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'number' ? value : undefined;
}

function mapIssue(issue: ZodError['issues'][number]): Mapped {
  switch (issue.code) {
    case 'invalid_type':
      return { code: issue.input === undefined ? 'required' : 'invalid_format' };
    case 'too_big':
      // Cùng mã `too_long`; thông báo đếm ký tự với chuỗi, đếm mục với danh sách.
      if (issue.origin === 'string') {
        return { code: 'too_long', params: { max: Number(issue.maximum) } };
      }
      if (issue.origin === 'array') {
        return { code: 'too_long', key: 'too_long_items', params: { max: Number(issue.maximum) } };
      }
      return outOfRange(undefined, Number(issue.maximum));
    case 'too_small':
      if (issue.origin === 'string' && Number(issue.minimum) <= 1) return { code: 'required' };
      if (issue.origin === 'string' || issue.origin === 'array') {
        return { code: 'min_items', params: { min: Number(issue.minimum) } };
      }
      return outOfRange(Number(issue.minimum), undefined);
    case 'custom': {
      // Schema chủ động đặt `message` là một mã trường (vd. 'romance_topic', 'duplicate').
      if (!isFieldErrorCode(issue.message)) return { code: 'invalid_format' };
      if (issue.message === 'out_of_range') {
        // Refine có thể đưa cận qua `params: { min, max }`.
        return outOfRange(numberParam(issue.params, 'min'), numberParam(issue.params, 'max'));
      }
      return { code: issue.message };
    }
    default:
      return { code: 'invalid_format' };
  }
}

export function fromZodError(error: ZodError): ApiError {
  const fields: FieldError[] = error.issues.map((issue) => {
    const { code, key, params } = mapIssue(issue);
    return {
      path: issue.path.map(String).join('.'),
      code,
      message: te(key ?? code, params),
    };
  });
  return new ApiError(400, 'VALIDATION_FAILED', fields);
}
