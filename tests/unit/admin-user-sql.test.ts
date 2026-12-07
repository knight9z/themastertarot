// buildAdminUserSql: SQL cấp/thu quyền quản trị (T3.4, F-AD01, UF-09); dữ liệu vào phải được kiểm và escape.
import { describe, expect, it } from 'vitest';
import { buildAdminUserSql } from '../../seed/admin-user-sql.mjs';

describe('buildAdminUserSql', () => {
  it('add: sinh INSERT và escape dấu nháy đơn trong tên', () => {
    const sql = buildAdminUserSql({
      action: 'add',
      email: 'meo@example.com',
      displayName: "O'Neil",
      role: 'reader',
      readerId: 'meo',
    });
    expect(sql).toBe(
      "INSERT INTO admin_users (email, display_name, role, reader_id) VALUES ('meo@example.com', 'O''Neil', 'reader', 'meo');",
    );
  });

  it('add: không có readerId thì reader_id là NULL', () => {
    const sql = buildAdminUserSql({
      action: 'add',
      email: 'owner@example.com',
      displayName: 'Chủ',
      role: 'owner',
    });
    expect(sql).toContain("VALUES ('owner@example.com', 'Chủ', 'owner', NULL)");
  });

  it('add: role không hợp lệ hoặc email không có @ thì ném lỗi trước khi sinh SQL', () => {
    const base = { action: 'add', email: 'a@example.com', displayName: 'A', role: 'reader' };
    expect(() => buildAdminUserSql({ ...base, role: 'admin' })).toThrow();
    expect(() => buildAdminUserSql({ ...base, email: 'khong-co-a-cong' })).toThrow();
    expect(() => buildAdminUserSql({ ...base, email: "a@b.com'; DROP TABLE x;--" })).toThrow();
    expect(() => buildAdminUserSql({ ...base, readerId: "x'; --" })).toThrow();
    expect(() => buildAdminUserSql({ ...base, displayName: '   ' })).toThrow();
  });

  it('deactivate: UPDATE is_active = 0 theo email không phân biệt hoa thường', () => {
    expect(buildAdminUserSql({ action: 'deactivate', email: 'meo@example.com' })).toBe(
      "UPDATE admin_users SET is_active = 0 WHERE email = 'meo@example.com' COLLATE NOCASE;",
    );
  });

  it('link: gắn hồ sơ Reader', () => {
    expect(buildAdminUserSql({ action: 'link', email: 'meo@example.com', readerId: 'meo' })).toBe(
      "UPDATE admin_users SET reader_id = 'meo' WHERE email = 'meo@example.com' COLLATE NOCASE;",
    );
  });

  it('link: readerId null thì gỡ liên kết (reader_id = NULL)', () => {
    expect(buildAdminUserSql({ action: 'link', email: 'meo@example.com', readerId: null })).toBe(
      "UPDATE admin_users SET reader_id = NULL WHERE email = 'meo@example.com' COLLATE NOCASE;",
    );
  });

  it('link: email có dấu nháy được escape; readerId sai dạng slug bị từ chối', () => {
    expect(
      buildAdminUserSql({ action: 'link', email: "o'neil@example.com", readerId: null }),
    ).toContain("email = 'o''neil@example.com' COLLATE NOCASE");
    expect(() =>
      buildAdminUserSql({ action: 'link', email: 'a@example.com', readerId: 'Meo Cat' }),
    ).toThrow();
  });

  it('action lạ thì ném lỗi', () => {
    expect(() => buildAdminUserSql({ action: 'drop', email: 'a@example.com' })).toThrow();
  });
});
