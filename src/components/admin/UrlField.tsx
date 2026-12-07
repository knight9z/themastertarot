// Ô link kèm nút "Mở thử" (CMP-61, VAL-23, EX-20): mở link đang có trong ô ở tab mới để tự kiểm tra
// trước khi lưu. Lỗi theo urlFieldState hiện sau khi rời ô (hoặc khi server báo lỗi).
import { useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import { describedBy, FieldErrorText, fieldIds, OptionalMark } from './FieldParts';
import { urlFieldState } from './lib/url-field';

interface UrlFieldProps {
  path: string;
  label: string;
  value: string;
  onInput: (value: string) => void;
  required: boolean;
  /** Form đang lưu: Mở thử tắt. */
  saving?: boolean;
  hint?: string;
  error?: string | undefined;
}

export default function UrlField({
  path,
  label,
  value,
  onInput,
  required,
  saving,
  hint,
  error,
}: UrlFieldProps) {
  const ids = fieldIds(path);
  const [touched, setTouched] = useState(false);
  const state = urlFieldState(value, { required, saving });
  const shownError = (touched && state.error ? ta(`url.error.${state.error}`) : undefined) ?? error;

  return (
    <div class="field">
      <label class="label" for={ids.id}>
        {label}
        {!required && <OptionalMark />}
      </label>
      <div class="url-row">
        <input
          class="input"
          id={ids.id}
          name={path}
          type="url"
          inputMode="url"
          autoCapitalize="off"
          autoComplete="off"
          spellcheck={false}
          required={required}
          value={value}
          aria-invalid={shownError ? 'true' : undefined}
          aria-describedby={describedBy(shownError && ids.err, hint && ids.hint)}
          onInput={(e) => onInput((e.currentTarget as HTMLInputElement).value)}
          onBlur={() => setTouched(true)}
        />
        <button
          type="button"
          class="btn btn-outline btn-sm"
          disabled={!state.canTry}
          onClick={() => window.open(value.trim(), '_blank', 'noopener')}
        >
          <svg class="icon" aria-hidden="true">
            <use href="#i-external" />
          </svg>
          {ta('url.try')}
          <span class="sr-only"> {ta('url.tryHidden', { label })}</span>
        </button>
      </div>
      <FieldErrorText id={ids.err} error={shownError} />
      {hint && (
        <p class="hint" id={ids.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}
