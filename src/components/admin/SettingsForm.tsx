// Form Cài đặt chung (PG-22, F-AD10): EntityForm với ba khối "Đặt lịch" (link Google Form chung, bắt
// buộc, UrlField có Mở thử, cảnh báo đổi link là đổi mọi nút Đặt lịch), "Fanpage và Messenger" và
// "Email liên hệ" (không bắt buộc, để trống thì website ẩn). Chỉ trang của chủ dự án render island
// này (trang kiểm `can()`); dữ liệu ban đầu render phía server, lưu qua `PUT /api/admin/site-settings`.
// Lưu xong: thông báo thành công luôn có "Mở thử link form" (link đã lưu, tab mới; PG-22). Link form
// vừa đổi (bookingLinkChanged) thì thêm lời nhắc thử lại các nút Đặt lịch và tự sửa danh sách Reader,
// gói trong Google Form (EX-20, TR-02), trong vùng status luôn có trong trang để trình đọc màn hình
// đọc lên, không lấy focus.
import { useState } from 'preact/hooks';
import { localizedPath } from '../../i18n/routes';
import { ta } from '../../i18n/t';
import type { SiteSettingsRecord } from '../../shared/api-types';
import EntityForm from './EntityForm';
import FormNotice from './FormNotice';
import FormPanel from './FormPanel';
import TextField from './TextField';
import UrlField from './UrlField';
import { saveSingleton } from './lib/entity-save';
import type { FieldMeta } from './lib/form-state';
import {
  bookingLinkChanged,
  settingsFormSchema,
  settingsFormState,
  settingsRequestBody,
  type SettingsFormState,
} from './lib/settings-form';
import { useEntityForm } from './lib/use-entity-form';

const SETTINGS_API = '/api/admin/site-settings';

interface SettingsFormProps {
  /** Bản ghi hiện tại; không có `last_saved` (email người lưu không gửi xuống trình duyệt). */
  initial: { record: SiteSettingsRecord };
}

function fieldMeta(): FieldMeta[] {
  return [
    { path: 'booking_form_url', label: ta('settings.field.booking'), copy: true },
    { path: 'fanpage_url', label: ta('settings.field.fanpage'), copy: true },
    { path: 'messenger_url', label: ta('settings.field.messenger'), copy: true },
    { path: 'contact_email', label: ta('settings.field.email'), copy: true },
  ];
}

/** "Mở thử link form": mở link Google Form đã lưu ở tab mới. */
function TryBookingLink({ href }: { href: string }) {
  return (
    <a class="btn btn-outline btn-sm" href={href} target="_blank" rel="noopener">
      <svg class="icon" aria-hidden="true">
        <use href="#i-external" />
      </svg>
      {ta('settings.saved.tryLink')}
      <span class="sr-only"> {ta('admin.newTab')}</span>
    </a>
  );
}

export default function SettingsForm({ initial }: SettingsFormProps) {
  // Link form vừa lưu khi nó khác link trước đó; `null` khi lần lưu gần nhất không đổi link form.
  const [changedBooking, setChangedBooking] = useState<string | null>(null);
  const form = useEntityForm<SettingsFormState>({
    initial: settingsFormState(initial.record),
    schema: settingsFormSchema(),
    save: async (value) => {
      const prev = form.state.baseline.booking_form_url;
      setChangedBooking(null);
      const result = await saveSingleton<SiteSettingsRecord>(
        SETTINGS_API,
        settingsRequestBody(value),
      );
      if (!result.ok) return result;
      const saved = result.data.booking_form_url;
      setChangedBooking(bookingLinkChanged(prev, saved) ? saved : null);
      return { ok: true, data: settingsFormState(result.data) };
    },
  });

  const { value, baseline, status } = form.state;
  const saving = status === 'saving';
  const err = form.fieldError;
  const reminder = status === 'saved' && changedBooking !== null;

  return (
    <EntityForm
      form={form}
      fields={fieldMeta()}
      viewHref={localizedPath('home', 'vi')}
      savedNotice={{ actions: <TryBookingLink href={baseline.booking_form_url} /> }}
    >
      {/* Vùng status gắn sẵn khi trống (`.saved-reminder:empty`, admin.css): lời nhắc được đọc lên. */}
      <div class="saved-reminder" role="status">
        {reminder && (
          <FormNotice tone="info" title={ta('settings.saved.bookingTitle')}>
            <p>{ta('settings.saved.bookingTry')}</p>
            <p>{ta('settings.saved.bookingForm')}</p>
          </FormNotice>
        )}
      </div>
      <FormPanel title={ta('settings.booking.section')} desc={ta('settings.booking.desc')}>
        <UrlField
          path="booking_form_url"
          label={ta('settings.field.booking')}
          value={value.booking_form_url}
          onInput={(text) => form.set('booking_form_url', text)}
          required
          saving={saving}
          hint={ta('settings.field.booking.hint')}
          error={err('booking_form_url')}
        />
        {/* Cảnh báo cố định (CMP-61): không dùng FormNotice tone warn vì nó lấy focus khi mở trang. */}
        <div class="notice notice--warn">
          <svg class="icon" aria-hidden="true">
            <use href="#i-alert" />
          </svg>
          <div class="notice-body">
            <p>{ta('settings.booking.warnAll')}</p>
            <p>{ta('settings.booking.warnForm')}</p>
          </div>
        </div>
      </FormPanel>
      <FormPanel title={ta('settings.social.section')} desc={ta('settings.social.desc')}>
        <UrlField
          path="fanpage_url"
          label={ta('settings.field.fanpage')}
          value={value.fanpage_url}
          onInput={(text) => form.set('fanpage_url', text)}
          required={false}
          saving={saving}
          hint={ta('settings.field.fanpage.hint')}
          error={err('fanpage_url')}
        />
        <UrlField
          path="messenger_url"
          label={ta('settings.field.messenger')}
          value={value.messenger_url}
          onInput={(text) => form.set('messenger_url', text)}
          required={false}
          saving={saving}
          hint={ta('settings.field.messenger.hint')}
          error={err('messenger_url')}
        />
      </FormPanel>
      <FormPanel title={ta('settings.email.section')}>
        <TextField
          path="contact_email"
          type="email"
          code
          optional
          label={ta('settings.field.email')}
          value={value.contact_email}
          onInput={(text) => form.set('contact_email', text)}
          hint={ta('settings.field.email.hint')}
          error={err('contact_email')}
        />
      </FormPanel>
    </EntityForm>
  );
}
