// Tab của trang Danh mục (T5.12, PG-15): `#dong-chay`, `#cong-cu`, `#nhom-dich-vu`, như link sẵn có
// của form Reader và gói (ADMIN_CATALOG_*_HREF). Hash lạ hoặc trống → tab đầu. Mở tab trên trình
// duyệt kiểm ở T6.2.
import { describe, expect, it } from 'vitest';
import {
  CATALOG_TABS,
  catalogTabHref,
  tabFromHash,
} from '../../src/components/admin/lib/catalog-tabs';
import {
  ADMIN_CATALOG_CATEGORIES_HREF,
  ADMIN_CATALOG_LINEAGES_HREF,
  ADMIN_CATALOG_TOOLS_HREF,
} from '../../src/shared/routes';

describe('tabFromHash', () => {
  it("'#cong-cu' → 'cong-cu'; '#nhom-dich-vu' → 'nhom-dich-vu'; '#dong-chay' → 'dong-chay'", () => {
    expect(tabFromHash('#cong-cu')).toBe('cong-cu');
    expect(tabFromHash('#nhom-dich-vu')).toBe('nhom-dich-vu');
    expect(tabFromHash('#dong-chay')).toBe('dong-chay');
  });

  it("'' → tab đầu; hash lạ → tab đầu", () => {
    expect(tabFromHash('')).toBe('dong-chay');
    expect(tabFromHash('#')).toBe('dong-chay');
    expect(tabFromHash('#nhom')).toBe('dong-chay');
    expect(tabFromHash('#khong-co')).toBe('dong-chay');
  });

  it('nhận cả hash không có dấu #', () => {
    expect(tabFromHash('cong-cu')).toBe('cong-cu');
  });
});

describe('catalogTabHref', () => {
  it('ba tab theo thứ tự, link trùng các neo mà form Reader và gói đã dùng', () => {
    expect(CATALOG_TABS).toEqual(['dong-chay', 'cong-cu', 'nhom-dich-vu']);
    expect(CATALOG_TABS.map(catalogTabHref)).toEqual([
      ADMIN_CATALOG_LINEAGES_HREF,
      ADMIN_CATALOG_TOOLS_HREF,
      ADMIN_CATALOG_CATEGORIES_HREF,
    ]);
    // Mọi link tới một tab đều mở đúng tab đó.
    for (const tab of CATALOG_TABS) {
      expect(tabFromHash(new URL(catalogTabHref(tab), 'https://x.test').hash)).toBe(tab);
    }
  });
});
