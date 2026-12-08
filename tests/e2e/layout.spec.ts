// Bố cục ở khung hình chuẩn 360 px (design-system mục 11.1): không trang nào cuộn ngang. Trang sửa
// của quản trị: `fieldset#form-body` không có khung mặc định của trình duyệt (viền, padding) vì khung
// đó ăn mất chiều ngang của form trên điện thoại (review toàn nhánh #3, #14).
import { expect, openAdmin, test } from './support';

const PUBLIC_PAGES = [
  '/',
  '/ve-chung-toi',
  '/dich-vu',
  '/dich-vu/tarot-basic',
  '/quy-trinh',
  '/huong-dan-trai-bai',
  '/thong-diep-vu-tru',
];
const ADMIN_PAGES = ['/admin', '/admin/readers/meo', '/admin/settings', '/admin/blessings'];

test.use({ viewport: { width: 360, height: 780 } });

/** Chiều rộng cuộn được của trang và chiều rộng khung nhìn. */
function widths() {
  const root = document.documentElement;
  return { scroll: root.scrollWidth, client: root.clientWidth };
}

for (const path of PUBLIC_PAGES) {
  test(`360 px: ${path} không cuộn ngang`, async ({ page }) => {
    await page.goto(path);
    const { scroll, client } = await page.evaluate(widths);
    expect(scroll).toBeLessThanOrEqual(client);
  });
}

for (const path of ADMIN_PAGES) {
  test(`360 px: ${path} không cuộn ngang`, async ({ page }) => {
    await openAdmin(page, path);
    const { scroll, client } = await page.evaluate(widths);
    expect(scroll).toBeLessThanOrEqual(client);
  });
}

for (const path of ['/admin/readers/meo', '/admin/settings']) {
  test(`360 px: ${path} có #form-body không viền, không padding`, async ({ page }) => {
    await openAdmin(page, path);
    const box = await page.locator('#form-body').evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        border: style.borderTopWidth,
        borderStyle: style.borderTopStyle,
        padding: style.paddingLeft,
        margin: style.marginLeft,
      };
    });
    expect(box).toEqual({ border: '0px', borderStyle: 'none', padding: '0px', margin: '0px' });
  });
}
