// Middleware chung: request id, xác thực quản trị, header bảo mật, header cache, một dòng log
// mỗi request (system-architecture.md mục 9.1, 9.4; api-specification.md mục 2.1, 3.7).
import type { APIContext, MiddlewareNext } from 'astro';
import { defineMiddleware } from 'astro:middleware';
import { getConfig } from './config/env';
import { getDb } from './server/db/client';
import { adminGate } from './server/modules/auth/authenticate';
import { accessJwks } from './server/modules/auth/jwt';
import {
  applyAstroScriptSrc,
  cachePolicy,
  DEV_SCRIPT_SRC,
  isAdminPath,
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
  // Astro chuẩn hoá context.url (giải mã nhiều lần, gộp mọi `//`) khác với lúc so route, nên
  // `/admin//gate` hay `/admin/%2567ate` có pathname `/admin/gate` mà có thể khớp route khác.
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
  const started = Date.now();
  // Trang lỗi (404, 500) render lại qua middleware với cùng `locals`: giữ request id đã có để
  // mã sự cố trên trang 500 và header `X-Request-Id` trùng với dòng log `error` của lần đầu.
  const requestId = context.locals.requestId || requestIdFrom(context.request.headers);
  context.locals.requestId = requestId;
  const { pathname } = context.url;
  const fields = { request_id: requestId, method: context.request.method, path: pathname };

  let response: Response;
  try {
    response = (await guardAdmin(context, next, pathname, requestId)) ?? (await next());
  } catch (err) {
    log('error', 'unhandled_error', {
      ...fields,
      status: 500,
      duration_ms: Date.now() - started,
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
    throw err;
  }

  const args = {
    pathname,
    status: response.status,
    requestId,
    mediaOrigin: new URL(getConfig().mediaBaseUrl).origin,
  };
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
