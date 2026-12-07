// Ranh giới island (Global Constraints, system-architecture.md): island được import mọi thứ trong
// `src/components/admin/**`, nên cả cây này (kể cả component .astro) không import `src/server/`,
// `src/config/`, `cloudflare:workers`. Dữ liệu từ server đi vào qua props (dựng ở trang hoặc layout).
// Luật ESLint `no-restricted-imports` (eslint.config.js, T5.8) chặn cùng phạm vi lúc soạn code; test
// này bổ sung phần luật không thấy (import động) và hai chiều còn lại dưới đây.
// Hai chiều còn lại: mọi thứ island được import ngoài cây này (`src/shared/**`, `src/i18n/**`) cũng
// không import server; và `src/server/**`, `src/config/**` không import ngược từ `components/`.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '../../src');
const ROOT = join(SRC, 'components/admin');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(astro|tsx?|jsx?)$/.test(entry.name) ? [path] : [];
  });
}

// Specifier của import tĩnh, import động hoặc import chỉ để chạy.
const IMPORT_SPECIFIER = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g;

/** Thư mục `server`, `config` (kể cả `../config` trỏ vào index) hoặc `cloudflare:workers`. */
const SERVER_ONLY = /(?:^|\/)(?:server|config)(?:\/|$)|^cloudflare:workers$/;
const COMPONENTS = /(?:^|\/)components(?:\/|$)/;

function importsMatching(file: string, pattern: RegExp): string[] {
  const source = readFileSync(file, 'utf8');
  return [...source.matchAll(IMPORT_SPECIFIER)]
    .map((m) => m[1] ?? '')
    .filter((specifier) => pattern.test(specifier));
}

function filesUnder(...dirs: string[]): [string, string][] {
  return dirs.flatMap((dir) =>
    sourceFiles(join(SRC, dir)).map((f): [string, string] => [relative(SRC, f), f]),
  );
}

describe('src/components/admin/** an toàn cho island', () => {
  const files = sourceFiles(ROOT);

  it('có file để kiểm', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(files.map((f) => [relative(ROOT, f), f]))(
    '%s không import src/server/, src/config/, cloudflare:workers',
    (_name, file) => {
      expect(importsMatching(file, SERVER_ONLY)).toEqual([]);
    },
  );
});

describe('src/shared/**, src/i18n/** (island được import) an toàn cho island', () => {
  const files = filesUnder('shared', 'i18n');

  it('có file để kiểm', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(files)('%s không import src/server/, src/config/, cloudflare:workers', (_name, file) => {
    expect(importsMatching(file, SERVER_ONLY)).toEqual([]);
  });
});

describe('src/server/**, src/config/** không import ngược từ components/', () => {
  const files = filesUnder('server', 'config');

  it('có file để kiểm', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(files)('%s không import components/', (_name, file) => {
    expect(importsMatching(file, COMPONENTS)).toEqual([]);
  });
});
