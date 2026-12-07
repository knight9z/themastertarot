// Ô chữ một dòng hoặc nhiều dòng (CMP-57): nhãn trên ô, gợi ý và bộ đếm dưới ô, lỗi ngay dưới ô.
// Không đặt `maxlength` gốc: gõ quá vẫn thấy chữ, bộ đếm đỏ và lưu bị chặn bằng lỗi rõ ràng.
// Lời nhắc quy tắc (`rule`, RuleMessage CMP-74) nằm ngay dưới ô: ô `aria-invalid`, viền vàng
// (`input--rule`, không đỏ), nối `aria-describedby` tới hộp nhắc (id `fieldIds(path).rule`).
import type { ComponentChildren } from 'preact';
import { ta } from '../../i18n/t';
import CharCounter from './CharCounter';
import { describedBy, FieldErrorText, fieldIds, hasContent, OptionalMark } from './FieldParts';

interface TextFieldProps {
  /** Path dạng chấm của trường (vd. `short_bio.vi`); id ô là `fieldId(path)`. */
  path: string;
  label: string;
  value: string;
  onInput: (value: string) => void;
  hint?: string;
  error?: string | undefined;
  /** Giới hạn ký tự (LIMITS); có thì hiện bộ đếm và ghi giới hạn trong gợi ý. */
  maxLength?: number;
  /** Có thì là ô nhiều dòng (`textarea`) với số dòng này. */
  rows?: number;
  optional?: boolean;
  /** Tiền tố cố định trước ô, vd. `#reader-`, `/dich-vu/` (ô đường dẫn). */
  prefix?: string;
  type?: 'text' | 'email';
  lang?: string;
  /**
   * Ô đường dẫn, mã, email: tắt tự viết hoa và kiểm tra chính tả; bàn phím URL (ô `type="email"`
   * luôn dùng bàn phím email).
   */
  code?: boolean;
  /** Lời nhắc quy tắc ngay dưới ô (RuleMessage với id `fieldIds(path).rule`); có thì ô bị đánh dấu. */
  rule?: ComponentChildren;
}

export default function TextField({
  path,
  label,
  value,
  onInput,
  hint,
  error,
  maxLength,
  rows,
  optional,
  prefix,
  type = 'text',
  lang,
  code,
  rule,
}: TextFieldProps) {
  const ids = fieldIds(path);
  const hasRule = hasContent(rule);
  const hasFoot = hint !== undefined || maxLength !== undefined;
  const hintText = [hint, maxLength !== undefined && ta('field.maxChars', { max: maxLength })]
    .filter(Boolean)
    .join(' ');
  const common = {
    id: ids.id,
    name: path,
    value,
    lang,
    'aria-invalid': error || hasRule ? ('true' as const) : undefined,
    'aria-describedby': describedBy(hasRule && ids.rule, error && ids.err, hasFoot && ids.hint),
    onInput: (e: Event) => onInput((e.currentTarget as HTMLInputElement).value),
  };
  const control =
    rows !== undefined ? (
      <textarea class={hasRule ? 'textarea input--rule' : 'textarea'} rows={rows} {...common} />
    ) : (
      <input
        class={hasRule ? 'input input--rule' : 'input'}
        type={type}
        autoComplete="off"
        {...(code && { autoCapitalize: 'off', spellcheck: false })}
        inputMode={type === 'email' ? 'email' : code ? 'url' : undefined}
        {...common}
      />
    );

  return (
    <div class="field">
      <label class="label" for={ids.id}>
        {label}
        {optional && <OptionalMark />}
      </label>
      {prefix ? (
        <div class="prefix-input">
          <span class="prefix">{prefix}</span>
          {control}
        </div>
      ) : (
        control
      )}
      {hasRule && rule}
      <FieldErrorText id={ids.err} error={error} />
      {hasFoot && (
        <div class="field-foot">
          <p class="hint" id={ids.hint}>
            {hintText}
          </p>
          {maxLength !== undefined && <CharCounter value={value} max={maxLength} />}
        </div>
      )}
    </div>
  );
}
