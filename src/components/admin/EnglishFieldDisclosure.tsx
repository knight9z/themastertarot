// Phần mở rộng "Thêm bản tiếng Anh (không bắt buộc)" ngay dưới ô tiếng Việt (CMP-63, DS-117, F-AD11).
// `<details>` thật nên mở/đóng không cần JavaScript; để trống thì website dùng bản tiếng Việt.
import type { ComponentChildren } from 'preact';
import { ta } from '../../i18n/t';

interface EnglishFieldDisclosureProps {
  /** Mở sẵn khi đã có bản tiếng Anh hoặc bản tiếng Anh đang có lỗi. */
  open?: boolean;
  /** TextField (hoặc ô Markdown) cho khoá `en`. */
  children?: ComponentChildren;
}

export default function EnglishFieldDisclosure({
  open = false,
  children,
}: EnglishFieldDisclosureProps) {
  return (
    <details class="en-more" open={open}>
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
