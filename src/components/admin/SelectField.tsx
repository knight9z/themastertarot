// Chọn một giá trị trong danh sách (CMP-58): select của hệ điều hành, chevron vẽ bằng icon, dòng xem
// trước "Website hiện: ..." khi cần.
import type { ComponentChildren } from 'preact';
import { describedBy, FieldErrorText, fieldIds, OptionalMark } from './FieldParts';

interface SelectFieldProps {
  path: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  /** Dòng đầu giá trị rỗng, vd. "Chọn dòng chảy". */
  placeholder?: string;
  hint?: string;
  error?: string | undefined;
  /** Nội dung dòng xem trước (sau "Website hiện:" nếu màn hình muốn). */
  preview?: ComponentChildren;
  optional?: boolean;
}

export default function SelectField({
  path,
  label,
  value,
  onChange,
  options,
  placeholder,
  hint,
  error,
  preview,
  optional,
}: SelectFieldProps) {
  const ids = fieldIds(path);
  const hasPreview = preview !== undefined && preview !== null && preview !== false;
  return (
    <div class="field">
      <label class="label" for={ids.id}>
        {label}
        {optional && <OptionalMark />}
      </label>
      <div class="select-wrap">
        <select
          class="select"
          id={ids.id}
          name={path}
          value={value}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy(
            error && ids.err,
            hint && ids.hint,
            hasPreview && ids.preview,
          )}
          onChange={(e) => onChange((e.currentTarget as HTMLSelectElement).value)}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value} selected={option.value === value}>
              {option.label}
            </option>
          ))}
        </select>
        <svg class="icon" aria-hidden="true">
          <use href="#i-chevron-down" />
        </svg>
      </div>
      <FieldErrorText id={ids.err} error={error} />
      {hint && (
        <p class="hint" id={ids.hint}>
          {hint}
        </p>
      )}
      {hasPreview && (
        <p class="preview" id={ids.preview}>
          {preview}
        </p>
      )}
    </div>
  );
}
