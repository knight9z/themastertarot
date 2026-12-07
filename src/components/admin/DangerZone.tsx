// Khối "Xoá hồ sơ" / "Xoá gói" cuối form (CMP-69). Chỉ xoá được bản đã lưu đang ẩn (409
// ACTIVE_CANNOT_DELETE): nút tắt kèm lý do và cách gỡ (DS-82). Bấm Xoá mở ConfirmDialog; xác nhận thì
// gọi `onConfirm` (màn hình gọi DELETE, xong quay về danh sách; lỗi báo ở FormNotice), hộp giữ nút
// xác nhận `aria-busy` tới khi xong. Màn hình không render khối này khi tạo mới.
import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import ConfirmDialog from './ConfirmDialog';

interface DangerZoneProps {
  title: string;
  /** Nhãn nút nêu tên bản ghi, vd. "Xoá hồ sơ Mèo". */
  buttonLabel: string;
  /** Có thì nút tắt và câu này nằm ngay trên nút (nối bằng `aria-describedby`). */
  disabledReason?: string;
  confirm: {
    title: string;
    body: ComponentChildren;
    cancelLabel: string;
    confirmLabel: string;
  };
  onConfirm: () => Promise<void> | void;
}

export default function DangerZone({
  title,
  buttonLabel,
  disabledReason,
  confirm,
  onConfirm,
}: DangerZoneProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <section class="panel" id="delete-panel" aria-labelledby={`${id}-title`}>
      <div class="panel-head">
        <h2 class="panel-title" id={`${id}-title`}>
          {title}
        </h2>
      </div>
      <div class="stack-sm">
        {disabledReason && (
          <p class="hint" id={`${id}-hint`}>
            {disabledReason}
          </p>
        )}
        <div>
          <button
            type="button"
            class="btn btn-danger btn-sm"
            disabled={Boolean(disabledReason)}
            aria-describedby={disabledReason ? `${id}-hint` : undefined}
            onClick={() => setOpen(true)}
          >
            <svg class="icon" aria-hidden="true">
              <use href="#i-trash" />
            </svg>
            {buttonLabel}
          </button>
        </div>
      </div>
      <ConfirmDialog
        open={open}
        title={confirm.title}
        cancelLabel={confirm.cancelLabel}
        confirmLabel={confirm.confirmLabel}
        tone="danger"
        busy={busy}
        onCancel={() => setOpen(false)}
        onConfirm={async () => {
          setBusy(true);
          try {
            await onConfirm();
          } finally {
            setBusy(false);
            setOpen(false);
          }
        }}
      >
        {confirm.body}
      </ConfirmDialog>
    </section>
  );
}
