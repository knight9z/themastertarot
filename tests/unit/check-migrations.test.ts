// `npm run db:check` (WB3 #19): drizzle-kit generate không được sinh hay sửa file nào trong migrations/.
// WB5 M9: lệnh không bao giờ chờ bàn phím (stdin `ignore`, có timeout) và không báo "khớp" khi
// drizzle-kit không chạy xong (drizzle-kit 0.31 thoát mã 0 cả khi lỗi hay khi cần hỏi đổi tên).
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  changedFiles,
  generate,
  GENERATE_TIMEOUT_MS,
  snapshot,
  verdict,
} from '../../scripts/check-migrations.mjs';

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempMigrations(): string {
  const dir = mkdtempSync(join(tmpdir(), 'tmt-migrations-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'meta'));
  writeFileSync(join(dir, '0000_a.sql'), 'CREATE TABLE a (id integer);');
  writeFileSync(join(dir, 'meta', '_journal.json'), '{"entries":[]}');
  return dir;
}

describe('snapshot và changedFiles', () => {
  it('không đổi gì thì không có file đổi', () => {
    const dir = tempMigrations();
    expect(changedFiles(snapshot(dir), snapshot(dir))).toEqual([]);
  });

  it('file mới, file sửa (kể cả trong meta/), file mất đều được liệt kê, theo thứ tự tên', () => {
    const dir = tempMigrations();
    const before = snapshot(dir);
    writeFileSync(join(dir, '0001_b.sql'), 'CREATE TABLE b (id integer);');
    writeFileSync(join(dir, 'meta', '_journal.json'), '{"entries":[1]}');
    rmSync(join(dir, '0000_a.sql'));
    expect(changedFiles(before, snapshot(dir))).toEqual([
      '0000_a.sql',
      '0001_b.sql',
      'meta/_journal.json',
    ]);
  });
});

describe('verdict', () => {
  const noChanges = '1 tables\nNo schema changes, nothing to migrate 😴\n';

  it('drizzle-kit báo không có thay đổi và không file nào đổi → khớp', () => {
    expect(verdict({ status: 0, stdout: noChanges, changed: [] })).toEqual({
      ok: true,
      code: 0,
      message: 'db:check: schema.ts khớp migrations/.',
    });
  });

  it('có file đổi → lỗi, liệt kê file', () => {
    const result = verdict({
      status: 0,
      stdout: 'Your SQL migration file',
      changed: ['0003_x.sql'],
    });
    expect(result.ok).toBe(false);
    expect(result.code).toBe(1);
    expect(result.message).toContain('- 0003_x.sql');
  });

  it('thoát mã 0 mà không báo "No schema changes" và không sinh file (cần hỏi đổi tên, hay lỗi) → lỗi, chỉ cách sửa', () => {
    const result = verdict({ status: 0, stdout: '', changed: [] });
    expect(result.ok).toBe(false);
    expect(result.code).toBe(1);
    expect(result.message).toContain('npm run db:generate');
  });

  it('quá thời gian hoặc không chạy được → lỗi nêu lý do', () => {
    const timeout = verdict({
      status: null,
      error: Object.assign(new Error('spawnSync node ETIMEDOUT'), { code: 'ETIMEDOUT' }),
      stdout: '',
      changed: [],
    });
    expect(timeout.ok).toBe(false);
    expect(timeout.message).toContain(`${GENERATE_TIMEOUT_MS / 1000} giây`);
    const killed = verdict({ status: null, signal: 'SIGTERM', stdout: '', changed: [] });
    expect(killed.ok).toBe(false);
    expect(killed.message).toContain('SIGTERM');
  });

  it('mã thoát khác 0 → lỗi với đúng mã đó', () => {
    const result = verdict({ status: 3, stdout: '', changed: [] });
    expect(result).toMatchObject({ ok: false, code: 3 });
  });
});

describe('generate chạy drizzle-kit thật, không chờ bàn phím', () => {
  it('đổi tên cột (drizzle-kit cần hỏi) → kết thúc ngay, không sinh file, verdict lỗi', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tmt-drizzle-'));
    dirs.push(dir);
    const schema = (column: string) =>
      "import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';\n" +
      `export const a = sqliteTable('a', { id: integer('id').primaryKey(), ${column}: text('${column}') });\n`;
    const args = ['--dialect', 'sqlite', '--schema', './schema.ts', '--out', './mig'];
    // Schema ở thư mục tạm vẫn tìm được drizzle-orm của repo.
    const env = { ...process.env, NODE_PATH: join(process.cwd(), 'node_modules') };

    writeFileSync(join(dir, 'schema.ts'), schema('foo'));
    const first = generate({ cwd: dir, args, env });
    expect(first.status).toBe(0);
    const before = snapshot(join(dir, 'mig'));
    expect([...before.keys()].filter((f) => f.endsWith('.sql'))).toHaveLength(1);

    const same = generate({ cwd: dir, args, env });
    expect(verdict({ ...same, changed: changedFiles(before, snapshot(join(dir, 'mig'))) }).ok).toBe(
      true,
    );

    writeFileSync(join(dir, 'schema.ts'), schema('bar'));
    const renamed = generate({ cwd: dir, args, env });
    const changed = changedFiles(before, snapshot(join(dir, 'mig')));
    expect(changed).toEqual([]);
    expect(readdirSync(join(dir, 'mig')).filter((f) => f.endsWith('.sql'))).toHaveLength(1);
    const result = verdict({ ...renamed, changed });
    expect(result.ok).toBe(false);
    expect(result.message).toContain('npm run db:generate');
  }, 60_000);
});
