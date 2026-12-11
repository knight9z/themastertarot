// Gọi API quản trị từ island (T5.8). Mã HTTP và `error.code` (api-specification.md mục 3.4, 7) gom
// thành một `kind` để form và danh sách chọn đúng thông báo (CMP-84). Không ném lỗi: mất mạng cũng
// là một kết quả. Trình duyệt tự gửi `Origin` (kiểm tra ở mục 3.6); request id đọc từ `X-Request-Id`.
import { te } from '../../../i18n/t';
import type { ApiErrorBody, ErrorCode } from '../../../shared/api-types';

export type ApiMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export type ApiFailureKind =
  'validation' | 'stale' | 'conflict' | 'forbidden' | 'auth' | 'not_found' | 'network' | 'server';

export type ApiFailure = {
  ok: false;
  kind: ApiFailureKind;
  /** Body lỗi chuẩn; `null` khi mất mạng hoặc body không đúng dạng (vd. trang lỗi của proxy). */
  error: ApiErrorBody | null;
  requestId: string | null;
};

export type ApiResult<T> = { ok: true; data: T } | ApiFailure;

function isErrorBody(value: unknown): value is ApiErrorBody {
  const error = (value as { error?: { code?: unknown } } | null)?.error;
  return typeof error?.code === 'string';
}

function kindOf(status: number, code: string | undefined): ApiFailureKind {
  switch (status) {
    case 400:
    case 413:
    case 415:
      return 'validation';
    case 401:
      return 'auth';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 409:
      if (code === 'STALE_WRITE') return 'stale';
      // Slug trùng là lỗi của ô đường dẫn, không phải đụng độ.
      if (code === 'ID_TAKEN') return 'validation';
      return 'conflict';
    default:
      return 'server';
  }
}

/**
 * 400/413/415 không có body JSON (vd. nền tảng chặn body quá lớn trước khi tới Worker): suy mã từ
 * status để form báo đúng câu ("Dữ liệu gửi lên quá lớn.") thay vì "Có lỗi xảy ra".
 */
const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  400: 'VALIDATION_FAILED',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
};

function fallbackBody(status: number): ApiErrorBody | null {
  const code = CODE_BY_STATUS[status];
  return code ? { error: { code, message: te(code) } } : null;
}

/** 409 `ID_TAKEN` không có `fields`: gắn lỗi vào ô `id` để form hiện ngay dưới ô đường dẫn. */
function withIdField(body: ApiErrorBody): ApiErrorBody {
  return {
    error: {
      ...body.error,
      fields: [{ path: 'id', code: 'duplicate', message: te('ID_TAKEN') }],
    },
  };
}

export async function adminFetch<T>(
  method: ApiMethod,
  path: string,
  body?: unknown | FormData,
  deps?: { fetch: typeof fetch },
): Promise<ApiResult<T>> {
  // Gọi như hàm thường (không qua `deps.`): `window.fetch` gọi với `this` khác sẽ ném lỗi.
  const doFetch = deps?.fetch ?? fetch;
  const headers: Record<string, string> = { Accept: 'application/json' };
  // `manual`: API quản trị không bao giờ redirect. Redirect chỉ đến từ Cloudflare Access khi phiên đã
  // hết hạn (302 về trang đăng nhập của team, khác origin, không CORS); theo redirect thì fetch ném lỗi
  // và bị báo nhầm là mất mạng. Không theo thì nhận `opaqueredirect` → hết phiên.
  const init: RequestInit = { method, headers, credentials: 'same-origin', redirect: 'manual' };
  if (body instanceof FormData) {
    // Trình duyệt tự đặt `multipart/form-data` kèm boundary.
    init.body = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await doFetch(path, init);
  } catch {
    return { ok: false, kind: 'network', error: null, requestId: null };
  }
  if (res.type === 'opaqueredirect') {
    return { ok: false, kind: 'auth', error: null, requestId: null };
  }
  const requestId = res.headers.get('X-Request-Id');

  if (res.ok) {
    if (res.status === 204) return { ok: true, data: undefined as T };
    try {
      return { ok: true, data: (await res.json()) as T };
    } catch {
      return { ok: false, kind: 'server', error: null, requestId };
    }
  }

  let errorBody: unknown = null;
  try {
    errorBody = await res.json();
  } catch {
    // Body không phải JSON (vd. trang lỗi của proxy): suy theo status.
  }
  return failureFrom(res.status, errorBody, requestId);
}

/**
 * Response lỗi (status không phải 2xx) thành `ApiFailure`: một chỗ ánh xạ status và `error.code`
 * thành `kind`, dùng cho cả `adminFetch` và upload qua XHR (`lib/upload.ts`). `body` là JSON đã đọc
 * (`null` nếu không đọc được); body không đúng dạng lỗi chuẩn thì suy mã theo status.
 */
export function failureFrom(status: number, body: unknown, requestId: string | null): ApiFailure {
  const error = (isErrorBody(body) ? body : null) ?? fallbackBody(status);
  const code = error?.error.code;
  return {
    ok: false,
    kind: kindOf(status, code),
    error: error && status === 409 && code === 'ID_TAKEN' ? withIdField(error) : error,
    requestId,
  };
}
