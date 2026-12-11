import { describe, expect, it } from 'vitest';
import { ApiError } from '../../src/server/lib/errors';
import { assertCan, can } from '../../src/server/modules/auth/can';
import type { AdminUser } from '../../src/shared/api-types';

const owner: AdminUser = {
  id: 1,
  email: 'owner@example.vn',
  displayName: 'Chủ',
  role: 'owner',
  readerId: null,
};
const reader: AdminUser = {
  id: 2,
  email: 'meo@example.vn',
  displayName: 'Mèo',
  role: 'reader',
  readerId: 'meo',
};

describe('can', () => {
  it('chỉ owner được sửa cài đặt chung', () => {
    expect(can(reader, 'update', 'site_settings')).toBe(false);
    expect(can(owner, 'update', 'site_settings')).toBe(true);
  });

  it('mọi người đọc được cài đặt chung', () => {
    expect(can(reader, 'read', 'site_settings')).toBe(true);
  });

  it('không chặn quyền theo Reader (Q-A21)', () => {
    expect(can(reader, 'update', 'reader')).toBe(true);
    expect(can(reader, 'update', 'package')).toBe(true);
    expect(can(reader, 'delete', 'blessing')).toBe(true);
  });
});

describe('assertCan', () => {
  it('ném 403 FORBIDDEN khi không đủ quyền', () => {
    expect(() => assertCan(reader, 'update', 'site_settings')).toThrow(ApiError);
    expect(() => assertCan(reader, 'update', 'site_settings')).toThrow(
      expect.objectContaining({ status: 403, code: 'FORBIDDEN' }),
    );
  });

  it('không ném khi đủ quyền', () => {
    expect(() => assertCan(owner, 'update', 'site_settings')).not.toThrow();
  });
});
