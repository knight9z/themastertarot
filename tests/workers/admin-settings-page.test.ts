// Dữ liệu trang Cài đặt chung quản trị (T5.17; PG-22, F-AD10): loader mỏng ghép
// getSiteSettingsForEdit của module settings (T4.13), không có SQL riêng. Trang chỉ gọi loader khi
// can(user, 'update', 'site_settings') cho phép (Reader thấy thẻ chặn, không đọc site_settings);
// phần trang trên Worker đã build kiểm ở tests/flows/admin-settings.test.ts.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadSettingsPage } from '../../src/server/admin/settings';
import type { AdminContext } from '../../src/server/lib/write';
import { can } from '../../src/server/modules/auth/can';
import { updateSiteSettings } from '../../src/server/modules/settings/service';
import type { AdminUser } from '../../src/shared/api-types';
import { addAdminUser, db, setSettings, snapshotDb, testCfg } from './fixtures';

const OWNER: AdminUser = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ dự án',
  role: 'owner',
  readerId: null,
};
const MEO: AdminUser = {
  ...OWNER,
  id: 2,
  email: 'meo@example.vn',
  role: 'reader',
  readerId: 'meo',
};

const ctx = (): AdminContext => ({
  db: db(),
  cfg: testCfg,
  user: { email: OWNER.email },
  now: () => new Date('2026-12-08T03:00:00.000Z'),
  waitUntil: () => {},
  purge: async () => {},
});

let restore: () => Promise<void>;
beforeAll(async () => {
  restore = await snapshotDb();
});
beforeEach(async () => {
  await restore();
  await setSettings({
    bookingFormUrl: 'https://forms.gle/abc',
    fanpageUrl: 'https://www.facebook.com/themasterstarot',
    messengerUrl: null,
    contactEmail: 'lienhe@example.vn',
  });
});

describe('quyền trang /admin/settings (F-AD10)', () => {
  it('chỉ owner sửa được cài đặt chung; Reader thì không (trang hiện thẻ chặn)', () => {
    expect(can(OWNER, 'update', 'site_settings')).toBe(true);
    expect(can(MEO, 'update', 'site_settings')).toBe(false);
  });
});

describe('loadSettingsPage (PG-22)', () => {
  it('4 trường với giá trị hiện tại và updated_at (cho expected_updated_at); chưa có nhật ký thì không có dòng lưu cuối', async () => {
    const view = await loadSettingsPage(db());
    expect(view.record).toEqual({
      booking_form_url: 'https://forms.gle/abc',
      fanpage_url: 'https://www.facebook.com/themasterstarot',
      messenger_url: null,
      contact_email: 'lienhe@example.vn',
      updated_at: expect.any(String),
    });
    expect(view.lastSaved).toBeNull();
    // Props của island chỉ có bản ghi: không có `last_saved` hay email người lưu.
    expect(Object.keys(view.record).sort()).toEqual([
      'booking_form_url',
      'contact_email',
      'fanpage_url',
      'messenger_url',
      'updated_at',
    ]);
  });

  it('sau khi owner lưu: giá trị mới, "Lưu lần cuối" theo giờ Việt Nam bởi tên hiển thị', async () => {
    await addAdminUser({ email: OWNER.email, displayName: 'Chủ dự án', role: 'owner' });
    const before = await loadSettingsPage(db());
    await updateSiteSettings(ctx(), {
      booking_form_url: 'https://forms.gle/new',
      fanpage_url: null,
      messenger_url: 'https://m.me/themasterstarot',
      contact_email: null,
      expected_updated_at: before.record.updated_at,
    });
    const view = await loadSettingsPage(db());
    expect(view.record).toMatchObject({
      booking_form_url: 'https://forms.gle/new',
      fanpage_url: null,
      messenger_url: 'https://m.me/themasterstarot',
      contact_email: null,
      updated_at: '2026-12-08T03:00:00.000Z',
    });
    expect(view.lastSaved).toEqual({ at: '08/12/2026 10:00', by: 'Chủ dự án' });
  });
});
