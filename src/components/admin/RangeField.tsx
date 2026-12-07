// Khoảng số "Từ [3] đến [5] ngày" (CMP-60): thời gian nhận kết quả. Một dòng lỗi chung cho cả hai ô
// (trống, nhỏ hơn 1, đầu lớn hơn sau), ẩn xem trước khi lỗi.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import { describedBy, FieldErrorText, fieldIds } from './FieldParts';
import { parseWholeNumber } from './NumberField';

const valid = (n: number | null): n is number => n !== null && Number.isInteger(n) && n >= 1;

/** Lỗi chung của khoảng; `null` khi hợp lệ. */
export function rangeError(min: number | null, max: number | null): string | null {
  if (!valid(min) || !valid(max)) return ta('range.invalidEmpty');
  if (min > max) return ta('range.invalidOrder');
  return null;
}

const toText = (n: number | null) => (n === null || Number.isNaN(n) ? '' : String(n));
const toValue = (text: string) => {
  const p = parseWholeNumber(text, 0);
  return p.invalid ? Number.NaN : p.value;
};

interface RangeFieldProps {
  legend: string;
  minPath: string;
  maxPath: string;
  min: number | null;
  max: number | null;
  onChange: (min: number | null, max: number | null) => void;
  /** Đơn vị sau ô thứ hai, vd. "ngày". */
  unit: string;
  hint?: string;
  /** Lỗi từ server (cho một trong hai path). */
  error?: string | undefined;
  /** Nội dung sau "Website hiện:" khi khoảng hợp lệ. */
  preview?: (min: number, max: number) => ComponentChildren;
}

export default function RangeField({
  legend,
  minPath,
  maxPath,
  min,
  max,
  onChange,
  unit,
  hint,
  error,
  preview,
}: RangeFieldProps) {
  const minIds = fieldIds(minPath);
  const maxIds = fieldIds(maxPath);
  const errId = `${minIds.id}-range-err`;
  const hintId = `${minIds.id}-range-hint`;
  const previewId = `${minIds.id}-range-preview`;
  // Chữ trong ô giữ nguyên khi chưa hợp lệ (vd. đang gõ "1" để thành "10").
  const [texts, setTexts] = useState(() => [toText(min), toText(max)] as const);
  useEffect(() => {
    const [a, b] = texts;
    if (!Object.is(toValue(a), min) || !Object.is(toValue(b), max)) {
      setTexts([toText(min), toText(max)]);
    }
  }, [min, max]);

  const local = rangeError(min, max);
  const shownError = local ?? error;
  const hasPreview = !local && preview !== undefined && valid(min) && valid(max);
  const describe = describedBy(shownError && errId, hint && hintId, hasPreview && previewId);

  const input = (index: 0 | 1, ids: typeof minIds, path: string) => (
    <input
      class="input num"
      id={ids.id}
      name={path}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={texts[index]}
      aria-invalid={shownError ? 'true' : undefined}
      aria-describedby={describe}
      onInput={(e) => {
        const text = (e.currentTarget as HTMLInputElement).value;
        const next = index === 0 ? ([text, texts[1]] as const) : ([texts[0], text] as const);
        setTexts(next);
        onChange(toValue(next[0]), toValue(next[1]));
      }}
    />
  );

  return (
    <fieldset class="field" id={`${minIds.id}-range`}>
      <legend class="label">{legend}</legend>
      {hint && (
        <p class="hint" id={hintId}>
          {hint}
        </p>
      )}
      <div class="range-row">
        <label class="range-part" for={minIds.id}>
          <span>{ta('range.from')}</span>
          {input(0, minIds, minPath)}
        </label>
        <label class="range-part" for={maxIds.id}>
          <span>{ta('range.to')}</span>
          {input(1, maxIds, maxPath)}
          <span>{unit}</span>
        </label>
      </div>
      <FieldErrorText id={errId} error={shownError} />
      {hasPreview && (
        <p class="preview" id={previewId}>
          {ta('field.previewLead')} {preview(min, max)}
        </p>
      )}
    </fieldset>
  );
}
