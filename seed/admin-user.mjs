// CLI cấp và thu quyền quản trị (thay cho "Register"; system-architecture.md 5.2).
// Dùng: npm run admin-user -- add --email <email> --name <tên> --role owner|reader [--reader <id>] [--remote]
//       npm run admin-user -- deactivate --email <email> [--remote]
//       npm run admin-user -- link --email <email> (--reader <id> | --unlink) [--remote]
// Mặc định chạy trên D1 local; thêm --remote để chạy trên D1 thật. Email không có trong admin_users
// (deactivate, link) thì báo lỗi và thoát mã 1. Phần thuần nằm ở admin-user-sql.mjs (có test).
import { spawnSync } from 'node:child_process';
import {
  affectedEmails,
  buildAdminUserSql,
  parseAdminUserArgs,
  wranglerExecuteArgs,
} from './admin-user-sql.mjs';

const USAGE =
  'Dùng: admin-user add --email E --name N --role owner|reader [--reader ID] | deactivate --email E | link --email E (--reader ID | --unlink) [--remote]';

function fail(message) {
  console.error(`${message}\n${USAGE}`);
  process.exit(1);
}

let cmd;
let remote;
let sql;
try {
  ({ cmd, remote } = parseAdminUserArgs(process.argv.slice(2)));
  sql = buildAdminUserSql(cmd);
} catch (error) {
  fail(error.message);
}

// Không dùng shell: SQL đi nguyên một tham số, không bị shell tách hay diễn giải.
const result = spawnSync('npx', wranglerExecuteArgs(sql, remote), {
  stdio: ['inherit', 'pipe', 'inherit'],
  encoding: 'utf8',
});
if (result.status !== 0) {
  if (result.stdout) console.error(result.stdout);
  process.exit(result.status ?? 1);
}

let emails;
try {
  emails = affectedEmails(result.stdout);
} catch (error) {
  console.error(`${error.message}:\n${result.stdout}`);
  process.exit(1);
}
if (emails.length === 0) {
  console.error(`Không có người dùng quản trị nào có email ${cmd.email}; không đổi gì.`);
  process.exit(1);
}
console.log(`Xong (${cmd.action}): ${emails.join(', ')}`);
