// Middleware chung: request id, header bảo mật, header cache, một dòng log mỗi request
// (system-architecture.md mục 9.1, 9.4; api-specification.md mục 3.7).
import { defineMiddleware } from 'astro:middleware';
import { getConfig } from './config/env';
import {
  applyAstroScriptSrc,
  cachePolicy,
  DEV_SCRIPT_SRC,
  isAdminPath,
  requestIdFrom,
  securityHeaders,
} from './server/lib/http-headers';
import { log } from './server/lib/logger';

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

export const onRequest = defineMiddleware(async (context, next) => {
  const started = Date.now();
  const requestId = requestIdFrom(context.request.headers);
  context.locals.requestId = requestId;
  const { pathname } = context.url;
  const fields = { request_id: requestId, method: context.request.method, path: pathname };

  let response: Response;
  try {
    response = await next();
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

  log('info', 'request', { ...fields, status: response.status, duration_ms: Date.now() - started });
  return response;
});
