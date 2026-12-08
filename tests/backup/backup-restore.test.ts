// Sao lưu và khôi phục D1 chạy thật với wrangler trên D1 và R2 local (T7.3; system-architecture.md
// mục 9.5, docs/operations/runbook.md mục 3). Đây cũng là bản thử quy trình "khôi phục từ file SQL vào
// database mới". Chạy bằng `npm run test:backup` (không nằm trong `npm test`: mỗi lệnh wrangler mất
// vài giây). Mọi state nằm trong một thư mục tạm: file cấu hình wrangler đặt ở đó, nên `.wrangler/state`
// cạnh nó thay cho `.wrangler/state` của người phát triển; không lệnh nào có `--remote`.
//
// Trình tự: áp migration → nạp seed-e2e.sql và vài dòng thêm → scripts/backup.sh --local → lấy object
// từ R2 local → nhập vào một D1 local mới (qua scripts/prepare-restore.mjs) → so dữ liệu mọi bảng.
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));

// Dòng thêm ngoài seed E2E: admin_users có khoá ngoại tới readers (bảng xếp sau theo tên), một dòng
// audit_log có dấu nháy và dấu chấm phẩy trong chuỗi, và một blessing bị xoá để sqlite_sequence lớn
// hơn id lớn nhất (khôi phục phải giữ, không cấp lại id đã dùng).
const EXTRA_SQL = `
INSERT INTO admin_users (email, display_name, role, reader_id) VALUES ('meo@example.test', 'Mèo', 'reader', 'meo');
INSERT INTO audit_log (actor_email, action, entity_type, entity_id, before_json, after_json) VALUES
  ('e2e-owner@example.test', 'update', 'reader', 'meo', '{"display_name":"Mèo; cũ"}', '{"display_name":"O''Brien; mới\\nhai dòng"}');
DELETE FROM blessings WHERE id = (SELECT max(id) FROM blessings);
`;

let dir: string;
let config: string;
let restored: string;

interface Run {
  code: number;
  stdout: string;
  output: string;
}

