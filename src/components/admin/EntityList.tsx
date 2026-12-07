// Danh sách bản ghi trên điện thoại (CMP-70), không dùng bảng: mỗi hàng là link lớn tới form sửa
// (ảnh tỉ lệ lá bài, tên, dòng phụ, trạng thái, "Còn thiếu N mục"). Hàng gói (`price` có giá trị,
// `.ent-link--pkg`) không có ảnh, có cột giá bên phải. Ở chế độ đổi thứ tự (ReorderMode) hàng không
// còn là link: hiện số vị trí và hai nút lên, xuống 44 px (DS-115). Kèm ListToolbar (Thêm, Đổi thứ
// tự, tóm tắt). Chỉ hiển thị; thứ tự, focus và lưu do ReorderMode giữ.
import type { Ref } from 'preact';
import { ta } from '../../i18n/t';
import type { EntityListItemView, EntityPriceView } from '../../shared/admin-views';

export type MoveDir = -1 | 1;

/** Chế độ đổi thứ tự của một danh sách (ReorderMode giữ trạng thái). */
export type EntityReorder = {
  /** Hàng vừa di chuyển (nền vàng nhạt). */
  movedId: string | null;
  /** Đang lưu: nút di chuyển `aria-disabled` và không bấm được (giữ focus ở trang). */
  busy: boolean;
  onMove: (index: number, dir: MoveDir) => void;
  /** Ref của nút di chuyển, để ReorderMode giữ focus sau mỗi lần bấm. */
  buttonRef: (id: string, dir: MoveDir) => Ref<HTMLButtonElement>;
  /** Danh sách là một nhóm (gói): nhãn nút ghi "… trong nhóm". */
  inGroup?: boolean;
};

interface EntityListProps {
  /** Nhãn của danh sách cho trình đọc màn hình (khi không có `labelledBy`). */
  label?: string;
  /** Id của tiêu đề đặt tên danh sách (h2 của nhóm). */
  labelledBy?: string;
  items: readonly EntityListItemView[];
  /** Có thì ở chế độ đổi thứ tự. */
  reorder?: EntityReorder | undefined;
}

function Thumb({ url }: { url: string | null }) {
  if (url === null) {
    return (
      <span class="ent-thumb" data-empty="">
        <svg class="icon" aria-hidden="true">
          <use href="#i-image" />
        </svg>
      </span>
    );
  }
  return (
    <span class="ent-thumb">
      <img src={url} alt="" loading="lazy" decoding="async" />
    </span>
  );
}

function Body({ item }: { item: EntityListItemView }) {
  return (
    <span class="ent-body">
      <span class="ent-name">
        <span class="ent-name-text">{item.name}</span>
        {item.mine && <span class="tag tag--mine">{ta('entity.mine')}</span>}
      </span>
      {item.sub && <span class="ent-sub">{item.sub}</span>}
      <span class="ent-meta">
        <span class="state-pill" data-on={String(item.isActive)}>
          {ta(item.isActive ? 'active.on' : 'active.off')}
        </span>
        {item.missingCount > 0 && (
          <span class="tag tag--warn">{ta('entity.missing', { n: item.missingCount })}</span>
        )}
        {item.warnTags?.map((tag) => (
          <span class="tag tag--warn" key={tag}>
            {tag}
          </span>
        ))}
      </span>
    </span>
  );
}

/** Cột giá của hàng gói: "Chưa có giá" kèm chữ ẩn "website hiện Liên hệ" (EX-11). */
function Price({ price }: { price: EntityPriceView }) {
  return (
    <span class="ent-price" data-empty={price.empty ? '' : undefined}>
      {price.text}
      {price.srText && <span class="sr-only">{price.srText}</span>}
    </span>
  );
}

export default function EntityList({ label, labelledBy, items, reorder }: EntityListProps) {
  const n = items.length;
  const up = reorder?.inGroup ? 'reorder.upInGroup' : 'reorder.up';
  const down = reorder?.inGroup ? 'reorder.downInGroup' : 'reorder.down';
  return (
    <ul
      class="ent-list"
      data-mode={reorder ? 'reorder' : 'list'}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
    >
      {items.map((item, i) => {
        const linkClass = item.price ? 'ent-link ent-link--pkg' : 'ent-link';
        if (!reorder) {
          return (
            <li class="ent-row" key={item.id}>
              <a class={linkClass} href={item.href}>
                {!item.price && <Thumb url={item.thumbnailUrl} />}
                <Body item={item} />
                {item.price && <Price price={item.price} />}
                <svg class="icon ent-chev" aria-hidden="true">
                  <use href="#i-chevron-right" />
                </svg>
              </a>
            </li>
          );
        }
        const move = (dir: MoveDir) => (e: Event) => {
          if (reorder.busy) {
            e.preventDefault();
            return;
          }
          reorder.onMove(i, dir);
        };
        return (
          <li class={item.id === reorder.movedId ? 'ent-row is-moved' : 'ent-row'} key={item.id}>
            <div class={linkClass}>
              <span class="ent-pos">
                <span class="sr-only">{ta('reorder.position')} </span>
                {i + 1}
              </span>
              {!item.price && <Thumb url={item.thumbnailUrl} />}
              <Body item={item} />
              {item.price && <Price price={item.price} />}
              <span class="ent-move">
                <button
                  type="button"
                  class="icon-btn"
                  ref={reorder.buttonRef(item.id, -1)}
                  disabled={i === 0}
                  aria-disabled={reorder.busy ? 'true' : undefined}
                  aria-label={ta(up, { name: item.name, pos: i })}
                  onClick={move(-1)}
                >
                  <svg class="icon" aria-hidden="true">
                    <use href="#i-arrow-up" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="icon-btn"
                  ref={reorder.buttonRef(item.id, 1)}
                  disabled={i === n - 1}
                  aria-disabled={reorder.busy ? 'true' : undefined}
                  aria-label={ta(down, { name: item.name, pos: i + 2 })}
                  onClick={move(1)}
                >
                  <svg class="icon" aria-hidden="true">
                    <use href="#i-arrow-down" />
                  </svg>
                </button>
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

interface ListToolbarProps {
  addHref: string;
  addLabel: string;
  /** Tóm tắt, vd. "4 hồ sơ: 3 đang hiện, 1 đang ẩn."; cũng là lý do khi "Đổi thứ tự" tắt. */
  summary: string;
  summaryId: string;
  /** Dưới hai mục thì "Đổi thứ tự" tắt. */
  canReorder: boolean;
  onReorder: () => void;
  reorderRef?: Ref<HTMLButtonElement>;
}

/** Thanh thao tác của danh sách (CMP-70): Thêm, Đổi thứ tự, tóm tắt. */
export function ListToolbar({
  addHref,
  addLabel,
  summary,
  summaryId,
  canReorder,
  onReorder,
  reorderRef,
}: ListToolbarProps) {
  return (
    <div class="list-toolbar">
      <a class="btn btn-ink btn-sm" href={addHref}>
        <svg class="icon" aria-hidden="true">
          <use href="#i-plus" />
        </svg>
        {addLabel}
      </a>
      <button
        type="button"
        class="btn btn-outline btn-sm"
        ref={reorderRef}
        disabled={!canReorder}
        aria-describedby={summaryId}
        onClick={onReorder}
      >
        <svg class="icon" aria-hidden="true">
          <use href="#i-reorder" />
        </svg>
        {ta('reorder.start')}
      </button>
      <p class="list-summary" id={summaryId}>
        {summary}
      </p>
    </div>
  );
}
