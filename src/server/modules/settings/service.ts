// Cài đặt chung (api-specification.md mục 6.6, F-AD10): chủ dự án sửa link Google Form chung,
// fanpage, Messenger, email; xoá cache nên mọi nút "Đặt lịch" đổi theo ngay (EX-20).
// Quyền (chỉ owner) kiểm ở handler và ở trang /admin/settings. Mọi ghi qua commitWrite.
import type { SiteSettingsEditView, SiteSettingsRecord } from '../../../shared/api-types';
import type { SiteSettingsUpdateInput } from '../../../shared/schemas/site-settings';
import type { SiteSettings } from '../../../shared/views';
import type { Database } from '../../db/client';
import { ApiError } from '../../lib/errors';
import { assertFresh, commitWrite, nowIso, type AdminContext } from '../../lib/write';
import { lastSaved } from '../audit/repository';
import { getSiteSettings, updateSiteSettingsStatement } from './repository';

// Dạng trả về (snake_case); cũng là ảnh chụp ghi vào audit_log.
function toSiteSettingsRecord(s: SiteSettings): SiteSettingsRecord {
  return {
    booking_form_url: s.bookingFormUrl,
    fanpage_url: s.fanpageUrl,
    messenger_url: s.messengerUrl,
    contact_email: s.contactEmail,
    updated_at: s.updatedAt,
  };
}

export async function updateSiteSettings(
  ctx: AdminContext,
  input: SiteSettingsUpdateInput,
): Promise<SiteSettingsRecord> {
  const current = await getSiteSettings(ctx.db);
  assertFresh(current.updatedAt, input.expected_updated_at);
  const now = nowIso(ctx.now());
  const record = toSiteSettingsRecord({
    bookingFormUrl: input.booking_form_url,
    fanpageUrl: input.fanpage_url,
    messengerUrl: input.messenger_url,
    contactEmail: input.contact_email,
    updatedAt: now,
  });
  await commitWrite(
    ctx,
    [updateSiteSettingsStatement(ctx.db, input, now)],
    {
      action: 'update',
      entityType: 'site_settings',
      entityId: '1',
      before: toSiteSettingsRecord(current),
      after: record,
    },
    { guard: { index: 0, error: new ApiError(409, 'STALE_WRITE') } },
  );
  return record;
}

// --- Đọc cho trang quản trị ---

/**
 * Dữ liệu ban đầu của form Cài đặt chung (PG-22): bản ghi và lần lưu cuối. Nơi gọi đã kiểm quyền
 * (chỉ owner); Reader không bao giờ tới đây.
 */
export async function getSiteSettingsForEdit(db: Database): Promise<SiteSettingsEditView> {
  const [settings, saved] = await Promise.all([
    getSiteSettings(db),
    lastSaved(db, 'site_settings', '1'),
  ]);
  return { record: toSiteSettingsRecord(settings), last_saved: saved };
}
