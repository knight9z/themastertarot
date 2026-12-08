// scripts/backup.sh (T7.3; system-architecture.md mục 9.5, TD-23): xuất D1, ghi vào R2 `tmt-backups`,
// đọc lại để kiểm. Test chạy script thật bằng bash, với một `npx` giả đặt đầu PATH: `npx` giả ghi lại
// đối số của mỗi lần gọi wrangler và làm giả export/put/get theo biến FAKE_*. Lần chạy thật với wrangler
// (D1 và R2 local) nằm ở tests/backup/ (`npm run test:backup`).
import { execFile } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../../scripts/backup.sh', import.meta.url));
const TOKEN = 'cf-api-token-khong-duoc-in-0123456789';
const EXPORT_SQL = 'PRAGMA defer_foreign_keys=TRUE;\nCREATE TABLE `topics` (`id` text);\n';

// `npx` giả: `npx wrangler <lệnh…>`. Mỗi lần gọi ghi một dòng đối số (cách nhau bằng tab) vào
// $FAKE_DIR/calls; object R2 lưu thành file trong $FAKE_DIR/r2/ theo key đã thay `/` bằng `_`.
const FAKE_NPX = String.raw`#!/usr/bin/env bash
set -u
printf '%s\t' "$@" >> "$FAKE_DIR/calls"; printf '\n' >> "$FAKE_DIR/calls"
[[ "$1" == wrangler ]] || exit 99
shift
out=""; file=""
args=("$@")
for ((i = 0; i < ${'$'}{#args[@]}; i++)); do
  case "${'$'}{args[i]}" in
    --output) out="${'$'}{args[i+1]}" ;;
    --file) file="${'$'}{args[i+1]}" ;;
  esac
done
case "$1 $2" in
  "d1 export")
    [[ -n "${'$'}{FAKE_EXPORT_FAIL:-}" ]] && { echo "export lỗi" >&2; exit 1; }
    printf '%s' "$FAKE_EXPORT_CONTENT" > "$out"
    echo "You can also download your export from the following URL manually. This link will be valid for one hour: https://d1-exports.example.invalid/x.sql?X-Amz-Signature=chu-ky-bi-mat"
    ;;
  "r2 object")
    key="${'$'}{4//\//_}"
    if [[ "$3" == put ]]; then
      [[ -n "${'$'}{FAKE_PUT_FAIL:-}" ]] && { echo "put lỗi" >&2; exit 1; }
      cp "$file" "$FAKE_DIR/r2/$key"
    else
      [[ -n "${'$'}{FAKE_GET_FAIL:-}" ]] && { echo "get lỗi" >&2; exit 1; }
      cp "$FAKE_DIR/r2/$key" "$file"
      case "${'$'}{FAKE_GET_MODE:-}" in
        truncate) printf 'x' > "$file" ;;
        corrupt) tr 'a-z' 'A-Z' < "$FAKE_DIR/r2/$key" > "$file" ;;
      esac
    fi
    ;;
  *) exit 98 ;;
esac
`;

let fakeDir: string;

beforeEach(() => {
  fakeDir = mkdtempSync(join(tmpdir(), 'tmt-backup-unit-'));
  writeFileSync(join(fakeDir, 'npx'), FAKE_NPX);
  chmodSync(join(fakeDir, 'npx'), 0o755);
  writeFileSync(join(fakeDir, 'calls'), '');
  mkdirSync(join(fakeDir, 'r2'));
});

afterEach(() => {
  rmSync(fakeDir, { recursive: true, force: true });
});

interface Result {
  code: number;
  output: string;
}

function backup(args: string[], env: Record<string, string> = {}): Promise<Result> {
  return new Promise((resolve) => {
    execFile(
      'bash',
      [script, ...args],
      {
        env: {
          ...process.env,
          PATH: `${fakeDir}:${process.env.PATH}`,
          FAKE_DIR: fakeDir,
          FAKE_EXPORT_CONTENT: EXPORT_SQL,
          CLOUDFLARE_API_TOKEN: TOKEN,
          ...env,
        },
      },
      (error, stdout, stderr) =>
        resolve({ code: error ? Number(error.code ?? 1) : 0, output: `${stdout}${stderr}` }),
    );
  });
}

