import type { APIContext } from 'astro';
import { describe, expect, it } from 'vitest';
import { GET } from '../../src/pages/api/admin/me';
import { handleMe } from '../../src/server/modules/auth/authenticate';
import type { ApiErrorBody } from '../../src/shared/api-types';
import { addAdminUser } from './fixtures';

describe('handleMe', () => {
  it('người dùng reader gắn meo → role và reader_id, no-store, không CORS', async () => {
    const user = await addAdminUser({
      email: 'meo@example.vn',
      displayName: 'Mèo',
      role: 'reader',
      readerId: 'meo',
    });
    const res = handleMe(user);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(await res.json()).toEqual({
      email: 'meo@example.vn',
      display_name: 'Mèo',
      role: 'reader',
      reader_id: 'meo',
    });
  });

  it('owner không gắn Reader → reader_id null', async () => {
    const user = await addAdminUser({ email: 'owner@example.vn', role: 'owner' });
    expect(await handleMe(user).json()).toMatchObject({ role: 'owner', reader_id: null });
  });
});

describe('route GET /api/admin/me', () => {
  const call = (locals: Partial<App.Locals>) =>
    GET({ locals } as unknown as APIContext) as Promise<Response> | Response;

  it('thiếu locals.user (cổng cấu hình sai) → 401 UNAUTHENTICATED dạng JSON, có X-Request-Id', async () => {
    const res = await call({ requestId: 'req-me' });
    expect(res.status).toBe(401);
    expect(res.headers.get('X-Request-Id')).toBe('req-me');
    expect(res.headers.get('Content-Type')).toMatch(/^application\/json/);
    expect(((await res.json()) as ApiErrorBody).error.code).toBe('UNAUTHENTICATED');
  });

  it('có locals.user → 200 như handleMe', async () => {
    const user = await addAdminUser({ email: 'route-owner@example.vn', role: 'owner' });
    const res = await call({ requestId: 'req-me', user });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ email: 'route-owner@example.vn', role: 'owner' });
  });
});
