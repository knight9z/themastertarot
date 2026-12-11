// Danh sách checkbox hoặc radio dạng hàng cao 56 px (CMP-62): công cụ, audio kết nối, kết quả nhận
// được, Reader nhận gói. Lỗi đặt ở cả nhóm (`fieldset` + dòng lỗi).
import type { ComponentChildren } from 'preact';
import {
  describedBy,
  FieldErrorText,
  FieldHint,
  fieldIds,
  hasContent,
  OptionalMark,
} from './FieldParts';

export type ChoiceOption = {
  value: string;
  label: string;
  /** Dòng phụ, vd. "3 ảnh bộ bài", dòng chảy của Reader. */
  sub?: ComponentChildren;
  /** Cảnh báo nhẹ dưới mục, vd. "Hồ sơ đang ẩn nên chưa hiện ở trang gói". */
  warn?: string;
  disabled?: boolean;
};

interface ChoiceListProps {
  path: string;
  legend: string;
  type: 'checkbox' | 'radio';
  options: readonly ChoiceOption[];
  /** Giá trị đang chọn; radio có nhiều nhất một phần tử. */
  selected: readonly string[];
  /** Danh sách mới theo thứ tự của `options` (radio: đúng một phần tử). */
  onChange: (selected: string[]) => void;
  /** Gợi ý dưới tên nhóm; có thể kèm link (vd. CatalogLink), vẫn nằm trong `aria-describedby`. */
  hint?: ComponentChildren;
  error?: string | undefined;
  optional?: boolean;
}

export default function ChoiceList({
  path,
  legend,
  type,
  options,
  selected,
  onChange,
  hint,
  error,
  optional,
}: ChoiceListProps) {
  const ids = fieldIds(path);
  const toggle = (value: string, checked: boolean) => {
    if (type === 'radio') {
      onChange([value]);
      return;
    }
    const next = new Set(selected);
    if (checked) next.add(value);
    else next.delete(value);
    onChange(options.map((o) => o.value).filter((v) => next.has(v)));
  };

  return (
    <fieldset
      class="field"
      id={ids.id}
      tabIndex={-1}
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={describedBy(error && ids.err, hasContent(hint) && ids.hint)}
    >
      <legend class="label">
        {legend}
        {optional && <OptionalMark />}
      </legend>
      <FieldHint id={ids.hint} hint={hint} />
      <div class="choice-list">
        {options.map((option, i) => {
          const id = `${ids.id}-${i}`;
          return (
            <label class="choice" for={id} key={option.value}>
              <input
                type={type}
                id={id}
                name={path}
                value={option.value}
                checked={selected.includes(option.value)}
                disabled={option.disabled}
                onChange={(e) =>
                  toggle(option.value, (e.currentTarget as HTMLInputElement).checked)
                }
              />
              <span class="choice-text">
                <span>{option.label}</span>
                {option.sub && <small>{option.sub}</small>}
                {option.warn && <small class="warn">{option.warn}</small>}
              </span>
            </label>
          );
        })}
      </div>
      <FieldErrorText id={ids.err} error={error} />
    </fieldset>
  );
}
