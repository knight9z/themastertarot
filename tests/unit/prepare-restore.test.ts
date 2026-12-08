// scripts/prepare-restore.mjs (T7.3): sắp lại file `wrangler d1 export` để nhập được vào một D1 rỗng.
// Bản xuất xếp bảng theo tên, mỗi bảng CREATE TABLE rồi INSERT; INSERT vào bảng con (vd. admin_users có
// khoá ngoại tới readers) chạy trước khi bảng cha được tạo thì D1 báo "no such table: main.readers".
// Lần nhập thật trên D1 local nằm ở tests/backup/ (`npm run test:backup`).
import { describe, expect, it } from 'vitest';
import { prepareRestore, splitStatements } from '../../scripts/prepare-restore.mjs';

const EXPORT = [
  'PRAGMA defer_foreign_keys=TRUE;',
  'CREATE TABLE IF NOT EXISTS "d1_migrations"(\n\t\tid INTEGER PRIMARY KEY AUTOINCREMENT,\n\t\tname TEXT UNIQUE\n);',
  `INSERT INTO "d1_migrations" ("id","name") VALUES(1,'0000_premium_shaman.sql');`,
  'CREATE TABLE `admin_users` (\n\t`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,\n\t`reader_id` text,\n\tFOREIGN KEY (`reader_id`) REFERENCES `readers`(`id`)\n);',
  `INSERT INTO "admin_users" ("id","reader_id") VALUES(1,'meo');`,
  'CREATE TABLE `readers` (\n\t`id` text PRIMARY KEY NOT NULL\n);',
  `INSERT INTO "readers" ("id") VALUES('meo');`,
  'DELETE FROM sqlite_sequence;',
  `INSERT INTO "sqlite_sequence" ("name","seq") VALUES('admin_users',1);`,
  'CREATE INDEX `idx_x` ON `readers` (`id`);',
].join('\n');

describe('splitStatements', () => {
  it('tách theo dấu ; ngoài chuỗi; giữ nguyên ; và xuống dòng trong chuỗi, kể cả dấu nháy kép đôi', () => {
    const sql = `INSERT INTO "t" ("a") VALUES('x; y'' ;z\nhai dòng');\nINSERT INTO "t;1" ("a") VALUES("q;");CREATE TABLE \`a;b\` (c);`;
    expect(splitStatements(sql)).toEqual([
      `INSERT INTO "t" ("a") VALUES('x; y'' ;z\nhai dòng')`,
      `INSERT INTO "t;1" ("a") VALUES("q;")`,
      'CREATE TABLE `a;b` (c)',
    ]);
  });

  it('bỏ qua ; trong chú thích -- và /* */; bỏ câu rỗng', () => {
    const sql =
      'CREATE TABLE a (\n  b text -- ghi chú; có dấu chấm phẩy\n, c /* x; y */ text);\n;\n  ;';
    expect(splitStatements(sql)).toEqual([
      'CREATE TABLE a (\n  b text -- ghi chú; có dấu chấm phẩy\n, c /* x; y */ text)',
    ]);
  });
});

describe('prepareRestore', () => {
  it('PRAGMA đầu tiên, rồi mọi CREATE TABLE theo thứ tự cũ, rồi các câu còn lại theo thứ tự cũ', () => {
    const { sql, tables, skipped } = prepareRestore(EXPORT);
    const order = splitStatements(sql).map((s) => s.split('\n')[0]);
    expect(order).toEqual([
      'PRAGMA defer_foreign_keys=TRUE',
      'CREATE TABLE IF NOT EXISTS "d1_migrations"(',
      'CREATE TABLE `admin_users` (',
      'CREATE TABLE `readers` (',
      `INSERT INTO "d1_migrations" ("id","name") VALUES(1,'0000_premium_shaman.sql')`,
      `INSERT INTO "admin_users" ("id","reader_id") VALUES(1,'meo')`,
      `INSERT INTO "readers" ("id") VALUES('meo')`,
      'DELETE FROM sqlite_sequence',
      `INSERT INTO "sqlite_sequence" ("name","seq") VALUES('admin_users',1)`,
      'CREATE INDEX `idx_x` ON `readers` (`id`)',
    ]);
    expect(tables).toEqual(['d1_migrations', 'admin_users', 'readers']);
    expect(skipped).toEqual([]);
    expect(sql.endsWith(';\n')).toBe(true);
  });

  it('không có PRAGMA defer_foreign_keys → thêm vào đầu (D1 kiểm khoá ngoại khi giao dịch kết thúc)', () => {
    const { sql } = prepareRestore('CREATE TABLE a (b text);\nINSERT INTO "a" ("b") VALUES(1);');
    expect(splitStatements(sql)[0]).toBe('PRAGMA defer_foreign_keys=TRUE');
  });

  it('bỏ bảng nội bộ _cf_* của D1 (không tạo hay ghi được), báo tên bảng đã bỏ', () => {
    const { sql, tables, skipped } = prepareRestore(
      [
        'CREATE TABLE _cf_KV (key TEXT PRIMARY KEY, value BLOB);',
        `INSERT INTO "_cf_KV" ("key","value") VALUES('a',X'00');`,
        'CREATE TABLE `topics` (`id` text);',
        `INSERT INTO "topics" ("id") VALUES('cong-viec');`,
      ].join('\n'),
    );
    expect(sql).not.toContain('_cf_KV');
    expect(tables).toEqual(['topics']);
    expect(skipped).toEqual(['_cf_KV']);
  });

  it('file không có CREATE TABLE → lỗi', () => {
    expect(() => prepareRestore('PRAGMA defer_foreign_keys=TRUE;')).toThrow(/CREATE TABLE/);
  });
});
