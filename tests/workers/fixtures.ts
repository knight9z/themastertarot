// Fixture dùng chung cho test trong workerd. Task sau bổ sung vào file này.
import { env } from 'cloudflare:workers';
import type { AppConfig } from '../../src/config/config';
import { createDb, type Database } from '../../src/server/db/client';

export const testCfg: AppConfig = {
  siteName: 'The Masters Tarot',
  mediaBaseUrl: 'https://media.example.test',
  blessingMode: 'per_visitor',
  accessTeamDomain: null,
  accessAud: null,
  devAdminEmail: null,
};

/** Drizzle trên binding D1 của project test. */
export function db(): Database {
  return createDb(env.DB);
}
