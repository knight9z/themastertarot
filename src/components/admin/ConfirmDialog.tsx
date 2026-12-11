// Hộp xác nhận thao tác phá huỷ hoặc làm ẩn nội dung (CMP-68, DS-99): `<dialog>` + `showModal()`,
// nút an toàn đứng trước và nhận focus, Esc đóng (= Huỷ), đóng thì focus trả về nút đã mở hộp.
// Không truyền `confirmLabel` thì chỉ có một nút đóng (hộp giải thích "Chưa xoá được", 409 IN_USE).
import type { ComponentChildren } from 'preact';
import { useId, useLayoutEffect, useRef } from 'preact/hooks';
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
  /**
   * Đang xoá: nút xác nhận `aria-busy`, hai nút `aria-disabled` và không bấm được (không dùng
   * `disabled` để focus ở lại trong hộp).
   */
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

  // Layout effect: hộp đóng (và focus về nút mở) ngay khi render xong, trước các useEffect. Thông báo
  // lỗi vừa hiện cùng lúc (vd. xoá lỗi) chuyển focus trong useEffect của nó, sau khi hộp đã đóng; nếu
  // hộp còn mở, phần ngoài hộp bị inert và thông báo không nhận được focus.
  useLayoutEffect(() => {
    const el = dialog.current;
    if (!el || typeof el.showModal !== 'function') return;
    if (open && !el.open) {
      opener.current = document.activeElement;
      el.showModal();
      safe.current?.focus();
    } else if (!open && el.open) {
      el.close();
      const back = opener.current as HTMLElement | null;
      if (back && typeof back.focus === 'function') back.focus();
    }
  }, [open]);

  const guard = (run?: () => void) => (e: Event) => {
    if (busy) {
      e.preventDefault();
      return;
    }
    run?.();
  };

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
            aria-disabled={busy ? 'true' : undefined}
            onClick={guard(onCancel)}
          >
            {cancelLabel}
          </button>
          {confirmLabel && (
            <button
              type="button"
              class={tone === 'danger' ? 'btn btn-danger-solid' : 'btn btn-ink'}
              aria-disabled={busy ? 'true' : undefined}
              aria-busy={busy ? 'true' : undefined}
              onClick={guard(onConfirm)}
            >
              {confirmLabel}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
