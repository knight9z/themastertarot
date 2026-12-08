// `npm run db:check` (WB3 #19): schema Drizzle (src/server/db/schema.ts) khớp migrations/. Test unit và
// workers áp migrations/ chứ không đọc schema.ts, nên sửa schema mà quên `npm run db:generate` vẫn qua
// mọi test. Lệnh chạy `drizzle-kit generate` rồi so migrations/ trước và sau: có file mới, file sửa hay
// file mất thì thoát mã 1 (file drizzle-kit vừa sinh để lại cho người sửa xem và commit). So nội dung
// trước/sau thay vì `git status` để migration chưa commit trên máy local không làm lệnh lỗi.
// Công cụ chạy bằng Node, không phải code của Worker.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Băm SHA-256 mọi file trong thư mục (đệ quy), khoá là đường dẫn tương đối dùng `/`.
 * @param {string} dir
 * @returns {Map<string, string>}
 */
export function snapshot(dir) {
  const files = new Map();
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const hash = createHash('sha256').update(readFileSync(path)).digest('hex');
    files.set(relative(dir, path).split(sep).join('/'), hash);
  }
  return files;
}

/**
 * File thêm, sửa hoặc mất giữa hai lần chụp, theo thứ tự tên.
 * @param {Map<string, string>} before
 * @param {Map<string, string>} after
 * @returns {string[]}
 */
export function changedFiles(before, after) {
  const names = new Set([...before.keys(), ...after.keys()]);
  return [...names].filter((name) => before.get(name) !== after.get(name)).sort();
}

function main() {
  const dir = 'migrations';
  const before = snapshot(dir);
  const result = spawnSync('npx', ['--no-install', 'drizzle-kit', 'generate'], {
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    console.error('db:check: drizzle-kit generate lỗi.');
    process.exit(result.status ?? 1);
  }
  const changed = changedFiles(before, snapshot(dir));
  if (changed.length > 0) {
    console.error(
      `db:check: schema.ts khác migrations/; drizzle-kit generate đã đổi:\n- ${changed.join('\n- ')}\n` +
        'Xem lại migration vừa sinh rồi commit cùng thay đổi schema.',
    );
    process.exit(1);
  }
  console.log('db:check: schema.ts khớp migrations/.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
