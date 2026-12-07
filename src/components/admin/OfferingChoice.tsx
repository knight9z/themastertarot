// Reader nhận gói (PG-14 khối 6, CMP-62, VAL-20, EX-10): mỗi Reader một ô theo thứ tự Reader, dòng phụ
// là dòng chảy; hồ sơ đang ẩn có cảnh báo nhẹ. Bỏ chọn giữ dòng offering với `is_active = false`
// (`toggleOffering`). `ReaderNote` là ghi chú ở khối Hiển thị: Reader nào hiện ở trang gói, hoặc cảnh
// báo "Sắp ra mắt" khi không có Reader đang hiện nào (không chặn lưu). Chưa có hồ sơ Reader nào thì khối
// trống mang id của trường và nhận focus, để link "Chọn Reader" và lỗi `offerings` vẫn có chỗ đến.
import { t, ta } from '../../i18n/t';
import type { PackageReaderChoice } from '../../shared/admin-views';
import AdminEmptyState from './AdminEmptyState';
import ChoiceList from './ChoiceList';
import { describedBy, FieldErrorText, fieldIds, jumpToField } from './FieldParts';
import { fieldId } from './lib/form-state';
import {
  selectedReaderIds,
  shownReaderNames,
  toggleOffering,
  type OfferingValue,
} from './lib/package-form';

const PATH = 'offerings';

interface OfferingChoiceProps {
  readers: readonly PackageReaderChoice[];
  offerings: readonly OfferingValue[];
  onChange: (offerings: OfferingValue[]) => void;
  error?: string | undefined;
}

export default function OfferingChoice({
  readers,
  offerings,
  onChange,
  error,
}: OfferingChoiceProps) {
  if (readers.length === 0) {
    const ids = fieldIds(PATH);
    return (
      <div
        id={ids.id}
        tabIndex={-1}
        role="group"
        aria-label={ta('package.field.offerings')}
        aria-describedby={describedBy(error && ids.err)}
      >
        <AdminEmptyState variant="inline" text={ta('package.field.offerings.empty')} />
        <FieldErrorText id={ids.err} error={error} />
      </div>
    );
  }
  const selected = selectedReaderIds(offerings);
  return (
    <ChoiceList
      path={PATH}
      type="checkbox"
      legend={ta('package.field.offerings')}
      hint={ta('package.field.offerings.hint')}
      options={readers.map((r) => ({
        value: r.id,
        label: r.name,
        sub: r.sub,
        ...(!r.isActive && { warn: ta('package.offering.hidden') }),
      }))}
      selected={selected}
      error={error}
      onChange={(next) => {
        const chosen = new Set(next);
        // Một lần bấm đổi đúng một ô: tìm ô vừa đổi rồi bật/tắt dòng offering tương ứng.
        const changed = readers.find((r) => chosen.has(r.id) !== selected.includes(r.id));
        if (changed) onChange(toggleOffering(offerings, changed.id, chosen.has(changed.id)));
      }}
    />
  );
}

/** Ghi chú ở khối Hiển thị trên website (PG-14 khối 1). */
export function ReaderNote({
  readers,
  offerings,
}: {
  readers: readonly PackageReaderChoice[];
  offerings: readonly OfferingValue[];
}) {
  const names = shownReaderNames(offerings, readers);
  if (names.length > 0) {
    return (
      <p class="reader-note">
        <svg class="icon" aria-hidden="true">
          <use href="#i-info" />
        </svg>
        <span>{ta('package.readerNote.shown', { names: names.join(', ') })}</span>
      </p>
    );
  }
  return (
    <p class="reader-note" data-tone="warn">
      <svg class="icon" aria-hidden="true">
        <use href="#i-alert" />
      </svg>
      <span>
        {ta('package.readerNote.none')} <strong>{t('package.comingSoon')}</strong>{' '}
        {ta('package.readerNote.noneTail')}{' '}
        <a class="link" href={`#${fieldId(PATH)}`} onClick={(e) => jumpToField(PATH, e)}>
          {ta('package.readerNote.choose')}
        </a>
      </span>
    </p>
  );
}
