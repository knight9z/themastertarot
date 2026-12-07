// Chỗ còn trống ở trang quản trị (CMP-87, DS-80): viền đứt, một câu giải thích, nhiều nhất một thao
// tác. Khác EmptyState.astro của trang công khai. Biến thể:
// - `blank` (`.list-blank`): danh sách chưa có mục nào, có icon và nút Thêm;
// - `filtered` (`.list-blank`, không icon): bộ lọc không khớp, có "Xem tất cả" (nút hoặc link);
// - `inline` (`.list-empty`): danh sách trong form (ListEditor, PhotoRows);
// - `group` (`.ent-group-empty`): nhóm gói chưa có gói.
import { ta } from '../../i18n/t';

/** Link thao tác (biến thể `group` hiện dạng link chữ, không icon). */
type LinkAction = { href: string; label: string };
/** Nút của biến thể `blank`; `icon`: mặc định `i-plus`, vd. `i-layers` cho "Mở Danh mục". */
type ButtonAction = LinkAction & { icon?: string };

type AdminEmptyStateProps =
  | { variant: 'blank'; title: string; text: string; icon?: string; action?: ButtonAction }
  | ({ variant: 'filtered'; title: string; text: string; showAllLabel?: string } & (
      | { /** Bỏ lọc tại chỗ (island). */ onShowAll: () => void; showAllHref?: never }
      | { /** Bỏ lọc bằng link (bộ lọc theo địa chỉ). */ showAllHref: string; onShowAll?: never }
    ))
  | { variant: 'inline'; text: string }
  | { variant: 'group'; text: string; action?: LinkAction };

export default function AdminEmptyState(props: AdminEmptyStateProps) {
  switch (props.variant) {
    case 'inline':
      return <p class="list-empty">{props.text}</p>;
    case 'group':
      return (
        <div class="ent-group-empty">
          <p>{props.text}</p>
          {props.action && (
            <a class="link" href={props.action.href}>
              {props.action.label}
            </a>
          )}
        </div>
      );
    case 'filtered': {
      const label = props.showAllLabel ?? ta('empty.showAll');
      return (
        <div class="list-blank">
          <p class="list-blank-title">{props.title}</p>
          <p>
            {props.text}{' '}
            {props.showAllHref !== undefined ? (
              <a class="btn-text" href={props.showAllHref}>
                {label}
              </a>
            ) : (
              <button type="button" class="btn-text" onClick={props.onShowAll}>
                {label}
              </button>
            )}
          </p>
        </div>
      );
    }
    case 'blank':
      return (
        <div class="list-blank">
          {props.icon && (
            <svg class="icon" aria-hidden="true">
              <use href={`#${props.icon}`} />
            </svg>
          )}
          <p class="list-blank-title">{props.title}</p>
          <p>{props.text}</p>
          {props.action && (
            <div class="notice-actions">
              <a class="btn btn-ink btn-sm" href={props.action.href}>
                <svg class="icon" aria-hidden="true">
                  <use href={`#${props.action.icon ?? 'i-plus'}`} />
                </svg>
                {props.action.label}
              </a>
            </div>
          )}
        </div>
      );
  }
}
