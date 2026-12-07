// Fixture dùng chung cho test trong workerd. Task sau bổ sung vào file này.
import { env } from 'cloudflare:workers';
import type { AppConfig } from '../../src/config/config';
import { eq } from 'drizzle-orm';
import { createDb, type Database } from '../../src/server/db/client';
import { adminUsers, blessings, siteSettings } from '../../src/server/db/schema';
import type { SiteLinks } from '../../src/server/modules/settings/repository';
import type { AdminUser } from '../../src/shared/api-types';
import type { AdminRole } from '../../src/shared/enums';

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

/** Thêm một người dùng quản trị; mọi test cần `admin_users` dùng fixture này. */
export async function addAdminUser(input: {
  email: string;
  displayName?: string;
  role: AdminRole;
  readerId?: string | null;
  isActive?: boolean;
}): Promise<AdminUser> {
  const [row] = await db()
    .insert(adminUsers)
    .values({
      email: input.email,
      displayName: input.displayName ?? input.email.split('@')[0] ?? input.email,
      role: input.role,
      readerId: input.readerId ?? null,
      isActive: input.isActive ?? true,
    })
    .returning();
  if (!row) throw new Error('Không thêm được admin_users');
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    role: row.role,
    readerId: row.readerId,
  };
}

/** Thêm thông điệp vũ trụ (mặc định đang bật, chỉ có bản `vi`); trả id theo thứ tự đầu vào. */
export async function addBlessings(
  items: { text: string; isActive?: boolean }[],
): Promise<number[]> {
  // Thêm lần lượt: thứ tự dòng của RETURNING nhiều dòng không được SQLite bảo đảm.
  const ids: number[] = [];
  for (const item of items) {
    const [row] = await db()
      .insert(blessings)
      .values({ text: { vi: item.text }, isActive: item.isActive ?? true })
      .returning({ id: blessings.id });
    if (!row) throw new Error('Không thêm được blessings');
    ids.push(row.id);
  }
  return ids;
}
