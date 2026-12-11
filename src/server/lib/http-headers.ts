// Header bảo mật, header cache và request id cho mọi response (system-architecture.md mục 9.1,
// 9.4; api-specification.md mục 3.7; TD-15). Middleware gọi các hàm thuần ở đây.
import { SITE_HTML_TAG } from './cache';

export type CachePolicy = { cacheControl: string; cacheTag: string | null };

const PUBLIC_HTML: CachePolicy = {
  cacheControl: 'public, max-age=0, s-maxage=86400',
  cacheTag: SITE_HTML_TAG,
};
const PUBLIC_NOT_FOUND: CachePolicy = {
  cacheControl: 'public, max-age=0, s-maxage=60',
  cacheTag: SITE_HTML_TAG,
};
const NO_STORE: CachePolicy = { cacheControl: 'no-store', cacheTag: null };

/** Route tự đặt `Cache-Control` (giây tới 0 giờ giờ Việt Nam), middleware không ghi đè. */
const ROUTE_MANAGED_CACHE = new Set(['/api/blessing/today']);

const underPrefix = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

/** `/api` và mọi đường dẫn dưới `/api/`. */
export function isApiPath(pathname: string): boolean {
  return underPrefix(pathname, '/api');
}

/**
 * `/admin*` và `/api/admin/*`. So khớp phân biệt hoa thường: `/Admin/x` hay `/vi/admin/x` đi nhánh
 * công khai (404 công khai). An toàn vì định tuyến của Astro cũng phân biệt hoa thường và không có
 * route công khai bắt mọi đường dẫn (chỉ `dich-vu/[id]` và `admin/[...rest]`). Thêm route công khai
 * bắt mọi đường dẫn hoặc định tuyến không phân biệt hoa thường thì xem lại hàm này.
 */
export function isAdminPath(pathname: string): boolean {
  return underPrefix(pathname, '/admin') || underPrefix(pathname, '/api/admin');
}

/** `/api/admin/*`. */
export function isAdminApiPath(pathname: string): boolean {
  return underPrefix(pathname, '/api/admin');
}

/** Header cache theo loại đường dẫn; `null` = giữ header do route đặt. */
export function cachePolicy(pathname: string, status: number): CachePolicy | null {
  if (ROUTE_MANAGED_CACHE.has(pathname)) return null;
  if (isAdminPath(pathname) || isApiPath(pathname)) return NO_STORE;
  if (status === 200) return PUBLIC_HTML;
  if (status === 404) return PUBLIC_NOT_FOUND;
  return NO_STORE;
}

/**
 * Header bảo mật chung. CSP là một chính sách duy nhất phát bằng header; với trang do Astro
 * render, middleware thay `script-src` bằng bản của Astro (có hash script inline của island)
 * qua `applyAstroScriptSrc`. Chatbot sau này (CON-03) nới `script-src` bằng
 * `security.csp.scriptDirective.resources` trong astro.config.mjs; các chỉ thị khác chatbot cần
 * (`connect-src`, `frame-src`, `img-src`) sửa ngay trong danh sách dưới đây.
 */
export function securityHeaders(opts: {
  mediaOrigin: string;
  isAdmin: boolean;
}): Record<string, string> {
  const csp = [
    "default-src 'self'",
    "object-src 'none'",
    `img-src 'self' ${opts.mediaOrigin} https://i.ytimg.com`,
    `media-src 'self' ${opts.mediaOrigin}`,
    'frame-src https://www.youtube-nocookie.com https://www.facebook.com',
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');

  const headers: Record<string, string> = {
    'Content-Security-Policy': csp,
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
  if (opts.isAdmin) headers['X-Frame-Options'] = 'DENY';
  return headers;
}

function directiveName(part: string): string {
  return part.trim().split(/\s+/, 1)[0]?.toLowerCase() ?? '';
}

/**
 * Thay `script-src` của `policy` bằng `script-src` trong chính sách Astro sinh ra cho trang
 * (`security.csp`). Không có chính sách Astro hoặc không có `script-src` thì giữ nguyên.
 */
export function applyAstroScriptSrc(policy: string, astroPolicy: string | null): string {
  const astroScriptSrc = astroPolicy
    ?.split(';')
    .find((part) => directiveName(part) === 'script-src')
    ?.trim();
  if (!astroScriptSrc) return policy;
  return policy
    .split(';')
    .map((part) => (directiveName(part) === 'script-src' ? astroScriptSrc : part.trim()))
    .join('; ');
}

/**
 * Chỉ dùng khi chạy `astro dev`: Astro chỉ sinh hash CSP lúc build, nên ở dev trang không có
 * chính sách Astro và `script-src 'self'` sẽ chặn script inline của island. Bản build không
 * bao giờ dùng giá trị này.
 */
export const DEV_SCRIPT_SRC = "script-src 'self' 'unsafe-inline'";

/** Request id: `cf-ray` của Cloudflare, thiếu (vd. chạy local) thì sinh mới. */
export function requestIdFrom(
  headers: Headers,
  newId: () => string = () => crypto.randomUUID(),
): string {
  return headers.get('cf-ray') || newId();
}
