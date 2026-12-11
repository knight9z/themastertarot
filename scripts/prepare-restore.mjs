// Chuẩn bị bản sao lưu D1 để nhập vào một database rỗng (T7.3; docs/operations/runbook.md mục 3).
// Công cụ chạy bằng Node, không phải code của Worker.
//
// Cách dùng: node scripts/prepare-restore.mjs <backup.sql> <restore.sql>
//
// `wrangler d1 export` xếp bảng theo tên, mỗi bảng một câu CREATE TABLE rồi các câu INSERT của bảng đó.
// D1 luôn kiểm khoá ngoại, nên INSERT vào bảng con chạy trước khi bảng cha được tạo thì lỗi ngay khi
// chuẩn bị câu lệnh (vd. `admin_users` có khoá ngoại tới `readers`: "no such table: main.readers").
// `PRAGMA defer_foreign_keys` không cứu được lỗi này vì nó chỉ hoãn việc kiểm dữ liệu.
//
// Script sắp lại: các câu PRAGMA (thêm `PRAGMA defer_foreign_keys=TRUE` nếu thiếu), rồi mọi CREATE TABLE
// theo thứ tự cũ, rồi mọi câu còn lại theo thứ tự cũ (INSERT, sqlite_sequence, CREATE INDEX). Khi mọi bảng
// đã có, INSERT theo thứ tự tên bảng vẫn có thể ghi bảng con trước bảng cha; D1 chạy cả file
// `wrangler d1 execute --file` trong một giao dịch nên khoá ngoại được kiểm một lần ở cuối. Bỏ bảng nội
// bộ `_cf_*` của D1 nếu bản xuất có (không tạo hay ghi được). Nội dung từng câu giữ nguyên từng byte.
//
// Giới hạn: bộ tách câu không hiểu thân `CREATE TRIGGER … BEGIN …; END` (cắt ở dấu `;` bên trong
// thân). Schema hiện không có trigger; migration nào thêm trigger thì phải mở rộng `splitStatements`
// và tests/unit/prepare-restore.test.ts cùng lúc.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const DEFER_FOREIGN_KEYS = 'PRAGMA defer_foreign_keys=TRUE';
const CREATE_TABLE =
  /^CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"[]?([^`"\]\s(]+)/i;
const INSERT_INTO = /^(?:INSERT|REPLACE)\s+(?:OR\s+\w+\s+)?INTO\s+[`"[]?([^`"\]\s(]+)/i;

/**
 * Tách SQL thành từng câu theo dấu `;` nằm ngoài chuỗi ('…', "…", `…`, […]) và ngoài chú thích
 * (`--` tới hết dòng, `/* … *\/`). Dấu nháy đôi bên trong chuỗi (`''`) tự đúng nhờ ra rồi vào lại chuỗi.
 * Mỗi câu đã cắt khoảng trắng hai đầu và không còn dấu `;` cuối; câu rỗng bị bỏ.
 * @param {string} sql
 * @returns {string[]}
 */
export function splitStatements(sql) {
  const statements = [];
  let start = 0;
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (c === "'" || c === '"' || c === '`' || c === '[') {
      const close = c === '[' ? ']' : c;
      const end = sql.indexOf(close, i + 1);
      i = end < 0 ? sql.length : end + 1;
    } else if (c === '-' && sql[i + 1] === '-') {
      const end = sql.indexOf('\n', i + 2);
      i = end < 0 ? sql.length : end + 1;
    } else if (c === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2);
      i = end < 0 ? sql.length : end + 2;
    } else if (c === ';') {
      statements.push(sql.slice(start, i));
      start = ++i;
    } else {
      i++;
    }
  }
  statements.push(sql.slice(start));
  return statements.map((s) => s.trim()).filter((s) => s.length > 0);
}

/** Bỏ chú thích ở đầu câu để nhận loại câu. */
function head(statement) {
  return statement.replace(/^(?:\s+|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)*/, '');
}

const isInternal = (table) => table.toLowerCase().startsWith('_cf_');

/**
 * Sắp lại bản xuất D1 để nhập được vào database rỗng.
 * @param {string} sql nội dung file `wrangler d1 export`
 * @returns {{ sql: string, tables: string[], skipped: string[] }} SQL đã sắp; tên bảng sẽ tạo, theo
 *   thứ tự; tên bảng nội bộ `_cf_*` đã bỏ.
 */
export function prepareRestore(sql) {
  const pragmas = [];
  const creates = [];
  const rest = [];
  const tables = [];
  const skipped = new Set();
  for (const statement of splitStatements(sql)) {
    const text = head(statement);
    const created = CREATE_TABLE.exec(text)?.[1];
    const target = created ?? INSERT_INTO.exec(text)?.[1];
    if (target && isInternal(target)) {
      skipped.add(target);
    } else if (created) {
      creates.push(statement);
      tables.push(created);
    } else if (/^PRAGMA\b/i.test(text)) {
      pragmas.push(statement);
    } else {
      rest.push(statement);
    }
  }
  if (creates.length === 0) {
    throw new Error('File không có CREATE TABLE nào: không phải bản xuất D1 đầy đủ.');
  }
  if (!pragmas.some((p) => /^PRAGMA\s+defer_foreign_keys\b/i.test(head(p)))) {
    pragmas.unshift(DEFER_FOREIGN_KEYS);
  }
  const ordered = [...pragmas, ...creates, ...rest];
  return { sql: `${ordered.join(';\n')};\n`, tables, skipped: [...skipped] };
}

function main(args) {
  if (args.length !== 2) {
    console.error('Cách dùng: node scripts/prepare-restore.mjs <backup.sql> <restore.sql>');
    process.exit(2);
  }
  const [input, output] = args;
  const { sql, tables, skipped } = prepareRestore(readFileSync(input, 'utf8'));
  writeFileSync(output, sql);
  console.log(`Đã ghi ${output}: ${tables.length} bảng.`);
  if (skipped.length > 0) console.log(`Đã bỏ bảng nội bộ của D1: ${skipped.join(', ')}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
