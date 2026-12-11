// Kết quả nhận được của gói (PG-14 khối 4, CMP-62, Q-C05): ChoiceList checkbox, nhãn trùng nhãn ở
// trang gói công khai ("File ghi âm MP3", "Tài liệu PDF"…). Cần ít nhất một mục để gói hiện
// (`packages_active_complete`); lỗi đặt ở cả nhóm, path `deliverables`.
import { t, ta } from '../../i18n/t';
import { DELIVERABLES, type Deliverable } from '../../shared/enums';
import ChoiceList from './ChoiceList';

interface DeliverablesChoiceProps {
  selected: readonly Deliverable[];
  onChange: (selected: Deliverable[]) => void;
  error?: string | undefined;
}

const isDeliverable = (value: string): value is Deliverable =>
  (DELIVERABLES as readonly string[]).includes(value);

export default function DeliverablesChoice({ selected, onChange, error }: DeliverablesChoiceProps) {
  return (
    <ChoiceList
      path="deliverables"
      type="checkbox"
      legend={ta('package.field.deliverables')}
      hint={ta('package.field.deliverables.hint')}
      options={DELIVERABLES.map((d) => ({ value: d, label: t(`deliverable.${d}`) }))}
      selected={selected}
      error={error}
      onChange={(values) => onChange(values.filter(isDeliverable))}
    />
  );
}
