// Middleware chung: request id, xác thực quản trị, header bảo mật, header cache, một dòng log
// mỗi request (system-architecture.md mục 9.1, 9.4; api-specification.md mục 2.1, 3.7).
import type { APIContext, MiddlewareNext } from 'astro';
import { defineMiddleware } from 'astro:middleware';
import { getConfig } from './config/env';
import { getDb } from './server/db/client';
import { adminErrorBoundary } from './server/lib/admin-boundary';
import { ApiError, errorResponse } from './server/lib/errors';
import { adminGate } from './server/modules/auth/authenticate';
import { accessJwks } from './server/modules/auth/jwt';
import {
  applyAstroScriptSrc,
  cachePolicy,
  DEV_SCRIPT_SRC,
  isAdminApiPath,
  isAdminPath,
  isApiPath,
  requestIdFrom,
  securityHeaders,
} from './server/lib/http-headers';
import { log } from './server/lib/logger';
import { ADMIN_GATE_PATH } from './shared/routes';

function applyHeaders(
  headers: Headers,
  args: { pathname: string; status: number; requestId: string; mediaOrigin: string },
): void {
  const security = securityHeaders({
    mediaOrigin: args.mediaOrigin,
    isAdmin: isAdminPath(args.pathname),
  });
  // Trang do Astro render đã có header CSP của `security.csp` (chỉ script-src, style-src):
  // ghép thành một chính sách duy nhất, script-src mang hash của Astro. `astro dev` không sinh
  // hash nên dev nới script-src (DEV_SCRIPT_SRC); bản build luôn đi nhánh đầu.
  const csp = security['Content-Security-Policy'];
  if (csp) {
    const astroCsp =
      headers.get('Content-Security-Policy') ?? (import.meta.env.DEV ? DEV_SCRIPT_SRC : null);
    security['Content-Security-Policy'] = applyAstroScriptSrc(csp, astroCsp);
  }
  for (const [name, value] of Object.entries(security)) headers.set(name, value);

  const cache = cachePolicy(args.pathname, args.status);
  if (cache) {
    headers.set('Cache-Control', cache.cacheControl);
    if (cache.cacheTag) headers.set('Cache-Tag', cache.cacheTag);
    else headers.delete('Cache-Tag');
  }
  headers.set('X-Request-Id', args.requestId);
}

/** Route của trang 404 khi Astro render lại vì không có route khớp. */
const NOT_FOUND_ROUTE = '/404';

// Request mở chính trang chặn: route đã khớp và đường dẫn gốc đều là /admin/gate.
function isGateRequest(context: APIContext): boolean {
  return (
    context.routePattern === ADMIN_GATE_PATH &&
    new URL(context.request.url).pathname === ADMIN_GATE_PATH
  );
}

// Cổng xác thực quản trị (api-specification.md mục 2.1): `/admin*` và `/api/admin/*`.
// Trang bị chặn: đặt `locals.gate` rồi render /admin/gate (PG-24, F32).
async function guardAdmin(
  context: APIContext,
  next: MiddlewareNext,
  pathname: string,
  requestId: string,
): Promise<Response | null> {
  // Đường dẫn công khai không dựng db/jwks (ngân sách CPU, AR-02).
  if (!isAdminPath(pathname)) return null;
  // Đã chặn (rewrite tới trang chặn) thì không xác thực lại. Mở /admin/gate trực tiếp không cần
  // xác thực: trang trả 404 khi không có `locals.gate`, không lộ gì. Không so bằng `pathname`:
  // Astro chuẩn hoá context.url (gộp mọi `//`, đổi `\` thành `/`) khác với lúc so route, nên
  // `/admin//gate` có pathname `/admin/gate` mà có thể khớp route khác. Từ Astro 7 (astro#17111,
  // D-21) router so route trên đường dẫn đã giải mã hết, nên `/admin/%2567ate` khớp chính route
  // trang chặn: chỉ phép so đường dẫn gốc dưới đây giữ nó đi qua xác thực, không được bỏ.
  // Chỉ bỏ qua khi cả route đã khớp lẫn đường dẫn gốc (chưa chuẩn hoá) đúng là /admin/gate.
  if (context.locals.gate || isGateRequest(context)) return null;
  const cfg = getConfig();
  const gate = await adminGate(context.request, pathname, {
    db: getDb(),
    cfg,
    jwks: cfg.accessTeamDomain ? accessJwks(cfg.accessTeamDomain) : null,
    requestId,
  });
  if (!gate) return null;
  if ('user' in gate) {
    context.locals.user = gate.user;
    return null;
  }
  if ('response' in gate) return gate.response;
  context.locals.gate = { ...gate.gate, requestId };
  return next(ADMIN_GATE_PATH);
}

