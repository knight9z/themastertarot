// Giả lập Cloudflare Access cho project flows và gọi API quản trị qua đúng đường request thật
// (middleware, xác thực JWT, kiểm Origin). Một cơ chế duy nhất: cặp khoá RS256 sinh bằng `jose`,
// JWKS trả qua spy `fetch` cho `${ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs` (Worker đã build chạy
// cùng isolate với test nên thấy spy này).
import { env, exports } from 'cloudflare:workers';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { vi } from 'vitest';

export const SITE = 'https://example.com';
// Khớp vars của wrangler.flows.jsonc (harness.test.ts kiểm lại trên env của Worker).
export const ACCESS_TEAM_DOMAIN = 'https://test.cloudflareaccess.com';
export const ACCESS_AUD = 'test-aud-0000000000000000000000000000000000000000000000000000000';

/** `audience` khác ACCESS_AUD để thử JWT ký đúng khoá nhưng cấp cho ứng dụng Access khác. */
type SignOptions = { audience?: string };
type Sign = (email: string, options?: SignOptions) => Promise<string>;

type AccessMock = { sign: Sign; forge: Sign };

async function signer(): Promise<{ jwks: string; sign: Sign }> {
  const pair = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'flows', alg: 'RS256', use: 'sig' };
  const sign: Sign = (email, { audience = ACCESS_AUD } = {}) =>
    new SignJWT({ email })
      .setProtectedHeader({ alg: 'RS256', kid: 'flows' })
      .setAudience(audience)
      .setIssuer(ACCESS_TEAM_DOMAIN)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(pair.privateKey);
  return { jwks: JSON.stringify({ keys: [jwk] }), sign };
}

// `fetch` thật, lấy khi nạp module (trước mọi spy): cài lại không bao giờ bọc spy cũ.
const realFetch = globalThis.fetch;
let current: Promise<AccessMock> | undefined;
let installedFetch: typeof fetch | undefined;

/** Cài spy `fetch` ngay (đồng bộ) để hai lần gọi liền nhau không cài hai lần; khoá sinh sau. */
function install(): Promise<AccessMock> {
  const keys = Promise.all([signer(), signer()]);
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === `${ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`) {
      const [real] = await keys;
      return new Response(real.jwks, { headers: { 'Content-Type': 'application/json' } });
    }
    return realFetch(input, init);
  });
  installedFetch = globalThis.fetch;
  return keys.then(([real, fake]) => ({ sign: real.sign, forge: fake.sign }));
}

/** Một bộ khoá cho cả module; chỉ cài lại khi spy đã bị gỡ (vd. `vi.restoreAllMocks()`). */
function ensureAccess(): Promise<AccessMock> {
  if (!current || globalThis.fetch !== installedFetch) current = install();
  return current;
}

/**
 * Giả lập JWKS của Access (chặn fetch tới /cdn-cgi/access/certs); gọi trong `beforeAll`.
 * Trả `sign` (JWT hợp lệ cho một email) và `forge` (JWT cùng dạng, cùng `kid`, nhưng ký bằng khoá
 * không có trong JWKS). Gọi nhiều lần trả cùng khoá; `signAccess` dùng chung khoá này.
 */
export function mockAccess(): Promise<AccessMock> {
  return ensureAccess();
}

/** JWT Access hợp lệ (`iss`, `aud`, `exp`) cho `email`; tự giả lập JWKS ở lần gọi đầu của file. */
export async function signAccess(email: string): Promise<string> {
  return (await ensureAccess()).sign(email);
}

// Khoá của dòng mà PUT /api/admin/<collection>/<id> sửa (`expected_updated_at`, mục 3.3).
// `null`: route PUT không nhận `expected_updated_at`.
const ROW_KEYS: Record<string, { table: string; key: string } | null> = {
  blessings: { table: 'blessings', key: 'id' },
  categories: { table: 'categories', key: 'id' },
  'draw-guides': { table: 'draw_guides', key: 'method' },
  lineages: { table: 'lineages', key: 'id' },
  packages: { table: 'packages', key: 'id' },
  readers: { table: 'readers', key: 'id' },
  'site-content': { table: 'site_content', key: 'key' },
  'sort-order': null,
  tools: { table: 'tools', key: 'id' },
  topics: { table: 'topics', key: 'id' },
};

/**
 * `updated_at` hiện tại trong D1 của dòng mà `path` sửa. `undefined` khi route không nhận trường
 * này hoặc chưa có dòng (để API tự trả 404). Route lạ thì ném lỗi: thêm nó vào `ROW_KEYS`.
 */
async function currentUpdatedAt(path: string): Promise<string | undefined> {
  const [collection = '', id] = path.replace(/^\/api\/admin\//, '').split(/[/?]/);
  let query: D1PreparedStatement;
  if (collection === 'site-settings') {
    query = env.DB.prepare('SELECT updated_at FROM site_settings WHERE id = 1');
  } else {
    const row = ROW_KEYS[collection];
    if (row === undefined || (row !== null && !id)) {
      throw new Error(`adminRequest: chưa biết bảng của ${path}, thêm vào ROW_KEYS`);
    }
    if (row === null) return undefined;
    query = env.DB.prepare(`SELECT updated_at FROM ${row.table} WHERE ${row.key} = ?`).bind(
      decodeURIComponent(id ?? ''),
    );
  }
  const found = await query.first<{ updated_at: string }>();
  return found?.updated_at;
}

/**
 * Gọi `path` trên Worker đã build với JWT Access của `user` (email hoặc bản ghi `admin_users`).
 * Request ghi có `Origin` cùng site (thiếu thì `security.checkOrigin` của Astro chặn 403). Body
 * `FormData` gửi nguyên; body khác gửi JSON, PUT chưa có `expected_updated_at` thì điền
 * `updated_at` hiện tại trong D1 của test.
 */
export async function adminRequest(
  user: string | { email: string },
  method: string,
  path: string,
  body?: unknown,
): Promise<Response> {
  const headers: Record<string, string> = {
    'Cf-Access-Jwt-Assertion': await signAccess(typeof user === 'string' ? user : user.email),
  };
  if (method !== 'GET' && method !== 'HEAD') headers.Origin = SITE;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    let json = body;
    if (method === 'PUT' && typeof body === 'object' && body !== null) {
      if (!('expected_updated_at' in body)) {
        const updatedAt = await currentUpdatedAt(path);
        if (updatedAt !== undefined) json = { ...body, expected_updated_at: updatedAt };
      }
    }
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(json);
  }
  return exports.default.fetch(`${SITE}${path}`, { method, headers, body: payload });
}
