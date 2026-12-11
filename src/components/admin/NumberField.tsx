// Ô số nguyên có đơn vị phía sau (CMP-59): giá ("đ", qua MoneyField), số câu hỏi ("câu hỏi").
// Nhập dạng chữ (không `type="number"`), nhận dấu chấm, phẩy, khoảng trắng ngăn nghìn; rời ô thì
// định dạng lại. Chữ không hợp lệ (vd. "99k", 0) giữ nguyên trong ô, báo lỗi ngay dưới ô, ẩn dòng
// xem trước và đưa `NaN` lên form để schema chặn lưu.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import { describedBy, FieldErrorText, FieldHint, fieldIds, OptionalMark } from './FieldParts';

/** Số nguyên ≥ `min` viết liền hoặc nhóm ba chữ số (99000, 99.000, 99,000, 1 200 000). */
const WHOLE = /^(?:\d+|\d{1,3}(?:[.,\s]\d{3})+)$/;

/** Chữ trong ô → số; trống là `null` (website ẩn dòng hoặc hiện "Liên hệ"). */
export function parseWholeNumber(
  text: string,
  min: number,
): { value: number | null; invalid: boolean } {
  const trimmed = text.trim();
  if (trimmed === '') return { value: null, invalid: false };
  if (!WHOLE.test(trimmed)) return { value: null, invalid: true };
  const value = Number(trimmed.replace(/[.,\s]/g, ''));
  return Number.isSafeInteger(value) && value >= min
    ? { value, invalid: false }
    : { value: null, invalid: true };
}

/** Chữ trong ô → giá trị đưa lên form: số, `null` (trống), `NaN` (chữ sai, để schema chặn lưu). */
export function numberFromText(text: string, min: number): number | null {
  const p = parseWholeNumber(text, min);
  return p.invalid ? Number.NaN : p.value;
}

/** Chữ hiển thị trong ô cho một giá trị của form (`NaN` = đang có chữ sai, giữ nguyên ô). */
export function textOfNumber(value: number | null, format: (n: number) => string = String): string {
  return value === null || Number.isNaN(value) ? '' : format(value);
}

export interface NumberFieldProps {
  path: string;
  label: string;
  /** `null` = trống; `NaN` = chữ trong ô chưa hợp lệ. */
  value: number | null;
  onChange: (value: number | null) => void;
  /** Đơn vị sau ô: "đ", "câu hỏi". */
  unit: string;
  /** Nhỏ nhất (mặc định 1: 0 không hợp lệ cho giá và số câu hỏi). */
  min?: number;
  /** Cách viết số trong ô sau khi rời ô (vd. 99.000). */
  format?: (n: number) => string;
  /** Câu lỗi khi chữ không phải số hợp lệ. */
  invalidMessage?: string;
  /**
   * Nội dung sau "Website hiện:" theo giá trị hợp lệ (đúng câu chữ trang công khai, phần chính bọc
   * `<strong>`); `null` thì không có dòng xem trước.
   */
  preview?: (value: number | null) => ComponentChildren;
  hint?: string;
  error?: string | undefined;
  optional?: boolean;
}

export default function NumberField({
  path,
  label,
  value,
  onChange,
  unit,
  min = 1,
  format = String,
  invalidMessage,
  preview,
  hint,
  error,
  optional,
}: NumberFieldProps) {
  const ids = fieldIds(path);
  const [text, setText] = useState(() => textOfNumber(value, format));
  const parsed = parseWholeNumber(text, min);

  // Giá trị đổi từ ngoài (tải lại, lưu xong): đồng bộ lại chữ trong ô.
  useEffect(() => {
    const same = parsed.invalid ? Number.isNaN(value) : parsed.value === value;
    if (!same) setText(textOfNumber(value, format));
    // Chỉ theo `value`: chữ người dùng đang gõ không bị ghi đè.
  }, [value]);

  const shownError = parsed.invalid ? (invalidMessage ?? ta('number.invalid')) : error;
  const previewContent = !parsed.invalid && preview ? preview(parsed.value) : null;
  const hasPreview = previewContent !== null && previewContent !== undefined;

  return (
    <div class="field">
      <label class="label" for={ids.id}>
        {label}
        {optional && <OptionalMark />}
      </label>
      <div class="prefix-input affix-short">
        <input
          class="input num"
          id={ids.id}
          name={path}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          aria-invalid={shownError ? 'true' : undefined}
          aria-describedby={describedBy(
            shownError && ids.err,
            hint && ids.hint,
            hasPreview && ids.preview,
          )}
          onInput={(e) => {
            const next = (e.currentTarget as HTMLInputElement).value;
            setText(next);
            onChange(numberFromText(next, min));
          }}
          onBlur={() => {
            if (!parsed.invalid && parsed.value !== null) setText(format(parsed.value));
          }}
        />
        <span class="prefix prefix--end" aria-hidden="true">
          {unit}
        </span>
      </div>
      <FieldErrorText id={ids.err} error={shownError} />
      <FieldHint id={ids.hint} hint={hint} />
      {hasPreview && (
        <p class="preview" id={ids.preview}>
          {ta('field.previewLead')} {previewContent}
        </p>
      )}
    </div>
  );
}
