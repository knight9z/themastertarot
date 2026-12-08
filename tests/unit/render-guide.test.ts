// Bản hướng dẫn gửi Reader qua Zalo/Messenger/email (T7.5 vòng sửa 1): admin-guide.md thành một file
// HTML tự chứa, ảnh nhúng dạng data URI, mở được trên điện thoại mà không cần GitHub.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderGuide } from '../../scripts/render-guide.mjs';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const fakeImage = (file: string) => {
  if (file === 'thieu.png') throw new Error(`không có ảnh ${file}`);
  return PNG;
};

describe('renderGuide', () => {
  const html = renderGuide(
    [
      '# Hướng dẫn thử',
      '',
      'Bấm **Lưu**. <script>alert(1)</script>',
      '',
      '![Trang đầu](images/trang-dau.png)',
      '',
      '| Bạn thấy | Làm gì |',
      '|---|---|',
      '| A | B |',
    ].join('\n'),
    fakeImage,
  );

  it('có tiêu đề từ dòng # đầu tiên, khung hình điện thoại, mã hoá UTF-8', () => {
    expect(html).toMatch(/^<!doctype html>/i);
    expect(html).toContain('<title>Hướng dẫn thử</title>');
    expect(html).toContain('<meta charset="utf-8">');
    expect(html).toContain('name="viewport"');
  });

  it('nhúng ảnh dạng data URI, giữ chữ thay thế, không còn đường dẫn ảnh tương đối', () => {
    expect(html).toContain(`src="data:image/png;base64,${PNG.toString('base64')}"`);
    expect(html).toContain('alt="Trang đầu"');
    expect(html).not.toMatch(/src="(?!data:)/);
  });

  it('không cho HTML thô trong markdown (markdown-it html: false)', () => {
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('render bảng và chữ đậm', () => {
    expect(html).toContain('<table>');
    expect(html).toContain('<strong>Lưu</strong>');
  });

  it('thiếu ảnh thì báo lỗi, không tạo file thiếu ảnh', () => {
    expect(() => renderGuide('# T\n\n![x](images/thieu.png)', fakeImage)).toThrow(/thieu\.png/);
  });

  it('không nhận đường dẫn ảnh ra ngoài thư mục images/', () => {
    expect(() => renderGuide('# T\n\n![x](../../.dev.vars)', fakeImage)).toThrow();
  });
});

describe('renderGuide với docs/operations/admin-guide.md thật', () => {
  const root = new URL('../../', import.meta.url);
  const guide = readFileSync(new URL('docs/operations/admin-guide.md', root), 'utf8');
  const html = renderGuide(guide, (file) =>
    readFileSync(new URL(`docs/operations/images/${file}`, root)),
  );

  it('mọi ảnh đều nhúng, không còn ảnh tương đối', () => {
    const images = guide.match(/!\[[^\]]*\]\(images\/[^)]+\)/g) ?? [];
    expect(images.length).toBeGreaterThan(0);
    expect(html.match(/<img src="data:image\/png;base64,/g)?.length).toBe(images.length);
    expect(html).not.toContain('src="images/');
  });

  it('tiêu đề là tiêu đề của hướng dẫn', () => {
    expect(html).toContain('<title>Hướng dẫn dùng trang quản trị</title>');
  });
});
