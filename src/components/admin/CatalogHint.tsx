// Dòng gợi ý dẫn sang Danh mục (PG-15), vd. "Tên dòng chảy và nhân vật sửa ở Danh mục.". Đặt cạnh ô
// vì prop `hint` của ô chỉ nhận chữ. Dùng được trong island lẫn trang `.astro` (render phía server).
import { ta } from '../../i18n/t';
import { ADMIN_CATALOG_HREF } from '../../shared/routes';

interface CatalogHintProps {
  /** Phần chữ trước link, vd. "… sửa ở". */
  text: string;
  /** Trang Danh mục hoặc một mục có neo (`#dong-chay`, `#cong-cu`). */
  href?: string;
}

export default function CatalogHint({ text, href = ADMIN_CATALOG_HREF }: CatalogHintProps) {
  return (
    <p class="hint">
      {text}{' '}
      <a class="link" href={href}>
        {ta('nav.catalog')}
      </a>
      .
    </p>
  );
}
