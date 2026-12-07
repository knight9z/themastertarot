// Middleware nối cổng xác thực quản trị trên Worker đã build (T3.2, api-specification.md 2.1).
// JWKS của Access được giả lập bằng cách chặn fetch tới /cdn-cgi/access/certs.
import { exports } from 'cloudflare:workers';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { adminUsers } from '../../src/server/db/schema';
import type { ApiErrorBody } from '../../src/shared/api-types';
import { addAdminUser, db } from '../workers/fixtures';

// Khớp vars của wrangler.flows.jsonc.
const teamDomain = 'https://test.cloudflareaccess.com';
const aud = 'test-aud-0000000000000000000000000000000000000000000000000000000';

let privateKey: CryptoKey;
let jwksBody: string;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'flows', alg: 'RS256', use: 'sig' };
  jwksBody = JSON.stringify({ keys: [jwk] });
  await db().delete(adminUsers);
  await addAdminUser({ email: 'owner@example.vn', role: 'owner' });

  const realFetch = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === `${teamDomain}/cdn-cgi/access/certs`) {
      return Promise.resolve(
        new Response(jwksBody, { headers: { 'Content-Type': 'application/json' } }),
      );
    }
    return realFetch(input, init);
  });
});

let logSpy: { mockRestore: () => void } | undefined;

afterEach(() => {
  logSpy?.mockRestore();
  logSpy = undefined;
});

function sign(email: string) {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: 'RS256', kid: 'flows' })
    .setAudience(aud)
    .setIssuer(teamDomain)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(privateKey);
}

const fetchPath = (path: string, headers: Record<string, string> = {}) =>
  exports.default.fetch(`https://example.com${path}`, { headers });

function captureRequestLogs() {
  const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
  logSpy = spy;
  return () =>
    spy.mock.calls
      .map((args) => String(args[0]))
      .filter((line) => line.includes('"msg":"request"'));
}

describe('cổng xác thực quản trị trên Worker đã build', () => {
  it('/api/admin/me không có JWT → 401 JSON UNAUTHENTICATED, no-store, có X-Request-Id', async () => {
    const res = await fetchPath('/api/admin/me', { 'cf-ray': 'ray-auth' });
    expect(res.status).toBe(401);
    expect(res.headers.get('X-Request-Id')).toBe('ray-auth');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(((await res.json()) as ApiErrorBody).error.code).toBe('UNAUTHENTICATED');
  });

  it('/admin/readers không có JWT → 401', async () => {
    const res = await fetchPath('/admin/readers');
    expect(res.status).toBe(401);
    await res.body?.cancel();
  });

  it('JWT hợp lệ nhưng email chưa cấp quyền → 403, body JSON không chứa email', async () => {
    const res = await fetchPath('/api/admin/me', {
      'Cf-Access-Jwt-Assertion': await sign('stranger@example.vn'),
    });
    expect(res.status).toBe(403);
    const text = await res.text();
    expect(text).not.toContain('stranger@example.vn');
    expect((JSON.parse(text) as ApiErrorBody).error.code).toBe('FORBIDDEN');
  });

  it('JWT hợp lệ của người dùng đang hoạt động: qua cổng, log có actor, không có JWT', async () => {
    const token = await sign('OWNER@example.vn');
    const logs = captureRequestLogs();
    // Chưa có trang /admin/readers (T5.10): qua cổng thì tới 404 trong khung thay vì 401/403.
    const res = await fetchPath('/admin/readers', { 'Cf-Access-Jwt-Assertion': token });
    expect(res.status).toBe(404);
    await res.body?.cancel();

    const lines = logs();
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? '{}')).toMatchObject({
      path: '/admin/readers',
      actor: 'owner@example.vn',
      status: 404,
    });
    expect(lines[0]).not.toContain(token);
  });

  it('trang công khai: log không có actor', async () => {
    const logs = captureRequestLogs();
    const res = await fetchPath('/');
    expect(res.status).toBe(200);
    await res.body?.cancel();
    expect(JSON.parse(logs()[0] ?? '{}')).not.toHaveProperty('actor');
  });
});
