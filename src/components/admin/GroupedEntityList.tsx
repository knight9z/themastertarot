// Danh sách theo nhóm (CMP-70, PG-13): gói theo nhóm dịch vụ như trên website. Mỗi nhóm là
// `section.ent-group` có h2 (tên đầy đủ, theo `sort_order`) đặt tên cho EntityList của nhóm; nhóm chưa
// có gói là hàng viền đứt "Nhóm này chưa có gói…" kèm "Thêm gói vào nhóm này" (ẩn khi đang đổi thứ
// tự). Chỉ hiển thị: thứ tự, focus và lưu do ReorderMode giữ; nút lên/xuống chỉ đổi chỗ trong nhóm.
import { useId } from 'preact/hooks';
import { ta } from '../../i18n/t';
import type { EntityGroupView } from '../../shared/admin-views';
import AdminEmptyState from './AdminEmptyState';
import EntityList, { type EntityReorder, type MoveDir } from './EntityList';

interface GroupedEntityListProps {
  /** Nhóm theo thứ tự hiển thị, mỗi nhóm kèm các hàng theo thứ tự hiện tại. */
  groups: readonly EntityGroupView[];
  /** Có thì ở chế độ đổi thứ tự; `onMove` nhận nhóm và vị trí trong nhóm. */
  reorder?: Omit<EntityReorder, 'onMove' | 'inGroup'> & {
    onMove: (groupId: string, index: number, dir: MoveDir) => void;
  };
}

export default function GroupedEntityList({ groups, reorder }: GroupedEntityListProps) {
  const baseId = useId();
  return (
    <div class="ent-groups">
      {groups.map((group, gi) => {
        const titleId = `${baseId}-${gi}`;
        return (
          <section class="ent-group" aria-labelledby={titleId} key={group.id}>
            <div class="ent-group-head">
              <h2 class="ent-group-title" id={titleId}>
                {group.name}
              </h2>
            </div>
            {group.items.length === 0 ? (
              <AdminEmptyState
                variant="group"
                text={ta('packages.groupEmpty')}
                action={
                  reorder ? undefined : { href: group.addHref, label: ta('packages.groupAdd') }
                }
              />
            ) : (
              <EntityList
                labelledBy={titleId}
                items={group.items}
                reorder={
                  reorder && {
                    ...reorder,
                    inGroup: true,
                    onMove: (index, dir) => reorder.onMove(group.id, index, dir),
                  }
                }
              />
            )}
          </section>
        );
      })}
    </div>
  );
}
