import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { siteSettings } from '../../src/server/db/schema';
import {
  getSiteSettings,
  siteSettingsQuery,
  toSiteSettings,
} from '../../src/server/modules/settings/repository';
import { db, setSettings } from './fixtures';

const SEED = {
  bookingFormUrl: 'https://forms.gle/placeholder',
  fanpageUrl: null,
  messengerUrl: null,
  contactEmail: null,
};

describe('đọc cài đặt chung', () => {
  beforeEach(async () => {
    await setSettings(SEED);
  });

  it('đọc dòng seed', async () => {
    const s = await getSiteSettings(db());
    expect(s).toMatchObject(SEED);
    expect(typeof s.updatedAt).toBe('string');
  });

  it('thấy giá trị mới sau setSettings', async () => {
    await setSettings({ bookingFormUrl: 'https://forms.gle/test', contactEmail: 'a@b.vn' });
    const s = await getSiteSettings(db());
    expect(s.bookingFormUrl).toBe('https://forms.gle/test');
    expect(s.contactEmail).toBe('a@b.vn');
  });

  it('đọc được fanpage và Messenger khác NULL', async () => {
    const links = {
      fanpageUrl: 'https://www.facebook.com/masterstarot',
      messengerUrl: 'https://m.me/masterstarot',
    };
    await setSettings(links);
    expect(await getSiteSettings(db())).toMatchObject({ ...SEED, ...links });
  });

  it('setSettings đổi updated_at (kể cả patch rỗng) như một lần sửa thật', async () => {
    const OLD = '2000-01-01T00:00:00.000Z';
    await db().update(siteSettings).set({ updatedAt: OLD }).where(eq(siteSettings.id, 1));
    await setSettings({});
    const s = await getSiteSettings(db());
    expect(s.updatedAt).not.toBe(OLD);
    expect(s.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(s).toMatchObject(SEED);
  });

  it('siteSettingsQuery gộp được vào batch', async () => {
    const [rows] = await db().batch([siteSettingsQuery(db())]);
    expect(toSiteSettings(rows).bookingFormUrl).toBe(SEED.bookingFormUrl);
  });

  it('toSiteSettings([]) ném lỗi', () => {
    expect(() => toSiteSettings([])).toThrow();
  });
});
