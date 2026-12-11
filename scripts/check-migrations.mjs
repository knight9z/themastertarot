// `npm run db:check` (WB3 #19): schema Drizzle (src/server/db/schema.ts) khớp migrations/. Test unit và
// workers áp migrations/ chứ không đọc schema.ts, nên sửa schema mà quên `npm run db:generate` vẫn qua
// mọi test. Lệnh chạy `drizzle-kit generate` rồi so migrations/ trước và sau: có file mới, file sửa hay
// file mất thì thoát mã 1 (file drizzle-kit vừa sinh để lại cho người sửa xem và commit). So nội dung
// trước/sau thay vì `git status` để migration chưa commit trên máy local không làm lệnh lỗi.
// Không bao giờ chờ bàn phím (WB5 M9): stdin của drizzle-kit là `ignore` nên câu hỏi đổi tên cột/bảng
// lỗi ngay thay vì treo job CI, và có timeout. drizzle-kit 0.31 thoát mã 0 cả khi lỗi hay khi cần
// hỏi, nên "khớp" chỉ khi nó báo "No schema changes" và không file nào đổi.
// Công cụ chạy bằng Node, không phải code của Worker.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Trần thời gian của `drizzle-kit generate` (bình thường vài giây). */
export const GENERATE_TIMEOUT_MS = 120_000;
const NO_CHANGES = 'No schema changes';
const DRIZZLE_KIT = fileURLToPath(new URL('../node_modules/drizzle-kit/bin.cjs', import.meta.url));
const HOW_TO_FIX =
  'Chạy `npm run db:generate` trên máy local (trả lời câu hỏi nếu có, vd. đổi tên cột hoặc bảng), ' +
  'xem lại migration vừa sinh rồi commit cùng thay đổi schema.';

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

/**
 * Chạy `drizzle-kit generate` với stdin `ignore` (không TTY: câu hỏi lỗi ngay) và timeout.
 * @param {{ cwd?: string, args?: string[], env?: NodeJS.ProcessEnv, timeout?: number }} [options]
 */
export function generate({
  cwd = process.cwd(),
  args = [],
  env = process.env,
  timeout = GENERATE_TIMEOUT_MS,
} = {}) {
  return spawnSync(process.execPath, [DRIZZLE_KIT, 'generate', ...args], {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    timeout,
  });
}

/**
 * Kết luận của db:check từ kết quả chạy drizzle-kit và các file migrations/ đã đổi.
 * @param {{ status: number | null, signal?: NodeJS.Signals | null, error?: Error, stdout?: string | null, changed: string[] }} run
 * @returns {{ ok: boolean, code: number, message: string }}
 */
export function verdict({ status, signal, error, stdout, changed }) {
  const fail = (/** @type {string} */ message, code = 1) => ({ ok: false, code, message });
  if (error) {
    const timedOut = /** @type {NodeJS.ErrnoException} */ (error).code === 'ETIMEDOUT';
    return fail(
      timedOut
        ? `db:check: drizzle-kit generate chưa xong sau ${GENERATE_TIMEOUT_MS / 1000} giây, đã dừng. ${HOW_TO_FIX}`
        : `db:check: không chạy được drizzle-kit generate: ${error.message}`,
    );
  }
  if (status === null)
    return fail(`db:check: drizzle-kit generate bị dừng (${signal ?? 'không rõ'}).`);
  if (status !== 0) return fail(`db:check: drizzle-kit generate lỗi (mã ${status}).`, status);
  if (changed.length > 0) {
    return fail(
      `db:check: schema.ts khác migrations/; drizzle-kit generate đã đổi:\n- ${changed.join('\n- ')}\n` +
        'Xem lại migration vừa sinh rồi commit cùng thay đổi schema.',
    );
  }
  if (!(stdout ?? '').includes(NO_CHANGES)) {
    return fail(
      'db:check: drizzle-kit generate không báo "No schema changes" mà cũng không sinh file: nó cần ' +
        'hỏi (đổi tên cột hoặc bảng) hoặc đã lỗi (xem dòng lỗi phía trên). ' +
        HOW_TO_FIX,
    );
  }
  return { ok: true, code: 0, message: 'db:check: schema.ts khớp migrations/.' };
}

function main() {
  const dir = 'migrations';
  const before = snapshot(dir);
  const run = generate();
  process.stdout.write(run.stdout ?? '');
  process.stderr.write(run.stderr ?? '');
  const result = verdict({ ...run, changed: changedFiles(before, snapshot(dir)) });
  if (!result.ok) {
    console.error(result.message);
    process.exit(result.code);
  }
  console.log(result.message);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
