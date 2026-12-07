// Phần mở rộng "Thêm bản tiếng Anh (không bắt buộc)" ngay dưới ô tiếng Việt (CMP-63, DS-117, F-AD11).
// `<details>` thật nên mở/đóng không cần JavaScript; để trống thì website dùng bản tiếng Việt.
// Mở/đóng do người dùng giữ (state riêng). Prop `open` chỉ ép mở khi chuyển sang `true` (đã có bản
// tiếng Anh), không bao giờ tự đóng: xoá hết chữ tiếng Anh khi đang gõ không làm phần này gập lại.
// Mỗi lỗi mới của bản tiếng Anh cũng mở lại, kể cả khi người dùng đã tự gập phần này: "mới" là câu lỗi
// khác, hoặc cùng câu nhưng ở một lần lưu khác (`errorSeq`, truyền `form.state.seq`). Render lại trong
// cùng một lần lưu (đang gõ) không ép mở.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';

interface EnglishFieldDisclosureProps {
  /** Ép mở: đã có bản tiếng Anh. */
  open?: boolean;
  /** Lỗi của ô tiếng Anh (thường là `form.fieldError('….en')`): mỗi lỗi mới mở lại phần này. */
  error?: string | undefined;
  /** Lần lưu đã báo `error` (`form.state.seq`): cùng câu lỗi ở lần lưu sau cũng mở lại. */
  errorSeq?: number;
  /** TextField (hoặc ô Markdown) cho khoá `en`. */
  children?: ComponentChildren;
}

export default function EnglishFieldDisclosure({
  open = false,
  error,
  errorSeq,
  children,
}: EnglishFieldDisclosureProps) {
  const [shown, setShown] = useState(open || Boolean(error));
  useEffect(() => {
    if (open) setShown(true);
  }, [open]);
  useEffect(() => {
    if (error) setShown(true);
  }, [error, errorSeq]);

  return (
    <details
      class="en-more"
      open={shown}
      onToggle={(e) => setShown((e.currentTarget as HTMLDetailsElement).open)}
    >
      <summary>
        {ta('en.summary')} <span class="opt">{ta('field.optional')}</span>
        <svg class="icon" aria-hidden="true">
          <use href="#i-chevron-down" />
        </svg>
      </summary>
      <div class="en-body">{children}</div>
    </details>
  );
}
