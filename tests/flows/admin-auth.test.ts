// Middleware nối cổng xác thực quản trị trên Worker đã build (T3.2, api-specification.md 2.1).
// JWKS của Access được giả lập bằng mockAccess (helpers.ts); spy `fetch` của nó giữ suốt file (cài
// lại nếu bị gỡ), spy console.log của từng test gỡ ở afterEach.
import { exports } from 'cloudflare:workers';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { adminUsers } from '../../src/server/db/schema';
import type { ApiErrorBody } from '../../src/shared/api-types';
import { addAdminUser, db } from '../workers/fixtures';
import { mockAccess } from './helpers';

let sign: Awaited<ReturnType<typeof mockAccess>>['sign'];
let forge: Awaited<ReturnType<typeof mockAccess>>['forge'];

beforeAll(async () => {
  ({ sign, forge } = await mockAccess());
  await db().delete(adminUsers);
  await addAdminUser({ email: 'owner@example.vn', role: 'owner' });
});

let logSpy: { mockRestore: () => void } | undefined;

afterEach(() => {
  logSpy?.mockRestore();
  logSpy = undefined;
});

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
  it.each(['/api/admin/me', '/api/admin/topics'])(
    '%s không có JWT → 401 JSON UNAUTHENTICATED, no-store, có X-Request-Id',
    async (path) => {
      const res = await fetchPath(path, { 'cf-ray': 'ray-auth' });
      expect(res.status).toBe(401);
      expect(res.headers.get('X-Request-Id')).toBe('ray-auth');
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      expect(((await res.json()) as ApiErrorBody).error.code).toBe('UNAUTHENTICATED');
    },
  );

  // Cổng phải kiểm chữ ký và aud, không chỉ giải mã JWT: email trong hai token dưới đây có quyền.
  it.each([
    ['ký bằng khoá không có trong JWKS (cùng kid)', () => forge('owner@example.vn')],
    ['aud của ứng dụng Access khác', () => sign('owner@example.vn', { audience: 'other' })],
  ])('JWT %s → 401 JSON UNAUTHENTICATED', async (_, token) => {
    const res = await fetchPath('/api/admin/me', { 'Cf-Access-Jwt-Assertion': await token() });
    expect(res.status).toBe(401);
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
    // Qua cổng thì tới trang danh sách Reader (T5.10) thay vì 401/403.
    const res = await fetchPath('/admin/readers', { 'Cf-Access-Jwt-Assertion': token });
    expect(res.status).toBe(200);
    await res.body?.cancel();

    const lines = logs();
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? '{}')).toMatchObject({
      path: '/admin/readers',
      actor: 'owner@example.vn',
      status: 200,
    });
    expect(lines[0]).not.toContain(token);
  });

  it('trang công khai: log không có actor', async () => {
    const logs = captureRequestLogs();
    const res = await fetchPath('/');
    expect(res.status).toBe(200);
    await res.body?.cancel();
    const lines = logs();
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? '{}')).toMatchObject({ path: '/', status: 200 });
    expect(JSON.parse(lines[0] ?? '{}')).not.toHaveProperty('actor');
  });
});
