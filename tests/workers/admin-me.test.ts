import { describe, expect, it } from 'vitest';
import { handleMe } from '../../src/server/modules/auth/authenticate';
import { addAdminUser } from './fixtures';

describe('handleMe', () => {
  it('người dùng reader gắn meo → role và reader_id, no-store, không CORS', async () => {
    const user = await addAdminUser({
      email: 'meo@example.vn',
      displayName: 'Mèo',
      role: 'reader',
      readerId: 'meo',
    });
    const res = handleMe(user);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(await res.json()).toEqual({
      email: 'meo@example.vn',
      display_name: 'Mèo',
      role: 'reader',
      reader_id: 'meo',
    });
  });

  it('owner không gắn Reader → reader_id null', async () => {
    const user = await addAdminUser({ email: 'owner@example.vn', role: 'owner' });
    expect(await handleMe(user).json()).toMatchObject({ role: 'owner', reader_id: null });
  });
});