function run(command: string, args: string[]): Promise<Run> {
  return new Promise((resolve) => {
    execFile(
      command,
      args,
      {
        cwd: root,
        maxBuffer: 64 * 1024 * 1024,
        env: { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' },
      },
      (error, stdout, stderr) =>
        resolve({
          code: error ? Number(error.code ?? 1) : 0,
          stdout,
          output: `${stdout}${stderr}`,
        }),
    );
  });
}

async function ok(command: string, args: string[]): Promise<string> {
  const result = await run(command, args);
  if (result.code !== 0) throw new Error(`${command} ${args.join(' ')}\n${result.output}`);
  return result.stdout;
}

const wrangler = (...args: string[]) => ok('npx', ['wrangler', ...args, '-c', config]);

/** Kết quả JSON của `wrangler d1 execute --local --json`; `persist` rỗng là D1 gốc. */
async function query(sql: string, persist?: string): Promise<Record<string, unknown>[][]> {
  const where = persist ? ['--persist-to', persist] : [];
  const out = await wrangler(
    'd1',
    'execute',
    'DB',
    '--local',
    ...where,
    '--json',
    '--command',
    sql,
  );
  return (JSON.parse(out) as { results: Record<string, unknown>[] }[]).map((r) => r.results);
}

/** Mọi dòng của mọi bảng (trừ bảng nội bộ `_cf_*`), mỗi bảng sắp theo JSON để so không phụ thuộc thứ tự. */
async function snapshot(persist?: string): Promise<Record<string, string[]>> {
  const [tables] = await query(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' ORDER BY name",
    persist,
  );
  const names = tables.map((t) => String(t.name));
  const results = await query(names.map((n) => `SELECT * FROM "${n}"`).join('; '), persist);
  return Object.fromEntries(
    names.map((n, i) => [n, results[i].map((row) => JSON.stringify(row)).sort()]),
  );
}

const counts = (snap: Record<string, string[]>) =>
  Object.fromEntries(Object.entries(snap).map(([table, rows]) => [table, rows.length]));

let objectKey: string;
let fetched: string;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'tmt-backup-'));
  config = join(dir, 'wrangler.jsonc');
  restored = join(dir, 'restored');
  writeFileSync(
    config,
    JSON.stringify({
      name: 'tmt-backup-test',
      compatibility_date: '2026-12-01',
      d1_databases: [
        {
          binding: 'DB',
          database_name: 'tmt-content',
          database_id: '00000000-0000-0000-0000-000000000000',
          migrations_dir: join(root, 'migrations'),
        },
      ],
    }),
  );
  writeFileSync(join(dir, 'extra.sql'), EXTRA_SQL);

  await wrangler('d1', 'migrations', 'apply', 'DB', '--local');
  await wrangler('d1', 'execute', 'DB', '--local', '--file', 'tests/e2e/fixtures/seed-e2e.sql');
  await wrangler('d1', 'execute', 'DB', '--local', '--file', join(dir, 'extra.sql'));

  const backup = await ok('bash', ['scripts/backup.sh', '--local', '--config', config]);
  objectKey = /Đã sao lưu (tmt-backups\/d1\/backup-\d{4}-\d{2}-\d{2}\.sql) \(\d+ byte\)/.exec(
    backup,
  )![1];
  fetched = join(dir, 'fetched.sql');
  await wrangler('r2', 'object', 'get', objectKey, '--file', fetched, '--local');
}, 120_000);

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe('sao lưu D1 vào R2 rồi khôi phục vào D1 mới (local)', () => {
  it('object nằm ở tmt-backups/d1/ với tên ngày UTC hôm nay', () => {
    expect(objectKey).toBe(`tmt-backups/d1/backup-${new Date().toISOString().slice(0, 10)}.sql`);
  });

  it('bản xuất có d1_migrations và sqlite_sequence, không có bảng nội bộ _cf_*', () => {
    const sql = readFileSync(fetched, 'utf8');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS "d1_migrations"');
    expect(sql).toContain('INSERT INTO "d1_migrations"');
    expect(sql).toContain('INSERT INTO "sqlite_sequence"');
    expect(sql).not.toMatch(/_cf_/i);
  });

  // Mốc canh: test này đỏ nếu wrangler/Miniflare bắt đầu xếp bản xuất theo khoá ngoại. Khi đó bản xuất
  // nhập thẳng được; sửa test này và runbook mục 3.4 theo hành vi mới, không nới lỏng đường khôi phục
  // (prepare-restore.mjs vẫn đúng với bản xuất đã xếp sẵn).
  it('nhập thẳng bản xuất vào D1 rỗng → lỗi "no such table" (lý do cần prepare-restore.mjs)', async () => {
    const result = await run('npx', [
      'wrangler',
      'd1',
      'execute',
      'DB',
      '--local',
      '--persist-to',
      join(dir, 'raw'),
      '--file',
      fetched,
      '-c',
      config,
    ]);
    expect(result.code).not.toBe(0);
    expect(result.output).toMatch(/no such table: main\.readers/);
  });

  it('prepare-restore.mjs rồi nhập vào D1 rỗng → mọi bảng cùng số dòng và cùng dữ liệu', async () => {
    const prepared = join(dir, 'restore.sql');
    await ok('node', ['scripts/prepare-restore.mjs', fetched, prepared]);
    await wrangler('d1', 'execute', 'DB', '--local', '--persist-to', restored, '--file', prepared);

    const before = await snapshot();
    const after = await snapshot(restored);
    expect(counts(after)).toEqual(counts(before));
    expect(after).toEqual(before);
    // Có dữ liệu thật, không phải hai database rỗng giống nhau.
    expect(counts(before)).toMatchObject({ readers: 3, admin_users: 2, audit_log: 1 });
    expect(before.d1_migrations.length).toBeGreaterThan(0);

    // Khoá ngoại vẫn đúng; id tự tăng không cấp lại id blessing đã xoá.
    expect((await query('PRAGMA foreign_key_check', restored))[0]).toEqual([]);
    const [[seq]] = await query(
      "SELECT seq, (SELECT max(id) FROM blessings) AS max_id FROM sqlite_sequence WHERE name = 'blessings'",
      restored,
    );
    expect(Number(seq.seq)).toBeGreaterThan(Number(seq.max_id));
  });

  it('D1 đã khôi phục giữ lịch sử migration: áp migration không còn gì để áp', async () => {
    const out = await wrangler(
      'd1',
      'migrations',
      'apply',
      'DB',
      '--local',
      '--persist-to',
      restored,
    );
    expect(out).toMatch(/No migrations to apply/);
  });
});
