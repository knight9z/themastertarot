// Ngân sách JS/CSS mỗi trang công khai (T6.3; design-system.md mục 16.2, system-architecture.md mục 9.2).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { BUDGETS, checkBudgets, measureBudgets } from '../../scripts/check-budgets.mjs';

const fixtures = fileURLToPath(new URL('./fixtures/budgets/', import.meta.url));
const clientDir = `${fixtures}client`;
const pageHtml = readFileSync(`${fixtures}page.html`, 'utf8');

const gz = (text: string | Buffer) => gzipSync(text, { level: 9 }).length;
const asset = (name: string) => gz(readFileSync(`${clientDir}/_astro/${name}`));
/** Nội dung inline đúng như trong page.html (giữa thẻ mở và thẻ đóng). */
const inline = (open: string, close: string) => {
  const start = pageHtml.indexOf(open) + open.length;
  return gz(pageHtml.slice(start, pageHtml.indexOf(close, start)));
};

describe('BUDGETS', () => {
  it('đúng ngân sách design-system.md mục 16.2: JS 20 KB, CSS 30 KB sau nén', () => {
    expect(BUDGETS).toEqual({ js: 20480, css: 30720 });
  });
});

describe('checkBudgets', () => {
  it('trang có JS 21.000 byte → một vi phạm nêu tên trang', () => {
    const violations = checkBudgets(
      [
        { page: '/', jsGzip: 21000, cssGzip: 1000 },
        { page: '/quy-trinh', jsGzip: 500, cssGzip: 1000 },
      ],
      { js: 20480, css: 30720 },
    );
    expect(violations).toHaveLength(1);
    expect(violations[0]).toBe('/: JS 21000 B sau nén vượt ngân sách 20480 B');
  });

  it('dưới ngưỡng và đúng bằng ngưỡng → mảng rỗng', () => {
    expect(
      checkBudgets(
        [
          { page: '/', jsGzip: 20480, cssGzip: 30720 },
          { page: '/dich-vu', jsGzip: 0, cssGzip: 12000 },
        ],
        { js: 20480, css: 30720 },
      ),
    ).toEqual([]);
  });

  it('CSS vượt ngưỡng → vi phạm CSS nêu tên trang; vượt cả hai → hai vi phạm', () => {
    const violations = checkBudgets(
      [
        { page: '/dich-vu', jsGzip: 100, cssGzip: 30721 },
        { page: '/ve-chung-toi', jsGzip: 30000, cssGzip: 40000 },
      ],
      { js: 20480, css: 30720 },
    );
    expect(violations).toHaveLength(3);
    expect(violations[0]).toMatch(/\/dich-vu.*CSS/);
    expect(violations.filter((v: string) => v.includes('/ve-chung-toi'))).toHaveLength(2);
  });
});

describe('measureBudgets', () => {
  const [row] = measureBudgets([{ page: '/dich-vu/tarot-basic', html: pageHtml }], clientDir);

  it('JS: script cùng origin (tham chiếu hai lần tính một lần) + import tĩnh + script inline; bỏ URL ngoài và JSON-LD', () => {
    // chunk.js vừa được app.js import vừa được modulepreload: chỉ tính một lần.
    const expected =
      asset('app.js') + asset('chunk.js') + inline('<script type="module">', '</script>');
    expect(row).toEqual(
      expect.objectContaining({ page: '/dich-vu/tarot-basic', jsGzip: expected }),
    );
  });

  it('CSS: stylesheet cùng origin (hai URL cùng trỏ một file tính một lần) + <style> inline; bỏ URL ngoài', () => {
    expect(row.cssGzip).toBe(asset('style.css') + inline('<style>', '</style>'));
  });

  it('import tĩnh được tính kể cả khi không có modulepreload; import động không tính', () => {
    const lazy = "import('/_astro/chunk.js');";
    const [staticRow, dynamicRow] = measureBudgets(
      [
        { page: '/', html: '<script type="module" src="/_astro/app.js"></script>' },
        { page: '/quy-trinh', html: `<script type="module">${lazy}</script>` },
      ],
      clientDir,
    );
    expect(staticRow.jsGzip).toBe(asset('app.js') + asset('chunk.js'));
    expect(dynamicRow.jsGzip).toBe(gz(lazy));
  });

  it('chỉ có <link rel="modulepreload"> → file đó vẫn được tính là JS', () => {
    const [row] = measureBudgets(
      [{ page: '/', html: '<link rel="modulepreload" href="/_astro/chunk.js">' }],
      clientDir,
    );
    expect(row).toEqual({ page: '/', jsGzip: asset('chunk.js'), cssGzip: 0 });
  });

  it('mỗi trang đo riêng: cùng một file vẫn được tính ở trang thứ hai', () => {
    const rows = measureBudgets(
      [
        { page: '/', html: '<link rel="stylesheet" href="/_astro/style.css">' },
        { page: '/quy-trinh', html: '<link rel="stylesheet" href="/_astro/style.css">' },
      ],
      clientDir,
    );
    expect(rows).toEqual([
      { page: '/', jsGzip: 0, cssGzip: asset('style.css') },
      { page: '/quy-trinh', jsGzip: 0, cssGzip: asset('style.css') },
    ]);
  });

  it('file cùng origin không có trong dist/client → báo lỗi nêu trang và đường dẫn', () => {
    expect(() =>
      measureBudgets(
        [{ page: '/', html: '<script src="/_astro/khong-co.js"></script>' }],
        clientDir,
      ),
    ).toThrow(/\/_astro\/khong-co\.js/);
  });
});
