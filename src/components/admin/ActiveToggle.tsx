// Công tắc "Hiện trên website" (`is_active`, CMP-66). Khoá khi bản ghi đang tắt mà chưa đủ nội dung
// (VAL-13, `packages_active_complete`) để người dùng biết trước vì sao chưa bật được; danh sách kiểm
// tra (ReadinessChecklist) truyền vào `children`. Tắt một bản ghi đang hiện phải qua ConfirmDialog.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import ConfirmDialog from './ConfirmDialog';
import { describedBy, fieldIds } from './FieldParts';

interface ActiveToggleProps {
  path?: string;
  /** Giá trị đang sửa. */
  checked: boolean;
  /** Giá trị đã lưu: viên trạng thái ghi "Đang hiện" / "Sẽ hiện sau khi bấm Lưu"... */
  savedActive: boolean;
  /** Đủ nội dung để hiện; chưa đủ và đang tắt thì công tắc khoá. */
  ready: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  hint?: string;
  /** Hộp xác nhận khi tắt bản ghi đang hiện (vd. "Ẩn Mèo khỏi website?"). */
  confirmOff?: {
    title: string;
    body: ComponentChildren;
    cancelLabel: string;
    confirmLabel: string;
  };
  /** ReadinessChecklist. */
  children?: ComponentChildren;
}

function stateText(checked: boolean, savedActive: boolean): string {
  if (checked === savedActive) return ta(checked ? 'active.on' : 'active.off');
  return ta(checked ? 'active.willOn' : 'active.willOff');
}

export default function ActiveToggle({
  path = 'is_active',
  checked,
  savedActive,
  ready,
  onChange,
  label = ta('active.label'),
  hint,
  confirmOff,
  children,
}: ActiveToggleProps) {
  const ids = fieldIds(path);
  const [confirming, setConfirming] = useState(false);

  return (
    <div class="stack-sm">
      <div class="switch-row">
        <div class="switch-text">
          <label class="label" for={ids.id}>
            {label}
          </label>
          <p class="state-pill" data-on={String(checked)}>
            {stateText(checked, savedActive)}
          </p>
        </div>
        <input
          class="switch"
          type="checkbox"
          role="switch"
          id={ids.id}
          name={path}
          checked={checked}
          disabled={!checked && !ready}
          aria-describedby={describedBy(hint && ids.hint)}
          onChange={(e) => {
            const next = (e.currentTarget as HTMLInputElement).checked;
            if (!next && savedActive && confirmOff) {
              // Giữ công tắc bật cho tới khi xác nhận; Huỷ thì không đổi gì.
              (e.currentTarget as HTMLInputElement).checked = true;
              setConfirming(true);
              return;
            }
            onChange(next);
          }}
        />
      </div>
      {hint && (
        <p class="hint" id={ids.hint}>
          {hint}
        </p>
      )}
      {children}
      {confirmOff && (
        <ConfirmDialog
          open={confirming}
          title={confirmOff.title}
          cancelLabel={confirmOff.cancelLabel}
          confirmLabel={confirmOff.confirmLabel}
          tone="ink"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            onChange(false);
          }}
        >
          {confirmOff.body}
        </ConfirmDialog>
      )}
    </div>
  );
}
