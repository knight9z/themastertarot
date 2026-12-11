// Cổng xác thực quản trị (T3.2, api-specification.md mục 2.1): hàm thuần gọi trực tiếp với
// Request và JWKS cục bộ, không qua Worker đã build (F7).
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWTVerifyGetKey } from 'jose';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '../../src/config/config';
import type { Database } from '../../src/server/db/client';
import { adminUsers } from '../../src/server/db/schema';
import { AuthError } from '../../src/server/lib/errors';
import { adminGate, authenticateAdmin } from '../../src/server/modules/auth/authenticate';
import { findActiveAdminByEmail } from '../../src/server/modules/auth/repository';
import type { ApiErrorBody } from '../../src/shared/api-types';
import { addAdminUser, db, testCfg } from './fixtures';

const teamDomain = 'https://team.cloudflareaccess.com';
const aud = 'aud-tag-123';
const cfg: AppConfig = { ...testCfg, accessTeamDomain: teamDomain, accessAud: aud };

let privateKey: CryptoKey;
let jwks: JWTVerifyGetKey;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  jwks = createLocalJWKSet({ keys: [jwk] });
});

type ConsoleSpy = { mock: { calls: unknown[][] } };
let warnSpy: ConsoleSpy;
let errorSpy: ConsoleSpy;

