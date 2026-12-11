// Cổng xác thực quản trị (api-specification.md mục 2.1, system-architecture.md mục 5.2).
// Hàm thuần nhận Request và phụ thuộc; middleware chỉ nối dây (F7).
import type { JWTVerifyGetKey } from 'jose';
import type { AppConfig } from '../../../config/config';
import type { AdminUser } from '../../../shared/api-types';
import type { Database } from '../../db/client';
import { ApiError, AuthError, errorResponse } from '../../lib/errors';
import { json } from '../../lib/http';
import { isAdminApiPath, isAdminPath } from '../../lib/http-headers';
import { log } from '../../lib/logger';
import { assertSameOrigin } from '../../lib/origin';
import { JWKS_UNAVAILABLE, verifyAccessJwt } from './jwt';
import { findActiveAdminByEmail } from './repository';

export const ACCESS_JWT_HEADER = 'Cf-Access-Jwt-Assertion';

const MISSING_ACCESS_CONFIG = 'thiếu cấu hình Access';

export type AuthDeps = { db: Database; cfg: AppConfig; jwks: JWTVerifyGetKey | null };

export type AdminGateResult =
  { user: AdminUser } | { response: Response } | { gate: { kind: 401 | 403; email?: string } };

async function accessEmail(request: Request, deps: AuthDeps): Promise<string> {
  const { accessTeamDomain, accessAud } = deps.cfg;
  if (!accessTeamDomain || !accessAud || !deps.jwks) {
    throw AuthError.unauthenticated(MISSING_ACCESS_CONFIG);
  }
  try {
    const { email } = await verifyAccessJwt(request.headers.get(ACCESS_JWT_HEADER), {
      teamDomain: accessTeamDomain,
      aud: accessAud,
      jwks: deps.jwks,
    });
    return email;
  } catch (err) {
    if (err instanceof ApiError) {
      throw AuthError.unauthenticated(err.detail);
    }
    throw err;
  }
}

/**
 * Người dùng quản trị của request. Dev có `cfg.devAdminEmail` (luôn null ngoài dev) thì bỏ
 * JWT. JWT lỗi → AuthError 401; email không có hoặc đã tắt → AuthError 403 mang email.
 */
export async function authenticateAdmin(request: Request, deps: AuthDeps): Promise<AdminUser> {
  const email = deps.cfg.devAdminEmail ?? (await accessEmail(request, deps));
  const user = await findActiveAdminByEmail(deps.db, email);
  if (!user) throw AuthError.forbidden(email);
  return user;
}

/**
 * `null` với đường dẫn công khai (không tra D1). Lỗi xác thực: API trả `{ response }` JSON,
 * trang trả `{ gate }` để hiện trang chặn (T3.5). Với API: xác thực → `assertSameOrigin` cho
 * POST/PUT/DELETE (403 ORIGIN_MISMATCH) → handler (system-architecture.md mục 5.2, F29).
 */
export async function adminGate(
  request: Request,
  pathname: string,
  deps: AuthDeps & { requestId: string },
): Promise<AdminGateResult | null> {
  if (!isAdminPath(pathname)) return null;
  const isApi = isAdminApiPath(pathname);
  try {
    const user = await authenticateAdmin(request, deps);
    if (isApi) assertSameOrigin(request);
    return { user };
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    if (err instanceof AuthError) logDenied(err, pathname, deps.requestId);
    if (isApi) return { response: errorResponse(err, deps.requestId) };
    if (!(err instanceof AuthError)) throw err;
    const kind = err.status === 403 ? 403 : 401;
    return { gate: err.email === undefined ? { kind } : { kind, email: err.email } };
  }
}

/**
 * Một dòng log cho mỗi lần chặn, để phân biệt token hết hạn, sai aud, email chưa cấp quyền… (không
 * ghi token). Không tải được JWKS hoặc thiếu cấu hình Access là sự cố hạ tầng: mức error.
 */
function logDenied(err: AuthError, pathname: string, requestId: string): void {
  const reason = err.detail ?? null;
  const infra =
    reason === MISSING_ACCESS_CONFIG || (reason?.startsWith(`${JWKS_UNAVAILABLE}:`) ?? false);
  log(infra ? 'error' : 'warn', 'auth_denied', {
    request_id: requestId,
    path: pathname,
    status: err.status,
    reason,
    ...(err.status === 403 ? { email: err.email } : {}),
  });
}

export function handleMe(user: AdminUser): Response {
  return json({
    email: user.email,
    display_name: user.displayName,
    role: user.role,
    reader_id: user.readerId,
  });
}
