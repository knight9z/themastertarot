// "Xem thêm" kèm đếm "Đang hiện x/y" (CMP-81, phân trang mục 3.5). Hai chế độ:
// - `href`: link tới trang kế (`?page=n+1`), dùng được không cần JavaScript (trang render phía server);
// - `onMore`: island gọi API rồi nối thêm mục; nút `aria-busy` "Đang tải" trong lúc chờ. Lỗi do danh
//   sách báo ở vùng thông báo của nó; xong thì danh sách chuyển focus tới mục đầu tiên mới hiện. Đang
//   tải dùng `aria-disabled` (không `disabled`) để focus không rơi về `<body>`; `more` bỏ qua khi bận.
// Hết mục (`shown >= total`) thì không render.
import { useState } from 'preact/hooks';
import { ta } from '../../i18n/t';

type Common = {
  shown: number;
  total: number;
  /** Nhãn nút, vd. "Xem thêm thông điệp"; mặc định "Xem thêm". */
  label?: string;
  /** Câu đếm riêng, vd. "Đang hiện 10/24 thông điệp"; mặc định "Đang hiện x/y". */
  countText?: string;
};

type LoadMoreProps =
  | (Common & { href: string; onMore?: never })
  | (Common & { onMore: () => Promise<void> | void; href?: never });

export default function LoadMore(props: LoadMoreProps) {
  const { shown, total, label = ta('more.label') } = props;
  const [busy, setBusy] = useState(false);
  if (shown >= total) return null;

  const more = async () => {
    if (busy || !props.onMore) return;
    setBusy(true);
    try {
      await props.onMore();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="more-row">
      <p class="meta">{props.countText ?? ta('more.count', { shown, total })}</p>
      {props.href !== undefined ? (
        <a class="btn btn-outline btn-sm" href={props.href}>
          {label}
        </a>
      ) : (
        <button
          type="button"
          class="btn btn-outline btn-sm"
          aria-disabled={busy ? 'true' : undefined}
          aria-busy={busy ? 'true' : undefined}
          onClick={() => void more()}
        >
          {busy ? ta('more.loading') : label}
        </button>
      )}
    </div>
  );
}
