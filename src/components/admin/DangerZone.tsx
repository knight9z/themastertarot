// Khối "Xoá hồ sơ" / "Xoá gói" cuối form (CMP-69). Chỉ xoá được bản đã lưu đang ẩn (409
// ACTIVE_CANNOT_DELETE): nút tắt kèm lý do và cách gỡ (DS-82). Bấm Xoá mở ConfirmDialog; xác nhận thì
// gọi `onConfirm`, hộp giữ nút xác nhận `aria-busy` tới khi xong rồi đóng. Màn hình gọi DELETE:
// thành công thì `form.leave(danh sách)` (tắt chặn rời trang rồi chuyển); lỗi thì
// `form.fail('Chưa xoá được', kết quả)`: thông báo ở vùng thông báo của form, nhận focus sau khi hộp
// đóng (ConfirmDialog đóng trong layout effect). Màn hình không render khối này khi tạo mới.
import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import ConfirmDialog from './ConfirmDialog';

interface DangerZoneProps {
  title: string;
  /** Câu dẫn dưới tiêu đề, vd. "Nếu Reader chỉ tạm nghỉ, hãy tắt Hiện trên website thay vì xoá." */
  desc?: string;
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
  desc,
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
        {desc && <p class="panel-desc">{desc}</p>}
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
