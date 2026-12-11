// Công tắc "Hiện trên website" (`is_active`, CMP-66). Khoá khi bản ghi đang tắt mà chưa đủ nội dung
// (VAL-13, `packages_active_complete`) để người dùng biết trước vì sao chưa bật được. Khoá bằng
// `aria-disabled` (vẫn focus được) và chặn bấm; lý do là dòng tóm tắt của ReadinessChecklist, nối bằng
// `aria-describedby`. Tắt một bản ghi đang hiện phải qua ConfirmDialog.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { ta } from '../../i18n/t';
import ConfirmDialog from './ConfirmDialog';
import { describedBy, FieldHint, fieldIds } from './FieldParts';
import ReadinessChecklist, { type ReadinessItem } from './ReadinessChecklist';

interface ActiveToggleProps {
  path?: string;
  /** Giá trị đang sửa. */
  checked: boolean;
  /** Giá trị đã lưu: viên trạng thái ghi "Đang hiện" / "Sẽ hiện sau khi bấm Lưu"... */
  savedActive: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  hint?: string;
  /**
   * Danh sách kiểm tra đủ nội dung (hiện dưới công tắc). Còn mục thiếu và đang tắt thì công tắc khoá.
   * Không truyền: luôn bật được.
   */
  readiness?: { items: readonly ReadinessItem[]; okText?: string };
  /** Hộp xác nhận khi tắt bản ghi đang hiện (vd. "Ẩn Mèo khỏi website?"). */
  confirmOff?: {
    title: string;
    body: ComponentChildren;
    cancelLabel: string;
    confirmLabel: string;
  };
}

function stateText(checked: boolean, savedActive: boolean): string {
  if (checked === savedActive) return ta(checked ? 'active.on' : 'active.off');
  return ta(checked ? 'active.willOn' : 'active.willOff');
}

export default function ActiveToggle({
  path = 'is_active',
  checked,
  savedActive,
  onChange,
  label = ta('active.label'),
  hint,
  readiness,
  confirmOff,
}: ActiveToggleProps) {
  const ids = fieldIds(path);
  const readyId = `${ids.id}-ready`;
  const [confirming, setConfirming] = useState(false);
  const ready = readiness ? readiness.items.every((item) => item.ok) : true;
  const locked = !checked && !ready;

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
          aria-disabled={locked ? 'true' : undefined}
          aria-describedby={describedBy(hint && ids.hint, locked && readyId)}
          onClick={(e) => {
            // Khoá: không đổi ô (preventDefault trên click của checkbox hoàn lại trạng thái).
            if (locked) e.preventDefault();
          }}
          onChange={(e) => {
            const input = e.currentTarget as HTMLInputElement;
            if (locked) {
              input.checked = false;
              return;
            }
            if (!input.checked && savedActive && confirmOff) {
              // Giữ công tắc bật cho tới khi xác nhận; Huỷ thì không đổi gì.
              input.checked = true;
              setConfirming(true);
              return;
            }
            onChange(input.checked);
          }}
        />
      </div>
      <FieldHint id={ids.hint} hint={hint} />
      {readiness && (
        <ReadinessChecklist
          items={readiness.items}
          okText={readiness.okText}
          active={checked}
          summaryId={readyId}
        />
      )}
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
