// Xác minh JWT của Cloudflare Access (TD-11, api-specification 2.1). Không log token.
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { ApiError } from '../../lib/errors';

export interface VerifyAccessJwtOptions {
  // Origin https không có "/" cuối (đã chuẩn hoá ở config), dùng nguyên văn làm issuer.
  teamDomain: string;
  aud: string;
  jwks: JWTVerifyGetKey;
  now?: Date;
}

export async function verifyAccessJwt(
  token: string | null,
  opts: VerifyAccessJwtOptions,
): Promise<{ email: string }> {
  if (!token) throw new ApiError(401, 'UNAUTHENTICATED');
  try {
    const { payload } = await jwtVerify(token, opts.jwks, {
      algorithms: ['RS256'],
      audience: opts.aud,
      issuer: opts.teamDomain,
      currentDate: opts.now,
    });
    const email = payload.email;
    if (typeof email !== 'string' || email === '') {
      throw new ApiError(401, 'UNAUTHENTICATED', undefined, undefined, 'thiếu claim email');
    }
    return { email };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const reason = err instanceof Error ? err.name : 'unknown';
    // Không tải được khoá (mạng, timeout, JWKS hỏng) là sự cố hạ tầng, không phải token sai: vẫn
    // 401 cho người dùng, nhưng detail đánh dấu để log mức error (adminGate).
    const detail = isJwksUnavailable(err) ? `${JWKS_UNAVAILABLE}:${reason}` : reason;
    throw new ApiError(401, 'UNAUTHENTICATED', undefined, undefined, detail);
  }
}

/** Tiền tố `detail` khi lỗi đến từ việc tải JWKS. */
export const JWKS_UNAVAILABLE = 'jwks_unavailable';

// Mã lỗi jose của việc tải JWKS: hết thời gian, JWKS sai dạng, HTTP khác 200 (JOSEError chung).
const JWKS_FETCH_CODES = new Set(['ERR_JWKS_TIMEOUT', 'ERR_JWKS_INVALID', 'ERR_JOSE_GENERIC']);

/** Lỗi không mang mã jose (vd. TypeError của fetch) hoặc mã tải JWKS → sự cố hạ tầng. */
function isJwksUnavailable(err: unknown): boolean {
  const code = typeof err === 'object' && err !== null ? (err as { code?: unknown }).code : null;
  return typeof code !== 'string' || !code.startsWith('ERR_J') || JWKS_FETCH_CODES.has(code);
}

// Nhớ trong bộ nhớ isolate: jose tự cache khoá và làm mới khi gặp kid lạ.
const jwksByDomain = new Map<string, JWTVerifyGetKey>();

export function accessJwks(teamDomain: string): JWTVerifyGetKey {
  let jwks = jwksByDomain.get(teamDomain);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${teamDomain}/cdn-cgi/access/certs`));
    jwksByDomain.set(teamDomain, jwks);
  }
  return jwks;
}
