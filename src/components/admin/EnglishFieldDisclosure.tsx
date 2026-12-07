// Phần mở rộng "Thêm bản tiếng Anh (không bắt buộc)" ngay dưới ô tiếng Việt (CMP-63, DS-117, F-AD11).
// `<details>` thật nên mở/đóng không cần JavaScript; để trống thì website dùng bản tiếng Việt.
// Mở/đóng do người dùng giữ (state riêng). Prop `open` chỉ ép mở khi chuyển sang `true` (đã có bản
// tiếng Anh, hoặc bản tiếng Anh vừa có lỗi), không bao giờ tự đóng: xoá hết chữ tiếng Anh khi đang gõ
// không làm phần này gập lại.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';

interface EnglishFieldDisclosureProps {
  /** Ép mở: có bản tiếng Anh hoặc bản tiếng Anh đang có lỗi. */
  open?: boolean;
  /** TextField (hoặc ô Markdown) cho khoá `en`. */
  children?: ComponentChildren;
}

export default function EnglishFieldDisclosure({
  open = false,
  children,
}: EnglishFieldDisclosureProps) {
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) setShown(true);
  }, [open]);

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
