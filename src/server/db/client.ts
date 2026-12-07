import { env } from 'cloudflare:workers';
import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1';
import * as schema from './schema';

export type Database = DrizzleD1Database<typeof schema>;

/** Bọc một binding D1 bằng Drizzle (test truyền `env.DB` của mình vào đây). */
export function createDb(d1: D1Database): Database {
  return drizzle(d1, { schema });
}

/** Kết nối tới binding `DB` của Worker. Chỉ route và file này được đọc `cloudflare:workers`. */
export function getDb(): Database {
  return createDb(env.DB);
}
