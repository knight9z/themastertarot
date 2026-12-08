// `npm run db:check` (WB3 #19): drizzle-kit generate không được sinh hay sửa file nào trong migrations/.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { changedFiles, snapshot } from '../../scripts/check-migrations.mjs';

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
