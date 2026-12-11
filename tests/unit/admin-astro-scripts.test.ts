// Script `<script>` của component .astro trong src/components/admin/ (review toàn nhánh #103): thư mục
// này khớp `include` của @astrojs/preact (astro.config.mjs), nên module script của các file .astro ở
// đây đi qua bộ biến đổi JSX của Preact thay vì bộ bỏ kiểu TypeScript. Cú pháp kiểu nào cũng hỏng; phần
// lớn làm build lỗi, riêng generic khi gọi hàm (`querySelectorAll<HTMLElement>('…')`) vẫn là JS hợp lệ
// (`(a < B) > ('…')`) nên build qua mà script ném lỗi lúc chạy. Script ở đây chỉ dùng JS thuần, kiểm
// kiểu phần tử bằng `instanceof`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ADMIN_DIR = join(import.meta.dirname, '../../src/components/admin');

/** Thân các thẻ `<script>` được Astro xử lý (bỏ `is:inline`, JSON). */
function processedScripts(source: string): string[] {
  return [...source.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .filter((m) => !/is:inline|type=/.test(m[1] ?? ''))
    .map((m) => m[2] ?? '');
}

const files = readdirSync(ADMIN_DIR).filter((name) => name.endsWith('.astro'));

describe('script của component .astro quản trị không dùng generic TypeScript', () => {
  it('có ít nhất AuditLog và AccessGate để kiểm', () => {
    const withScript = files.filter(
      (name) => processedScripts(readFileSync(join(ADMIN_DIR, name), 'utf8')).length > 0,
    );
    expect(withScript).toEqual(expect.arrayContaining(['AccessGate.astro', 'AuditLog.astro']));
  });

  it.each(files)('%s', (name) => {
    for (const script of processedScripts(readFileSync(join(ADMIN_DIR, name), 'utf8'))) {
      expect(script).not.toMatch(/<[A-Z][\w.]*(?:\[\])?>\s*\(/);
    }
  });
});
