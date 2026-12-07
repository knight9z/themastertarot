// Hộp xác nhận thao tác phá huỷ hoặc làm ẩn nội dung (CMP-68, DS-99): `<dialog>` + `showModal()`,
// nút an toàn đứng trước và nhận focus, Esc đóng (= Huỷ), đóng thì focus trả về nút đã mở hộp.
// Không truyền `confirmLabel` thì chỉ có một nút đóng (hộp giải thích "Chưa xoá được", 409 IN_USE).
import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';
import { ta } from '../../i18n/t';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  /** Hậu quả (`.dlg-list`), trích dẫn (`.dlg-quote`), tên file (`.dlg-file`)... */
  children?: ComponentChildren;
  /** Nút an toàn: "Giữ hồ sơ", "Huỷ", "Đã hiểu". */
  cancelLabel?: string;
  /** Nút xác nhận; không có thì hộp chỉ để giải thích. */
  confirmLabel?: string;
  /** `danger`: nút đỏ (xoá); `ink`: nút mực (ẩn). */
  tone?: 'danger' | 'ink';
  /** Đang xoá: nút xác nhận `aria-busy`, hai nút tắt. */
  busy?: boolean;
  onConfirm?: () => void;
  /** Huỷ, Esc, hoặc nút đóng duy nhất. */
  onCancel: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  children,
  cancelLabel = ta('dialog.cancel'),
  confirmLabel,
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const safe = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el || typeof el.showModal !== 'function') return;
    if (open && !el.open) {
      opener.current = document.activeElement;
      el.showModal();
      safe.current?.focus();
    } else if (!open && el.open) {
      el.close();
      if (opener.current instanceof HTMLElement) opener.current.focus();
    }
  }, [open]);

  return (
    <dialog
      class="dlg"
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        // Esc: để component cha đóng hộp (giữ `open` đồng bộ), trừ khi đang xoá.
        e.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <div class="dlg-body">
        <h2 class="dlg-title" id={titleId}>
          {title}
        </h2>
        {children}
        <div class="dlg-actions">
          <button
            type="button"
            class="btn btn-outline"
            ref={safe}
            disabled={busy}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          {confirmLabel && (
            <button
              type="button"
              class={tone === 'danger' ? 'btn btn-danger-solid' : 'btn btn-ink'}
              disabled={busy}
              aria-busy={busy ? 'true' : undefined}
              onClick={onConfirm}
            >
              {confirmLabel}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
