// createAdminContext: chỗ duy nhất nối exec.cache.purge thành PurgeFn (TD-15, F21, AR-03).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '../../src/config/config';
import type { Database } from '../../src/server/db/client';

const cfg: AppConfig = {
  siteName: 'The Masters Tarot',
  mediaBaseUrl: 'https://media.example.test',
  blessingMode: 'per_visitor',
  accessTeamDomain: null,
  accessAud: null,
  devAdminEmail: null,
};
const database = {} as Database;
const user = { email: 'meo@example.vn' };

// Mỗi ca nạp module mới để cờ "đã warn" cấp module bắt đầu lại.
async function load() {
  vi.resetModules();
  return import('../../src/server/lib/admin-context');
}

function fakeExec(cache?: Pick<CacheContext, 'purge'>) {
  const waitUntil = vi.fn<(p: Promise<unknown>) => void>(() => {});
  const exec = { waitUntil, ...(cache ? { cache } : {}) } as unknown as ExecutionContext;
  return { exec, waitUntil };
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createAdminContext', () => {
  it('nối exec.cache.purge với đúng { tags }', async () => {
    const { createAdminContext } = await load();
    const purge = vi.fn<CacheContext['purge']>(async () => ({ success: true, errors: [] }));
    const { exec } = fakeExec({ purge });

    const ctx = createAdminContext({ db: database, cfg, user, exec });
    await ctx.purge(['site-html']);

    expect(purge).toHaveBeenCalledWith({ tags: ['site-html'] });
    expect(warn).not.toHaveBeenCalled();
  });

  it('cache.purge trả success: false thì PurgeFn ném lỗi để được thử lại', async () => {
    const { createAdminContext } = await load();
    const purge = vi.fn<CacheContext['purge']>(async () => ({
      success: false,
      errors: [{ code: 429, message: 'rate limited' }],
    }));
    const { exec } = fakeExec({ purge });

    const ctx = createAdminContext({ db: database, cfg, user, exec });

    await expect(ctx.purge(['site-html'])).rejects.toThrow(/429: rate limited/);
  });

  it('chuyển db, cfg, user; waitUntil gọi exec.waitUntil; now trả thời điểm hiện tại', async () => {
    const { createAdminContext } = await load();
    const { exec, waitUntil } = fakeExec({
      purge: async () => ({ success: true, errors: [] }),
    });

    const ctx = createAdminContext({ db: database, cfg, user, exec });
    const p = Promise.resolve();
    ctx.waitUntil(p);

    expect(ctx.db).toBe(database);
    expect(ctx.cfg).toBe(cfg);
    expect(ctx.user).toBe(user);
    expect(waitUntil).toHaveBeenCalledWith(p);
    expect(Math.abs(ctx.now().getTime() - Date.now())).toBeLessThan(1000);
  });

  it('exec không có cache: purge là hàm rỗng, cả isolate chỉ một warn', async () => {
    const { createAdminContext } = await load();

    const first = createAdminContext({ db: database, cfg, user, exec: fakeExec().exec });
    await expect(first.purge(['site-html'])).resolves.toBeUndefined();
    await first.purge(['site-html']);
    const second = createAdminContext({ db: database, cfg, user, exec: fakeExec().exec });
    await second.purge(['site-html']);

    expect(second.purge).toBe(first.purge);
    expect(warn).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String(warn.mock.calls[0]?.[0])) as Record<string, unknown>;
    expect(line).toMatchObject({ level: 'warn', msg: 'cache_purge_unavailable' });
  });
});
