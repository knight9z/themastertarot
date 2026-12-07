// Dữ liệu trang Cài đặt chung quản trị (PG-22, F-AD10): loader mỏng ghép getSiteSettingsForEdit của
// module settings (T4.13); không có SQL riêng. Trang chỉ gọi loader sau khi
// can(user, 'update', 'site_settings') cho phép: tài khoản Reader thấy thẻ chặn và không đọc
// site_settings. Island chỉ nhận `record`; "Lưu lần cuối" render ở server.
import type { SettingsPageView } from '../../shared/admin-views';
import { toLastSavedView } from '../../shared/last-saved';
import type { Database } from '../db/client';
import { getSiteSettingsForEdit } from '../modules/settings/service';

export async function loadSettingsPage(db: Database): Promise<SettingsPageView> {
  const { record, last_saved } = await getSiteSettingsForEdit(db);
  return { record, lastSaved: toLastSavedView(last_saved) };
}