export const onRequest = defineMiddleware(async (context, next) => {
  const started = context.locals.requestStartedAt ?? Date.now();
  context.locals.requestStartedAt = started;
  // Trang lỗi (404, 500) render lại qua middleware với cùng `locals`: giữ request id đã có để
  // mã sự cố trên trang 500 và header `X-Request-Id` trùng với dòng log `error` của lần đầu.
  const requestId = context.locals.requestId || requestIdFrom(context.request.headers);
  context.locals.requestId = requestId;
  const { pathname } = context.url;
  const fields = { request_id: requestId, method: context.request.method, path: pathname };

  const logError = (err: unknown) =>
    log('error', 'unhandled_error', {
      ...fields,
      status: 500,
      duration_ms: Date.now() - started,
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });

  const run = async (): Promise<Response> => {
    const blocked = await guardAdmin(context, next, pathname, requestId);
    if (blocked) return blocked;
    // Đường dẫn /api không có route (hoặc route không có phương thức này): Astro render lại trang
    // /404 qua middleware. API trả JSON NOT_FOUND (api-specification.md mục 3.4, 7), không render
    // trang 404 công khai (trang đó đọc D1). /api/admin/* đã qua cổng xác thực ở trên: chưa đăng nhập
    // nhận 401 trước, không lộ đường dẫn nào có thật.
    if (isApiPath(pathname) && context.routePattern === NOT_FOUND_ROUTE) {
      return errorResponse(new ApiError(404, 'NOT_FOUND'), requestId);
    }
    return next();
  };

  // Đọc cấu hình trong try: lỗi cấu hình cũng có dòng log `unhandled_error` và response vẫn đủ
  // header bảo mật (CSP khi đó không cho origin media nào, chặt hơn chứ không lỏng hơn).
  let mediaOrigin = '';
  let response: Response;
  try {
    mediaOrigin = new URL(getConfig().mediaBaseUrl).origin;
    if (isAdminPath(pathname) && !isAdminApiPath(pathname)) {
      // Trang quản trị: lỗi xác thực (D1 lỗi) hay lỗi render → trang chặn 500 có mã request, không
      // đọc D1 (PG-24). `next(ADMIN_GATE_PATH)` không chạy lại middleware nên không xác thực lại.
      response = await adminErrorBoundary(run, {
        requestId,
        log: (level, msg, extra) =>
          log(level, msg, { ...fields, status: 500, duration_ms: Date.now() - started, ...extra }),
        toGate: (gate) => {
          context.locals.gate = gate;
          return next(ADMIN_GATE_PATH);
        },
      });
    } else {
      response = await run();
    }
  } catch (err) {
    logError(err);
    // Trang công khai: ném tiếp, Astro render /500 qua middleware (cùng `locals`, cùng request id).
    // API: JSON 500 INTERNAL_ERROR ngay tại đây. Ném tiếp thì Astro render trang 500 HTML và chạy lại
    // middleware; với /api/admin/* lần đó xác thực lại, D1 lỗi thì response mất mọi header.
    if (!isApiPath(pathname)) throw err;
    response = errorResponse(err, requestId);
  }

  const args = { pathname, status: response.status, requestId, mediaOrigin };
  try {
    applyHeaders(response.headers, args);
  } catch (err) {
    // Header bất biến (vd. Response.redirect): chép sang response mới rồi đặt lại.
    if (!(err instanceof TypeError)) throw err;
    response = new Response(response.body, response);
    applyHeaders(response.headers, args);
  }

  log('info', 'request', {
    ...fields,
    actor: context.locals.user?.email,
    status: response.status,
    duration_ms: Date.now() - started,
  });
  return response;
});
