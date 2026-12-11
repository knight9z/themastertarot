// Khuôn chung của route /api/admin/*: thiếu locals.user → 401 JSON; dựng AdminContext; lỗi
// ApiError → JSON mục 3.4; lỗi lạ → log kèm stack, 500 JSON có X-Request-Id.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '../../src/config/config';
import type { Database } from '../../src/server/db/client';
import { respond, withAdmin, type AdminApiContext } from '../../src/server/api/admin-route';
import { ApiError } from '../../src/server/lib/errors';
import type { AdminUser, ApiErrorBody } from '../../src/shared/api-types';

const cfg = { mediaBaseUrl: 'https://media.example.test' } as AppConfig;
const database = {} as Database;
const user: AdminUser = {
  id: 1,
  email: 'meo@example.vn',
  displayName: 'Mèo',
  role: 'reader',
  readerId: 'meo',
};
const exec = { waitUntil: vi.fn() } as unknown as ExecutionContext;

const locals = (withUser: boolean) =>
  ({ requestId: 'req-route', user: withUser ? user : undefined, cfContext: exec }) as App.Locals & {
    cfContext: ExecutionContext;
  };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('withAdmin', () => {
  it('thiếu locals.user → 401 UNAUTHENTICATED dạng JSON, không gọi handler', async () => {
    const handler = vi.fn(async () => new Response('ok'));
    const res = await withAdmin(locals(false), { db: database, cfg }, handler);
    expect(res.status).toBe(401);
    expect(res.headers.get('X-Request-Id')).toBe('req-route');
    expect(((await res.json()) as ApiErrorBody).error.code).toBe('UNAUTHENTICATED');
    expect(handler).not.toHaveBeenCalled();
  });

  it('có user → handler nhận AdminContext kèm user, db, cfg', async () => {
    const handler = vi.fn<(ctx: AdminApiContext) => Promise<Response>>(
      async () => new Response('ok'),
    );
    const res = await withAdmin(locals(true), { db: database, cfg }, handler);
    expect(res.status).toBe(200);
    const ctx = handler.mock.calls[0]?.[0];
    expect(ctx).toMatchObject({ db: database, cfg, user });
    expect(typeof ctx?.purge).toBe('function');
    expect(ctx?.now()).toBeInstanceOf(Date);
  });
});

describe('respond', () => {
  it('ApiError → đúng mã và body JSON, không log lỗi', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await respond('req-1', async () => {
      throw new ApiError(409, 'STALE_WRITE');
    });
    expect(res.status).toBe(409);
    expect(((await res.json()) as ApiErrorBody).error.code).toBe('STALE_WRITE');
    expect(error).not.toHaveBeenCalled();
  });

  it('lỗi lạ → 500 INTERNAL_ERROR có X-Request-Id; log có request_id, message và stack', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await respond('req-2', async () => {
      throw new Error('SELECT bí mật');
    });
    expect(res.status).toBe(500);
    expect(res.headers.get('X-Request-Id')).toBe('req-2');
    const text = await res.text();
    expect(text).not.toContain('SELECT');
    expect((JSON.parse(text) as ApiErrorBody).error.code).toBe('INTERNAL_ERROR');
    const entry = JSON.parse(String(error.mock.calls[0]?.[0])) as Record<string, unknown>;
    expect(entry).toMatchObject({
      level: 'error',
      msg: 'admin_api_failed',
      request_id: 'req-2',
      error: 'SELECT bí mật',
    });
    expect(String(entry.stack)).toContain('admin-route.test.ts');
  });

  it('thành công → trả nguyên response của handler', async () => {
    const res = await respond('req-3', async () => new Response(null, { status: 204 }));
    expect(res.status).toBe(204);
  });
});
