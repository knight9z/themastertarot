// Thanh lưu dính đáy (CMP-67): dòng trạng thái `role="status"`, link Xem trên website sau khi lưu,
// nút Lưu vàng (vàng chỉ dành cho "lưu lên website", DS-111). Trong EntityForm là nút submit; ở chế
// độ đổi thứ tự của danh sách truyền `onSave` ("Lưu thứ tự"). Chưa có thay đổi: `disabled` thật. Đang
// lưu: `aria-disabled` và chặn bấm, để focus ở lại nút (nút `disabled` làm mất focus về `<body>`).
import { ta } from '../../i18n/t';
import type { SaveTone } from './lib/form-state';

interface SaveBarProps {
  /** Id của nút (EntityForm: `SAVE_BUTTON_ID`, để trả focus sau khi lưu). */
  id?: string;
  tone: SaveTone;
  text: string;
  /** Nhãn nút: "Lưu", "Tạo hồ sơ", "Tạo gói", "Lưu thứ tự". */
  label: string;
  busy?: boolean;
  disabled?: boolean;
  /** Link "Xem trên website" (chỉ khi vừa lưu và bản ghi đang hiện). */
  viewHref?: string | null;
  /** Có thì nút là `type="button"` gọi hàm này; không có thì là nút submit của form chứa nó. */
  onSave?: () => void;
}

export default function SaveBar({
  id,
  tone,
  text,
  label,
  busy = false,
  disabled = false,
  viewHref,
  onSave,
}: SaveBarProps) {
  return (
    <div class="savebar">
      <div class="save-state">
        <p class="save-status" data-tone={tone} role="status">
          {text}
        </p>
        {viewHref && (
          <a class="link save-link" href={viewHref} target="_blank" rel="noopener">
            {ta('form.viewSite')}
            <span class="sr-only"> {ta('admin.newTab')}</span>
          </a>
        )}
      </div>
      <button
        id={id}
        type={onSave ? 'button' : 'submit'}
        class="btn btn-gold"
        disabled={disabled && !busy}
        aria-disabled={busy ? 'true' : undefined}
        aria-busy={busy ? 'true' : undefined}
        onClick={(e) => {
          if (busy) {
            e.preventDefault();
            return;
          }
          onSave?.();
        }}
      >
        {busy ? ta('form.saving') : label}
      </button>
    </div>
  );
}
