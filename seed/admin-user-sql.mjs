// Phần thuần của CLI cấp/thu quyền quản trị seed/admin-user.mjs (system-architecture.md 5.2,
// database-design.md 5.16): đọc tham số, sinh SQL, dựng lệnh wrangler, đọc kết quả. Chạy bằng Node
// (công cụ, không phải workerd). Mọi giá trị được kiểm rồi mới escape.
import { parseArgs } from 'node:util';

const ROLES = ['owner', 'reader'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+$/;
const SLUG_RE = /^[a-z0-9-]{2,64}$/;

const quote = (value) => `'${value.replaceAll("'", "''")}'`;

function emailLiteral(email) {
  // Dấu nháy đơn trong email là hợp lệ và sẽ được escape; khoảng trắng bị loại nên không chèn thêm câu lệnh được.
  if (typeof email !== 'string' || !EMAIL_RE.test(email)) throw new Error('Email không hợp lệ');
  return quote(email);
}

function readerLiteral(readerId) {
  if (typeof readerId !== 'string' || !SLUG_RE.test(readerId)) {
    throw new Error('Mã Reader không hợp lệ (chỉ a-z, 0-9, dấu gạch ngang; 2-64 ký tự)');
  }
  return quote(readerId);
}

/** SQL của một lệnh; mỗi câu `RETURNING email` để biết có dòng nào đổi không. */
export function buildAdminUserSql(cmd) {
  switch (cmd?.action) {
    case 'add': {
      if (!ROLES.includes(cmd.role)) throw new Error('Vai trò phải là owner hoặc reader');
      if (typeof cmd.displayName !== 'string' || cmd.displayName.trim().length === 0) {
        throw new Error('Thiếu tên hiển thị');
      }
      if (cmd.displayName.trim().length > 80) throw new Error('Tên hiển thị dài quá 80 ký tự');
      const email = emailLiteral(cmd.email);
      const reader = cmd.readerId == null ? 'NULL' : readerLiteral(cmd.readerId);
      return `INSERT INTO admin_users (email, display_name, role, reader_id) VALUES (${email}, ${quote(cmd.displayName.trim())}, ${quote(cmd.role)}, ${reader}) RETURNING email;`;
    }
    case 'deactivate':
      return `UPDATE admin_users SET is_active = 0 WHERE email = ${emailLiteral(cmd.email)} COLLATE NOCASE RETURNING email;`;
    case 'link': {
      const email = emailLiteral(cmd.email);
      const reader = cmd.readerId === null ? 'NULL' : readerLiteral(cmd.readerId);
      return `UPDATE admin_users SET reader_id = ${reader} WHERE email = ${email} COLLATE NOCASE RETURNING email;`;
    }
    default:
      throw new Error('Lệnh không hợp lệ (add, deactivate, link)');
  }
}

/**
 * Tham số dòng lệnh → `{ cmd, remote }` cho `buildAdminUserSql`. Sai thì ném Error (câu tiếng Việt).
 * `link` cần đúng một trong `--reader` hoặc `--unlink`.
 */
export function parseAdminUserArgs(argv) {
  const { positionals, values } = parseArgs({
    args: argv,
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
  const remote = values.remote;
  if (action === 'add') {
    return {
      cmd: {
        action,
        email: values.email,
        displayName: values.name,
        role: values.role,
        readerId: values.reader,
      },
      remote,
    };
  }
  if (action === 'deactivate') return { cmd: { action, email: values.email }, remote };
  if (action === 'link') {
    if (values.unlink === (values.reader !== undefined)) {
      throw new Error('link cần đúng một trong --reader hoặc --unlink');
    }
    return {
      cmd: { action, email: values.email, readerId: values.unlink ? null : values.reader },
      remote,
    };
  }
  throw new Error('Thiếu hoặc sai lệnh');
}

/**
 * Tham số cho `npx`: chạy `sql` trên binding `DB`, in kết quả dạng JSON. Luôn ghim cấu hình bằng
 * `-c wrangler.jsonc`: wrangler 4.171 chỉ cho `deploy` (và preview, versions) theo file chuyển hướng
 * `.wrangler/deploy/config.json` mà `npm run build` ghi ra; `-c` giữ đúng cấu hình gốc nếu bản
 * wrangler sau mở rộng chuyển hướng sang lệnh `d1`.
 */
export function wranglerExecuteArgs(sql, remote) {
  return [
    'wrangler',
    'd1',
    'execute',
    'DB',
    '-c',
    'wrangler.jsonc',
    remote ? '--remote' : '--local',
    '--json',
    '--command',
    sql,
  ];
}

/** Email của các dòng câu cuối trả về (`RETURNING email`), đọc từ stdout `--json` của wrangler. */
export function affectedEmails(stdout) {
  const parsed = JSON.parse(stdout);
  const last = Array.isArray(parsed) ? parsed.at(-1) : undefined;
  if (!last || !Array.isArray(last.results)) {
    throw new Error('Không đọc được kết quả của wrangler d1 execute');
  }
  return last.results.map((row) => row.email);
}
