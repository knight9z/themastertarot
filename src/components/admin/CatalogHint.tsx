// Gợi ý dẫn sang Danh mục (PG-15), vd. "Tên dòng chảy và nhân vật sửa ở Danh mục.". `CatalogLink` là
// phần chữ kèm link, đặt vào prop `hint` của ô (SelectField, ChoiceList) để link nằm trong
// `aria-describedby` của ô; `CatalogHint` là dòng gợi ý đứng riêng (vd. chân trang danh sách). Dùng
// được trong island lẫn trang `.astro` (render phía server).
import { ta } from '../../i18n/t';
import { ADMIN_CATALOG_HREF } from '../../shared/routes';

interface CatalogHintProps {
  /** Phần chữ trước link, vd. "… sửa ở". */
  text: string;
  /** Trang Danh mục hoặc một mục có neo (`#dong-chay`, `#cong-cu`, `#nhom-dich-vu`). */
  href?: string;
}

export function CatalogLink({ text, href = ADMIN_CATALOG_HREF }: CatalogHintProps) {
  return (
    <>
      {text}{' '}
      <a class="link" href={href}>
        {ta('nav.catalog')}
      </a>
      .
    </>
  );
}

export default function CatalogHint(props: CatalogHintProps) {
  return (
    <p class="hint">
      <CatalogLink {...props} />
    </p>
  );
}