/** Đối số của các lần gọi `npx wrangler …`, mỗi lần một mảng (bỏ chữ `wrangler`). */
function calls(): string[][] {
  return readFileSync(join(fakeDir, 'calls'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split('\t').filter(Boolean).slice(1));
}

const r2Dir = () => join(fakeDir, 'r2');
const today = () => new Date().toISOString().slice(0, 10);

describe('scripts/backup.sh', () => {
  it('--remote: export DB, put rồi get đúng key tmt-backups/d1/backup-<ngày UTC>.sql, đều có --remote', async () => {
    const { code, output } = await backup(['--remote']);
    expect(code).toBe(0);
    const [exportCall, putCall, getCall] = calls();
    expect(calls()).toHaveLength(3);

    expect(exportCall.slice(0, 3)).toEqual(['d1', 'export', 'DB']);
    expect(putCall.slice(0, 4)).toEqual([
      'r2',
      'object',
      'put',
      `tmt-backups/d1/backup-${today()}.sql`,
    ]);
    expect(getCall.slice(0, 4)).toEqual([
      'r2',
      'object',
      'get',
      `tmt-backups/d1/backup-${today()}.sql`,
    ]);
    for (const call of [exportCall, putCall, getCall]) {
      expect(call).toContain('--remote');
      expect(call).not.toContain('--local');
      // Ghim cấu hình gốc (phòng khi wrangler sau này cho lệnh d1/r2 theo chuyển hướng của build).
      expect(call.join(' ')).toContain('-c wrangler.jsonc');
    }
    // File gửi lên đúng là file vừa xuất.
    const exported = exportCall[exportCall.indexOf('--output') + 1];
    expect(putCall[putCall.indexOf('--file') + 1]).toBe(exported);
    expect(readFileSync(join(r2Dir(), `tmt-backups_d1_backup-${today()}.sql`), 'utf8')).toBe(
      EXPORT_SQL,
    );

    expect(output).toContain(`tmt-backups/d1/backup-${today()}.sql`);
    expect(output).toContain(`${Buffer.byteLength(EXPORT_SQL)} byte`);
  });

  it('--local: mọi lệnh wrangler có --local, không có --remote; --config đổi file cấu hình', async () => {
    const { code } = await backup(['--local', '--config', '/tmp/khac/wrangler.jsonc']);
    expect(code).toBe(0);
    expect(calls()).toHaveLength(3);
    for (const call of calls()) {
      expect(call).toContain('--local');
      expect(call).not.toContain('--remote');
      expect(call.join(' ')).toContain('-c /tmp/khac/wrangler.jsonc');
    }
  });

  it('ẩn URL trong log của wrangler (signed URL tải bản xuất), không in API token', async () => {
    const { code, output } = await backup(['--remote']);
    expect(code).toBe(0);
    expect(output).not.toContain('d1-exports.example.invalid');
    expect(output).not.toContain('chu-ky-bi-mat');
    expect(output).toContain('<URL đã ẩn>');
    expect(output).not.toContain(TOKEN);
  });

  it('xuất D1 lỗi → mã 1, không ghi lên R2', async () => {
    const { code, output } = await backup(['--remote'], { FAKE_EXPORT_FAIL: '1' });
    expect(code).toBe(1);
    expect(calls()).toHaveLength(1);
    expect(output).toMatch(/Xuất D1 thất bại/);
  });

  it('file xuất rỗng hoặc không có CREATE TABLE → mã 1, không ghi lên R2', async () => {
    for (const content of ['', 'PRAGMA defer_foreign_keys=TRUE;\n']) {
      writeFileSync(join(fakeDir, 'calls'), '');
      const { code, output } = await backup(['--remote'], { FAKE_EXPORT_CONTENT: content });
      expect(code).toBe(1);
      expect(calls()).toHaveLength(1);
      expect(output).toMatch(/không có CREATE TABLE/);
    }
  });

  it('ghi lên R2 lỗi → mã 1', async () => {
    const { code, output } = await backup(['--remote'], { FAKE_PUT_FAIL: '1' });
    expect(code).toBe(1);
    expect(calls()).toHaveLength(2);
    expect(output).toMatch(/Ghi lên R2 thất bại/);
  });

  it('đọc lại object lỗi → mã 1', async () => {
    const { code, output } = await backup(['--remote'], { FAKE_GET_FAIL: '1' });
    expect(code).toBe(1);
    expect(output).toMatch(/Đọc lại object thất bại/);
  });

  it('object đọc lại khác kích thước → mã 1, in hai kích thước', async () => {
    const { code, output } = await backup(['--remote'], { FAKE_GET_MODE: 'truncate' });
    expect(code).toBe(1);
    expect(output).toMatch(/khác kích thước/);
    expect(output).toContain(`${Buffer.byteLength(EXPORT_SQL)}`);
  });

  it('object đọc lại cùng kích thước nhưng khác nội dung → mã 1', async () => {
    const { code, output } = await backup(['--remote'], { FAKE_GET_MODE: 'corrupt' });
    expect(code).toBe(1);
    expect(output).toMatch(/khác nội dung/);
  });

  it.each([
    [[]],
    [['--remote', '--local']],
    [['--remote', '--remote']],
    [['--production']],
    [['--local', '--config']],
    [['--local', '--config', '']],
  ])('đối số %j → mã 2, in cách dùng, không gọi wrangler', async (args) => {
    const { code, output } = await backup(args);
    expect(code).toBe(2);
    expect(output).toContain('scripts/backup.sh --remote|--local');
    expect(calls()).toHaveLength(0);
  });
});
