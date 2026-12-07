// Ranh giới island (Global Constraints, system-architecture.md): island được import mọi thứ trong
// `src/components/admin/**`, nên cả cây này (kể cả component .astro) không import `src/server/`,
// `src/config/`, `cloudflare:workers`. Dữ liệu từ server đi vào qua props (dựng ở trang hoặc layout).
// T5.8 thêm luật ESLint `no-restricted-imports` cùng phạm vi; test này giữ ranh giới tới lúc đó.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '../../src/components/admin');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(astro|tsx?|jsx?)$/.test(entry.name) ? [path] : [];
  });
}

// Specifier của import tĩnh, import động hoặc import chỉ để chạy: `…/server/…`, `…/config/…`,
// `cloudflare:workers`.
const FORBIDDEN =
  /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]*\/(?:server|config)\/[^'"]*|cloudflare:workers)['"]/g;

describe('src/components/admin/** an toàn cho island', () => {
  const files = sourceFiles(ROOT);

  it('có file để kiểm', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(files.map((f) => [relative(ROOT, f), f]))(
    '%s không import src/server/, src/config/, cloudflare:workers',
    (_name, file) => {
      const source = readFileSync(file, 'utf8');
      expect([...source.matchAll(FORBIDDEN)].map((m) => m[1])).toEqual([]);
    },
  );
});
