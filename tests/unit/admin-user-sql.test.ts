// buildAdminUserSql: SQL cấp/thu quyền quản trị (T3.4, F-AD01, UF-09); dữ liệu vào phải được kiểm và escape.
// parseAdminUserArgs, wranglerExecuteArgs, affectedEmails: phần thuần của CLI seed/admin-user.mjs.
import { describe, expect, it } from 'vitest';
import {
  affectedEmails,
  buildAdminUserSql,
  parseAdminUserArgs,
  wranglerExecuteArgs,
} from '../../seed/admin-user-sql.mjs';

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
      "INSERT INTO admin_users (email, display_name, role, reader_id) VALUES ('meo@example.com', 'O''Neil', 'reader', 'meo') RETURNING email;",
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
      "UPDATE admin_users SET is_active = 0 WHERE email = 'meo@example.com' COLLATE NOCASE RETURNING email;",
    );
  });

  it('link: gắn hồ sơ Reader', () => {
    expect(buildAdminUserSql({ action: 'link', email: 'meo@example.com', readerId: 'meo' })).toBe(
      "UPDATE admin_users SET reader_id = 'meo' WHERE email = 'meo@example.com' COLLATE NOCASE RETURNING email;",
    );
  });

  it('link: readerId null thì gỡ liên kết (reader_id = NULL)', () => {
    expect(buildAdminUserSql({ action: 'link', email: 'meo@example.com', readerId: null })).toBe(
      "UPDATE admin_users SET reader_id = NULL WHERE email = 'meo@example.com' COLLATE NOCASE RETURNING email;",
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

describe('buildAdminUserSql: giá trị lạ không có khoảng trắng vẫn nằm gọn trong chuỗi SQL', () => {
  it("tên `x');DROP TABLE admin_users;--` và email `a'--@x.vn` được escape", () => {
    const sql = buildAdminUserSql({
      action: 'add',
      email: "a'--@x.vn",
      displayName: "x');DROP TABLE admin_users;--",
      role: 'owner',
    });
    expect(sql).toBe(
      "INSERT INTO admin_users (email, display_name, role, reader_id) VALUES ('a''--@x.vn', 'x'');DROP TABLE admin_users;--', 'owner', NULL) RETURNING email;",
    );
  });
});

describe('parseAdminUserArgs', () => {
  it('add: đủ trường, mặc định local', () => {
    expect(
      parseAdminUserArgs([
        'add',
        '--email',
        'meo@example.com',
        '--name',
        'Mèo',
        '--role',
        'reader',
        '--reader',
        'meo',
      ]),
    ).toEqual({
      cmd: {
        action: 'add',
        email: 'meo@example.com',
        displayName: 'Mèo',
        role: 'reader',
        readerId: 'meo',
      },
      remote: false,
    });
  });

  it('deactivate --remote', () => {
    expect(parseAdminUserArgs(['deactivate', '--email', 'a@x.vn', '--remote'])).toEqual({
      cmd: { action: 'deactivate', email: 'a@x.vn' },
      remote: true,
    });
  });

  it('link: đúng một trong --reader hoặc --unlink', () => {
    expect(parseAdminUserArgs(['link', '--email', 'a@x.vn', '--reader', 'meo']).cmd).toEqual({
      action: 'link',
      email: 'a@x.vn',
      readerId: 'meo',
    });
    expect(parseAdminUserArgs(['link', '--email', 'a@x.vn', '--unlink']).cmd).toEqual({
      action: 'link',
      email: 'a@x.vn',
      readerId: null,
    });
    expect(() => parseAdminUserArgs(['link', '--email', 'a@x.vn'])).toThrow(/--reader/);
    expect(() =>
      parseAdminUserArgs(['link', '--email', 'a@x.vn', '--reader', 'meo', '--unlink']),
    ).toThrow(/--reader/);
  });

  it('thiếu lệnh, lệnh lạ, tuỳ chọn lạ → ném lỗi', () => {
    expect(() => parseAdminUserArgs([])).toThrow();
    expect(() => parseAdminUserArgs(['drop', '--email', 'a@x.vn'])).toThrow();
    expect(() => parseAdminUserArgs(['deactivate', '--emial', 'a@x.vn'])).toThrow();
  });
});

describe('wranglerExecuteArgs', () => {
  it('luôn ghim cấu hình bằng -c wrangler.jsonc, binding DB, xuất JSON', () => {
    expect(wranglerExecuteArgs('SELECT 1;', false)).toEqual([
      'wrangler',
      'd1',
      'execute',
      'DB',
      '-c',
      'wrangler.jsonc',
      '--local',
      '--json',
      '--command',
      'SELECT 1;',
    ]);
    expect(wranglerExecuteArgs('SELECT 1;', true)).toContain('--remote');
  });
});

describe('affectedEmails: email của dòng đã đổi, đọc từ JSON của wrangler d1 execute', () => {
  const output = (rows: unknown[]) =>
    JSON.stringify([{ results: rows, success: true, meta: { duration: 0 } }]);

  it('một dòng → [email]; không dòng nào (email không có) → []', () => {
    expect(affectedEmails(output([{ email: 'A@x.vn' }]))).toEqual(['A@x.vn']);
    expect(affectedEmails(output([]))).toEqual([]);
  });

  it('nhiều câu lệnh: lấy kết quả của câu cuối', () => {
    const text = JSON.stringify([
      { results: [], success: true },
      { results: [{ email: 'b@x.vn' }], success: true },
    ]);
    expect(affectedEmails(text)).toEqual(['b@x.vn']);
  });

  it('không phải JSON đúng dạng → ném lỗi', () => {
    expect(() => affectedEmails('Error: something')).toThrow();
    expect(() => affectedEmails('{}')).toThrow();
  });
});