beforeEach(async () => {
  await db().delete(adminUsers);
  // adminGate ghi một dòng auth_denied cho mỗi lần chặn.
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Các dòng log JSON có `msg` cho trước, trên một spy console. */
const logLines = (spy: ConsoleSpy, msg: string): Record<string, unknown>[] =>
  spy.mock.calls
    .map((args) => JSON.parse(String(args[0])) as Record<string, unknown>)
    .filter((l) => l.msg === msg);

function sign(email: string) {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setAudience(aud)
    .setIssuer(teamDomain)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(privateKey);
}

async function req(
  path: string,
  email?: string,
  init: { method?: string; origin?: string } = {},
): Promise<Request> {
  const headers = new Headers();
  if (email) headers.set('Cf-Access-Jwt-Assertion', await sign(email));
  if (init.origin) headers.set('Origin', init.origin);
  return new Request(`https://example.com${path}`, { headers, method: init.method ?? 'GET' });
}

const deps = (over: Partial<{ cfg: AppConfig; db: Database }> = {}) => ({
  db: over.db ?? db(),
  cfg: over.cfg ?? cfg,
  jwks,
  requestId: 'req-auth',
});

async function rejection(p: Promise<unknown>): Promise<unknown> {
  return p.then(
    () => null,
    (e: unknown) => e,
  );
}

// Database mà mọi thao tác đều ném lỗi: chứng minh đường dẫn công khai không tra D1.
const untouchableDb = new Proxy({} as Database, {
  get() {
    throw new Error('không được tra D1');
  },
});

describe('findActiveAdminByEmail', () => {
  it('không phân biệt hoa thường, chỉ người dùng đang hoạt động', async () => {
    const owner = await addAdminUser({ email: 'owner@example.vn', role: 'owner' });
    await addAdminUser({ email: 'off@example.vn', role: 'reader', isActive: false });
    expect(await findActiveAdminByEmail(db(), 'OWNER@Example.VN')).toEqual(owner);
    expect(await findActiveAdminByEmail(db(), 'off@example.vn')).toBeNull();
    expect(await findActiveAdminByEmail(db(), 'nobody@example.vn')).toBeNull();
  });
});

describe('authenticateAdmin', () => {
  it('JWT hợp lệ, email có trong admin_users (khác hoa thường) → người dùng đúng vai trò', async () => {
    await addAdminUser({
      email: 'meo@example.vn',
      displayName: 'Mèo',
      role: 'reader',
      readerId: 'meo',
    });
    const user = await authenticateAdmin(await req('/admin', 'Meo@Example.VN'), deps());
    expect(user).toMatchObject({
      email: 'meo@example.vn',
      displayName: 'Mèo',
      role: 'reader',
      readerId: 'meo',
    });
    expect(typeof user.id).toBe('number');
  });

  it('JWT hợp lệ, email không có → AuthError 403 FORBIDDEN mang email', async () => {
    const err = await rejection(
      authenticateAdmin(await req('/admin', 'stranger@example.vn'), deps()),
    );
    expect(err).toBeInstanceOf(AuthError);
    expect(err).toMatchObject({ status: 403, code: 'FORBIDDEN', email: 'stranger@example.vn' });
  });

  it('email có nhưng is_active = 0 → 403 mang email', async () => {
    await addAdminUser({ email: 'off@example.vn', role: 'owner', isActive: false });
    const err = await rejection(authenticateAdmin(await req('/admin', 'off@example.vn'), deps()));
    expect(err).toMatchObject({ status: 403, code: 'FORBIDDEN', email: 'off@example.vn' });
  });

  it('JWT sai → AuthError 401 UNAUTHENTICATED, không có email', async () => {
    const request = new Request('https://example.com/admin', {
      headers: { 'Cf-Access-Jwt-Assertion': 'not-a-jwt' },
    });
    const err = await rejection(authenticateAdmin(request, deps()));
    expect(err).toBeInstanceOf(AuthError);
    expect(err).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
    expect((err as AuthError).email).toBeUndefined();
  });

  it('thiếu cấu hình Access → 401', async () => {
    const noAccess = { ...cfg, accessTeamDomain: null, accessAud: null };
    const err = await rejection(
      authenticateAdmin(await req('/admin', 'meo@example.vn'), deps({ cfg: noAccess })),
    );
    expect(err).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
  });

  it('devAdminEmail đã thêm → qua mà không cần JWT', async () => {
    await addAdminUser({ email: 'owner@dev.local', role: 'owner' });
    const user = await authenticateAdmin(
      await req('/admin'),
      deps({ cfg: { ...cfg, devAdminEmail: 'owner@dev.local' } }),
    );
    expect(user).toMatchObject({ email: 'owner@dev.local', role: 'owner' });
  });

  it('devAdminEmail = null → không có JWT thì 401', async () => {
    await addAdminUser({ email: 'owner@dev.local', role: 'owner' });
    const err = await rejection(authenticateAdmin(await req('/admin'), deps()));
    expect(err).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
  });

  it('devAdminEmail chưa có trong admin_users → 403 mang email dev', async () => {
    const err = await rejection(
      authenticateAdmin(
        await req('/admin'),
        deps({ cfg: { ...cfg, devAdminEmail: 'ghost@dev.local' } }),
      ),
    );
    expect(err).toMatchObject({ status: 403, code: 'FORBIDDEN', email: 'ghost@dev.local' });
  });
});

describe('adminGate', () => {
  it('JWT hợp lệ → { user }', async () => {
    const owner = await addAdminUser({ email: 'owner@example.vn', role: 'owner' });
    const result = await adminGate(
      await req('/api/admin/me', 'owner@example.vn'),
      '/api/admin/me',
      deps(),
    );
    expect(result).toEqual({ user: owner });
  });

  it('/api/admin/me không có header → { response } 401 JSON UNAUTHENTICATED có X-Request-Id', async () => {
    const result = await adminGate(await req('/api/admin/me'), '/api/admin/me', deps());
    if (!result || !('response' in result)) throw new Error('phải trả { response }');
    expect(result.response.status).toBe(401);
    expect(result.response.headers.get('X-Request-Id')).toBe('req-auth');
    expect(result.response.headers.get('Content-Type')).toContain('application/json');
    const body = (await result.response.json()) as ApiErrorBody;
    expect(body.error.code).toBe('UNAUTHENTICATED');
  });

  it('/api/admin/* với email chưa cấp quyền → 403 FORBIDDEN, body không chứa email', async () => {
    const result = await adminGate(
      await req('/api/admin/readers', 'stranger@example.vn'),
      '/api/admin/readers',
      deps(),
    );
    if (!result || !('response' in result)) throw new Error('phải trả { response }');
    expect(result.response.status).toBe(403);
    const text = await result.response.text();
    expect(text).not.toContain('stranger@example.vn');
    expect((JSON.parse(text) as ApiErrorBody).error.code).toBe('FORBIDDEN');
  });

  it('mỗi lần chặn ghi auth_denied kèm lý do (không có token); 403 có email; thiếu cấu hình Access là error', async () => {
    const [warn, error] = [warnSpy, errorSpy];
    await adminGate(await req('/admin', 'stranger@example.vn'), '/admin', deps());
    await adminGate(await req('/api/admin/me'), '/api/admin/me', deps());
    await adminGate(
      await req('/admin'),
      '/admin',
      deps({ cfg: { ...cfg, accessTeamDomain: null } as AppConfig }),
    );
    expect(logLines(warn, 'auth_denied')).toEqual([
      {
        level: 'warn',
        msg: 'auth_denied',
        request_id: 'req-auth',
        path: '/admin',
        status: 403,
        reason: null,
        email: 'stranger@example.vn',
      },
      {
        level: 'warn',
        msg: 'auth_denied',
        request_id: 'req-auth',
        path: '/api/admin/me',
        status: 401,
        reason: null,
      },
    ]);
    expect(logLines(error, 'auth_denied')).toEqual([
      expect.objectContaining({ status: 401, reason: 'thiếu cấu hình Access' }),
    ]);
    const all = [...warn.mock.calls, ...error.mock.calls].map((args) => String(args[0])).join('\n');
    expect(all).not.toMatch(/eyJ/);
  });

  it('/admin/readers không có header → { gate: { kind: 401 } }', async () => {
    const result = await adminGate(await req('/admin/readers'), '/admin/readers', deps());
    expect(result).toEqual({ gate: { kind: 401 } });
  });

  it('/admin với email chưa cấp quyền → { gate: { kind: 403, email } }', async () => {
    const result = await adminGate(await req('/admin', 'stranger@example.vn'), '/admin', deps());
    expect(result).toEqual({ gate: { kind: 403, email: 'stranger@example.vn' } });
  });

  it('dev: devAdminEmail đã thêm → qua; devAdminEmail = null → 401', async () => {
    const owner = await addAdminUser({ email: 'owner@dev.local', role: 'owner' });
    const devCfg = { ...cfg, devAdminEmail: 'owner@dev.local' };
    expect(await adminGate(await req('/admin'), '/admin', deps({ cfg: devCfg }))).toEqual({
      user: owner,
    });
    expect(await adminGate(await req('/admin'), '/admin', deps())).toEqual({ gate: { kind: 401 } });
  });

  it('K4: đã xác thực, PUT với Origin lạ → { response } 403 ORIGIN_MISMATCH', async () => {
    await addAdminUser({ email: 'owner@example.vn', role: 'owner' });
    const path = '/api/admin/readers/meo';
    const request = await req(path, 'owner@example.vn', {
      method: 'PUT',
      origin: 'https://evil.example',
    });
    const result = await adminGate(request, path, deps());
    if (!result || !('response' in result)) throw new Error('phải trả { response }');
    expect(result.response.status).toBe(403);
    expect(result.response.headers.get('X-Request-Id')).toBe('req-auth');
    expect(((await result.response.json()) as ApiErrorBody).error.code).toBe('ORIGIN_MISMATCH');
  });

  it('K4: chưa xác thực, PUT với Origin lạ → 401 (xác thực trước Origin)', async () => {
    const path = '/api/admin/readers/meo';
    const request = await req(path, undefined, { method: 'PUT', origin: 'https://evil.example' });
    const result = await adminGate(request, path, deps());
    if (!result || !('response' in result)) throw new Error('phải trả { response }');
    expect(result.response.status).toBe(401);
  });

  it('PUT cùng Origin → { user }; GET không có Origin → { user }', async () => {
    const owner = await addAdminUser({ email: 'owner@example.vn', role: 'owner' });
    const path = '/api/admin/readers/meo';
    const put = await req(path, 'owner@example.vn', {
      method: 'PUT',
      origin: 'https://example.com',
    });
    expect(await adminGate(put, path, deps())).toEqual({ user: owner });
    expect(await adminGate(await req(path, 'owner@example.vn'), path, deps())).toEqual({
      user: owner,
    });
  });

  it('trang /admin gửi POST không có Origin → vẫn { user } (chỉ API bị kiểm tra Origin)', async () => {
    const owner = await addAdminUser({ email: 'owner@example.vn', role: 'owner' });
    const request = await req('/admin', 'owner@example.vn', { method: 'POST' });
    expect(await adminGate(request, '/admin', deps())).toEqual({ user: owner });
  });

  it.each(['/', '/api/blessing/today', '/administrator', '/api/adminx'])(
    'đường dẫn công khai %s → null, không tra D1',
    async (path) => {
      expect(await adminGate(await req(path), path, deps({ db: untouchableDb }))).toBeNull();
    },
  );
});
