// Danh sách kiểm tra đủ nội dung để hiện trên website (CMP-66): mục thiếu là link nhảy tới trường
// (cùng cách với tóm tắt lỗi: mở phần mở rộng chứa trường, đặt focus). Bản ghi đang hiện mà thiếu mục
// (vd. vừa gỡ ảnh) thì tự mở để thấy ngay, cho tới khi người dùng tự đóng hoặc mở. Trạng thái bằng
// chữ và hai icon khác hình, không chỉ bằng màu. Dòng tóm tắt có `summaryId` để công tắc đang khoá
// (ActiveToggle) nối tới bằng `aria-describedby`.
import { useEffect, useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import { jumpToField } from './FieldParts';
import { fieldId } from './lib/form-state';

/** `path`: trường cần điền (id phần tử theo `fieldId`, như tóm tắt lỗi). */
export type ReadinessItem = { label: string; ok: boolean; path: string };

interface ReadinessChecklistProps {
  items: readonly ReadinessItem[];
  /** Công tắc đang bật (giá trị đang sửa). */
  active: boolean;
  /** Câu khi đủ, vd. "Hồ sơ đã đủ nội dung để hiện trên website". */
  okText?: string;
  /** Id của dòng tóm tắt ("Còn thiếu n mục…"). */
  summaryId?: string;
}

export default function ReadinessChecklist({
  items,
  active,
  okText,
  summaryId,
}: ReadinessChecklistProps) {
  const missing = items.filter((item) => !item.ok).length;
  const autoOpen = active && missing > 0;
  const [touched, setTouched] = useState(false);
  const [open, setOpen] = useState(autoOpen);

  useEffect(() => {
    if (autoOpen && !touched) setOpen(true);
  }, [autoOpen, touched]);

  return (
    <details
      class="ready"
      open={open}
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
    >
      <summary onClick={() => setTouched(true)}>
        <span id={summaryId}>
          {missing ? ta('ready.missing', { n: missing }) : (okText ?? ta('ready.ok'))}
        </span>
        <svg class="icon" aria-hidden="true">
          <use href="#i-chevron-down" />
        </svg>
      </summary>
      <ul class="ready-list">
        {items.map((item) => (
          <li class={item.ok ? 'is-ok' : 'is-missing'} key={item.label}>
            <svg class="icon" aria-hidden="true">
              <use href={item.ok ? '#i-check' : '#i-dot'} />
            </svg>
            <span>
              {item.ok ? (
                item.label
              ) : (
                <a
                  class="link"
                  href={`#${fieldId(item.path)}`}
                  onClick={(e) => jumpToField(item.path, e)}
                >
                  {item.label}
                </a>
              )}{' '}
              <span class="state">{ta(item.ok ? 'ready.has' : 'ready.lacks')}</span>
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
