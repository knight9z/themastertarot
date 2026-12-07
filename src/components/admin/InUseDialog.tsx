// Hộp "Chưa xoá được" (CMP-68 biến thể InUse, D-17; PG-15 "Xoá mục đang dùng"): mục còn được dùng
// thì mở hộp này thay cho hộp xác nhận xoá (không gọi DELETE), liệt kê nơi đang dùng (mỗi nơi một
// link tới trang quản trị của nó, `mediaUsageHref`), cách gỡ và gợi ý bấm Sửa nếu chỉ muốn đổi tên.
// `race`: máy chủ phát hiện mục vừa được dùng sau khi người dùng đã xác nhận xoá (409 IN_USE), hộp
// có câu mở đầu riêng và danh sách lấy từ `usages` của lỗi.
import { ta } from '../../i18n/t';
import type { Usage } from '../../shared/api-types';
import { mediaUsageHref } from '../../shared/routes';
import ConfirmDialog from './ConfirmDialog';

interface InUseDialogProps {
  open: boolean;
  /** Tên mục, cho tiêu đề "Chưa xoá được “…”". */
  name: string;
  usages: readonly Usage[];
  race?: boolean;
  /** "Dòng chảy này đang được chọn trong hồ sơ của:", "Nhóm này đang có 3 gói:". */
  lead: string;
  /** Cách gỡ, kèm gợi ý bấm Sửa thay vì xoá. */
  how: string;
  onClose: () => void;
}

export default function InUseDialog({
  open,
  name,
  usages,
  race = false,
  lead,
  how,
  onClose,
}: InUseDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      title={ta('inUse.title', { name })}
      cancelLabel={ta('inUse.ok')}
      onCancel={onClose}
    >
      <p class="inuse-lead">{race ? `${ta('inUse.race')} ${lead}` : lead}</p>
      <ul class="dlg-list">
        {usages.map((u) => (
          <li key={`${u.entity_type}:${u.entity_id}`}>
            <a class="link" href={mediaUsageHref(u)}>
              {u.label}
            </a>
          </li>
        ))}
      </ul>
      <p class="inuse-how">{how}</p>
    </ConfirmDialog>
  );
}
