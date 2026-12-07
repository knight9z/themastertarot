// CLI cấp và thu quyền quản trị (thay cho "Register"; system-architecture.md 5.2).
// Dùng: npm run admin-user -- add --email <email> --name <tên> --role owner|reader [--reader <id>] [--remote]
//       npm run admin-user -- deactivate --email <email> [--remote]
//       npm run admin-user -- link --email <email> (--reader <id> | --unlink) [--remote]
// Mặc định chạy trên D1 local; thêm --remote để chạy trên D1 thật.
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { buildAdminUserSql } from './admin-user-sql.mjs';

const USAGE =
  'Dùng: admin-user add --email E --name N --role owner|reader [--reader ID] | deactivate --email E | link --email E (--reader ID | --unlink) [--remote]';

function fail(message) {
  console.error(`${message}\n${USAGE}`);
  process.exit(1);
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    email: { type: 'string' },
    name: { type: 'string' },
    role: { type: 'string' },
    reader: { type: 'string' },
    unlink: { type: 'boolean', default: false },
    remote: { type: 'boolean', default: false },
  },
});

const [action] = positionals;
let cmd;
if (action === 'add') {
  cmd = {
    action,
    email: values.email,
    displayName: values.name,
    role: values.role,
    readerId: values.reader,
  };
} else if (action === 'deactivate') {
  cmd = { action, email: values.email };
} else if (action === 'link') {
  if (values.unlink === (values.reader !== undefined)) {
    fail('link cần đúng một trong --reader hoặc --unlink');
  }
  cmd = { action, email: values.email, readerId: values.unlink ? null : values.reader };
} else {
  fail('Thiếu hoặc sai lệnh');
}

let sql;
try {
  sql = buildAdminUserSql(cmd);
} catch (error) {
  fail(error.message);
}

const target = values.remote ? '--remote' : '--local';
const result = spawnSync('npx', ['wrangler', 'd1', 'execute', 'DB', target, '--command', sql], {
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
