// Ngữ cảnh ghi cho route quản trị. Chỗ duy nhất gọi `cache.purge` của Workers Cache (TD-15).
// Khuôn route (M4): locals.user → assertCan → createAdminContext → readJson → service.
// Route lấy `exec` từ `locals.cfContext` (adapter @astrojs/cloudflare).
import type { AppConfig } from '../../config/config';
import type { Database } from '../db/client';
import type { PurgeFn } from './cache';
import { log } from './logger';
import type { AdminContext, AuditActor } from './write';

let warnedNoCache = false;

// Workers Cache chưa bật hoặc adapter không đưa `cache` (AR-03): bỏ qua, warn một lần mỗi isolate.
const noopPurge: PurgeFn = async () => {
  if (warnedNoCache) return;
  warnedNoCache = true;
  log('warn', 'cache_purge_unavailable', { reason: 'ExecutionContext.cache is missing' });
};

function cachePurge(cache: CacheContext): PurgeFn {
  return async (tags) => {
    const result = await cache.purge({ tags });
    if (!result.success) {
      const detail = result.errors.map((e) => `${e.code}: ${e.message}`).join('; ');
      throw new Error(`cache purge failed: ${detail}`);
    }
  };
}

export function createAdminContext(args: {
  db: Database;
  cfg: AppConfig;
  user: AuditActor;
  exec: ExecutionContext;
}): AdminContext {
  const { db, cfg, user, exec } = args;
  return {
    db,
    cfg,
    user,
    now: () => new Date(),
    waitUntil: (p) => exec.waitUntil(p),
    purge: exec.cache ? cachePurge(exec.cache) : noopPurge,
  };
}
