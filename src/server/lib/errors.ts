import type { ZodError } from 'zod';
import { te } from '../../i18n/t';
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

type Mapped = { code: FieldErrorCode; params?: Record<string, number> };

function mapIssue(issue: ZodError['issues'][number]): Mapped {
  switch (issue.code) {
    case 'invalid_type':
      return { code: issue.input === undefined ? 'required' : 'invalid_format' };
    case 'too_big':
      if (issue.origin === 'string' || issue.origin === 'array') {
        return { code: 'too_long', params: { max: Number(issue.maximum) } };
      }
      // Zod chỉ báo một phía của khoảng; số trong schema của dự án là số đếm không âm.
      return { code: 'out_of_range', params: { min: 0, max: Number(issue.maximum) } };
    case 'too_small':
      if (issue.origin === 'string' && Number(issue.minimum) <= 1) return { code: 'required' };
      if (issue.origin === 'string' || issue.origin === 'array') {
        return { code: 'min_items', params: { min: Number(issue.minimum) } };
      }
      return { code: 'out_of_range', params: { min: Number(issue.minimum), max: 0 } };
    case 'custom':
      // Schema chủ động đặt `message` là một mã trường (vd. 'romance_topic', 'duplicate').
      return { code: isFieldErrorCode(issue.message) ? issue.message : 'invalid_format' };
    default:
      return { code: 'invalid_format' };
  }
}

export function fromZodError(error: ZodError): ApiError {
  const fields: FieldError[] = error.issues.map((issue) => {
    const { code, params } = mapIssue(issue);
    return {
      path: issue.path.map(String).join('.'),
      code,
      message: te(code, params),
    };
  });
  return new ApiError(400, 'VALIDATION_FAILED', fields);
}
