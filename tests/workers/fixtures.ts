// Fixture dùng chung cho test trong workerd. Task sau bổ sung vào file này.
import { env } from 'cloudflare:workers';
import type { AppConfig } from '../../src/config/config';
import { eq } from 'drizzle-orm';
import { createDb, type Database } from '../../src/server/db/client';
import { siteSettings } from '../../src/server/db/schema';
import type { SiteLinks } from '../../src/server/modules/settings/repository';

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

/** Ghi đè các trường cài đặt chung của dòng duy nhất (id = 1). */
export async function setSettings(patch: Partial<SiteLinks>): Promise<void> {
  await db().update(siteSettings).set(patch).where(eq(siteSettings.id, 1));
}

export function setBookingFormUrl(url: string): Promise<void> {
  return setSettings({ bookingFormUrl: url });
}
