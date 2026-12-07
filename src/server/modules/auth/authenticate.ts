// Cổng xác thực quản trị (api-specification.md mục 2.1, system-architecture.md mục 5.2).
// Hàm thuần nhận Request và phụ thuộc; middleware chỉ nối dây (F7).
import type { JWTVerifyGetKey } from 'jose';
import type { AppConfig } from '../../../config/config';
import type { AdminUser } from '../../../shared/api-types';
import type { Database } from '../../db/client';
import { ApiError, AuthError, errorResponse } from '../../lib/errors';
import { isAdminPath } from '../../lib/http-headers';
import { verifyAccessJwt } from './jwt';
import { findActiveAdminByEmail } from './repository';

export const ACCESS_JWT_HEADER = 'Cf-Access-Jwt-Assertion';

export type AuthDeps = { db: Database; cfg: AppConfig; jwks: JWTVerifyGetKey | null };

export type AdminGateResult =
  { user: AdminUser } | { response: Response } | { gate: { kind: 401 | 403; email?: string } };

async function accessEmail(request: Request, deps: AuthDeps): Promise<string> {
  const { accessTeamDomain, accessAud } = deps.cfg;
  if (!accessTeamDomain || !accessAud || !deps.jwks) {
    throw new AuthError(401, 'UNAUTHENTICATED', undefined, 'thiếu cấu hình Access');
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
      throw new AuthError(401, 'UNAUTHENTICATED', undefined, err.detail);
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
  if (!user) throw new AuthError(403, 'FORBIDDEN', email);
  return user;
}

const isAdminApiPath = (pathname: string) =>
  pathname === '/api/admin' || pathname.startsWith('/api/admin/');

/**
 * `null` với đường dẫn công khai (không tra D1). Lỗi xác thực: API trả `{ response }` JSON,
 * trang trả `{ gate }` để hiện trang chặn (T3.5).
 */
export async function adminGate(
  request: Request,
  pathname: string,
  deps: AuthDeps & { requestId: string },
): Promise<AdminGateResult | null> {
  if (!isAdminPath(pathname)) return null;
  try {
    return { user: await authenticateAdmin(request, deps) };
  } catch (err) {
    if (!(err instanceof AuthError)) throw err;
    if (isAdminApiPath(pathname)) return { response: errorResponse(err, deps.requestId) };
    const kind = err.status === 403 ? 403 : 401;
    return { gate: err.email === undefined ? { kind } : { kind, email: err.email } };
  }
}
