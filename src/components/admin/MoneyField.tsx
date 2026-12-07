// Ô giá (CMP-59): NumberField đơn vị "đ", chỉ nhận chữ số, rời ô thì viết 99.000; dòng xem trước
// viết giá như trang công khai bằng `formatVnd`. Trống → `null` (website hiện "Liên hệ", EX-11).
import type { ComponentChildren } from 'preact';
import { ta } from '../../i18n/t';
import { formatVnd } from '../../shared/format';
import NumberField, { parseWholeNumber } from './NumberField';

/** Chữ trong ô giá → số đồng; `error` là câu hiện dưới ô khi không phải số hợp lệ. */
export function parseMoney(text: string): { value: number | null; error: string | null } {
  const { value, invalid } = parseWholeNumber(text, 1);
  return { value, error: invalid ? ta('money.invalid') : null };
}

/** 99000 → "99.000" (trong ô; đơn vị "đ" nằm sau ô). */
const inField = (n: number) => formatVnd(n).slice(0, -1);

interface MoneyFieldProps {
  path: string;
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  /** Dòng xem trước khi để trống (vd. "Liên hệ, kèm link nhắn qua Messenger"); không có thì ẩn. */
  emptyPreview?: ComponentChildren;
  hint?: string;
  error?: string | undefined;
  optional?: boolean;
}

export default function MoneyField({ emptyPreview, ...props }: MoneyFieldProps) {
  return (
    <NumberField
      {...props}
      unit="đ"
      min={1}
      format={inField}
      invalidMessage={ta('money.invalid')}
      preview={(v) => (v === null ? (emptyPreview ?? null) : <strong>{formatVnd(v)}</strong>)}
    />
  );
}
