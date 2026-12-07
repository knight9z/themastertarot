// Ba tab của trang Danh mục (PG-15, CMP-72): mỗi lần một danh sách, chọn bằng SegmentedFilter dạng
// link. Neo trùng các link sẵn có của form Reader và gói (ADMIN_CATALOG_*_HREF), nên link từ form
// mở đúng tab. Thuần: đọc hash, không chạm DOM.
import {
  ADMIN_CATALOG_CATEGORIES_HREF,
  ADMIN_CATALOG_LINEAGES_HREF,
  ADMIN_CATALOG_TOOLS_HREF,
} from '../../../shared/routes';

export const CATALOG_TABS = ['dong-chay', 'cong-cu', 'nhom-dich-vu'] as const;

export type CatalogTab = (typeof CATALOG_TABS)[number];

const TAB_HREFS: Record<CatalogTab, string> = {
  'dong-chay': ADMIN_CATALOG_LINEAGES_HREF,
  'cong-cu': ADMIN_CATALOG_TOOLS_HREF,
  'nhom-dich-vu': ADMIN_CATALOG_CATEGORIES_HREF,
};

export const catalogTabHref = (tab: CatalogTab): string => TAB_HREFS[tab];

/** Tab theo `location.hash` (có hoặc không có `#`); hash lạ hoặc trống → tab đầu. */
export function tabFromHash(hash: string): CatalogTab {
  const name = hash.startsWith('#') ? hash.slice(1) : hash;
  return CATALOG_TABS.find((tab) => tab === name) ?? CATALOG_TABS[0];
}
