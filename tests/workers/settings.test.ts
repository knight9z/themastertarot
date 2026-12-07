import { beforeEach, describe, expect, it } from 'vitest';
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

  it('siteSettingsQuery gộp được vào batch', async () => {
    const [rows] = await db().batch([siteSettingsQuery(db())]);
    expect(toSiteSettings(rows).bookingFormUrl).toBe(SEED.bookingFormUrl);
  });

  it('toSiteSettings([]) ném lỗi', () => {
    expect(() => toSiteSettings([])).toThrow();
  });
});
