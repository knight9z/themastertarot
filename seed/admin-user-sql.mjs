// Sinh SQL cấp/thu quyền quản trị (system-architecture.md 5.2, database-design.md 5.16).
// Hàm thuần, chạy bằng Node (công cụ, không phải workerd). Mọi giá trị được kiểm rồi mới escape.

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
      return `INSERT INTO admin_users (email, display_name, role, reader_id) VALUES (${email}, ${quote(cmd.displayName.trim())}, ${quote(cmd.role)}, ${reader});`;
    }
    case 'deactivate':
      return `UPDATE admin_users SET is_active = 0 WHERE email = ${emailLiteral(cmd.email)} COLLATE NOCASE;`;
    case 'link': {
      const email = emailLiteral(cmd.email);
      const reader = cmd.readerId === null ? 'NULL' : readerLiteral(cmd.readerId);
      return `UPDATE admin_users SET reader_id = ${reader} WHERE email = ${email} COLLATE NOCASE;`;
    }
    default:
      throw new Error('Lệnh không hợp lệ (add, deactivate, link)');
  }
}
