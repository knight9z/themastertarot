// Khung test xuyên luồng (T6.1): JWT ký bằng signAccess đi qua middleware và xác thực Access thật
// của Worker đã build; `aud`, `iss` của JWT khớp vars của wrangler.flows.jsonc; adminRequest điền
// `expected_updated_at` từ D1 của test.
import { env } from 'cloudflare:workers';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUsers } from '../../src/server/db/schema';
import type { ApiErrorBody } from '../../src/shared/api-types';
import { addAdminUser, db, snapshotDb } from '../workers/fixtures';
import { fetchPage } from './helpers';
import {
  ACCESS_AUD,
  ACCESS_TEAM_DOMAIN,
  adminRequest,
  mockAccess,
  signAccess,
} from './helpers/access';

const OWNER = 'owner@example.vn';
const MEO = 'meo@example.vn';

let restore: () => Promise<void>;

beforeAll(async () => {
  await db().delete(adminUsers);
  await addAdminUser({ email: OWNER, displayName: 'Chủ dự án', role: 'owner' });
  await addAdminUser({ email: MEO, displayName: 'Mèo', role: 'reader', readerId: 'meo' });
  restore = await snapshotDb();
});

beforeEach(async () => {
  await restore();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

/** Phần payload của JWT (không kiểm chữ ký). */
function claims(jwt: string): Record<string, unknown> {
  const part = jwt.split('.')[1] ?? '';
  const json = atob(part.replaceAll('-', '+').replaceAll('_', '/'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(json, (c) => c.charCodeAt(0))));
}

describe('khung test flows', () => {
  it('JWT của signAccess có iss, aud khớp vars của Worker, exp trong tương lai', async () => {
    expect(env.ACCESS_TEAM_DOMAIN).toBe(ACCESS_TEAM_DOMAIN);
    expect(env.ACCESS_AUD).toBe(ACCESS_AUD);
    const payload = claims(await signAccess(OWNER));
    expect(payload).toMatchObject({ iss: ACCESS_TEAM_DOMAIN, aud: ACCESS_AUD, email: OWNER });
    expect(payload.exp).toBeGreaterThan(Date.now() / 1000);
  });

  it('GET /api/admin/me không token → 401 UNAUTHENTICATED', async () => {
    const res = await fetchPage('/api/admin/me');
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
  });

  it('GET /api/admin/me với token owner → role owner', async () => {
    const res = await adminRequest(OWNER, 'GET', '/api/admin/me');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      email: OWNER,
      display_name: 'Chủ dự án',
      role: 'owner',
      reader_id: null,
    });
  });

  it("GET /api/admin/me với token reader → role reader, reader_id 'meo'", async () => {
    const res = await adminRequest({ email: MEO }, 'GET', '/api/admin/me');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      email: MEO,
      display_name: 'Mèo',
      role: 'reader',
      reader_id: 'meo',
    });
  });

  it('PUT không có expected_updated_at: adminRequest điền updated_at hiện tại → 200; gửi lại giá trị cũ → 409', async () => {
    const updatedAt = () =>
      env.DB.prepare(`SELECT updated_at FROM topics WHERE id = 'work'`)
        .first<{ updated_at: string }>()
        .then((row) => row?.updated_at);
    const before = await updatedAt();
    expect(before).toBeTruthy();
    const ok = await adminRequest(OWNER, 'PUT', '/api/admin/topics/work', {
      name: { vi: 'Công việc, sự nghiệp' },
    });
    expect(ok.status).toBe(200);
    expect(await updatedAt()).not.toBe(before);
    const stale = await adminRequest(OWNER, 'PUT', '/api/admin/topics/work', {
      name: { vi: 'Công việc' },
      expected_updated_at: before,
    });
    expect(stale.status).toBe(409);
    await stale.body?.cancel();
  });

  it('mockAccess gọi lại trả cùng khoá: JWT ký trước đó vẫn hợp lệ', async () => {
    const token = await signAccess(OWNER);
    const first = await mockAccess();
    const second = await mockAccess();
    expect(second).toBe(first);
    const res = await fetchPage('/api/admin/me', {
      headers: { 'Cf-Access-Jwt-Assertion': token },
    });
    expect(res.status).toBe(200);
    await res.body?.cancel();
  });

  it('adminRequest: PUT tới dòng không có → helper không ném, không điền expected_updated_at; API tự trả lời', async () => {
    // Body kiểm trước khi đọc D1: thiếu expected_updated_at là 400 của API, không phải lỗi của helper.
    const missing = await adminRequest(OWNER, 'PUT', '/api/admin/topics/khong-co', {
      name: { vi: 'Chủ đề không có' },
    });
    expect(missing.status).toBe(400);
    expect(((await missing.json()) as ApiErrorBody).error.fields).toEqual([
      expect.objectContaining({ path: 'expected_updated_at', code: 'required' }),
    ]);
    // Gửi kèm giá trị đúng dạng thì API trả 404 cho dòng không có.
    const notFound = await adminRequest(OWNER, 'PUT', '/api/admin/topics/khong-co', {
      name: { vi: 'Chủ đề không có' },
      expected_updated_at: '2026-12-08T00:00:00.000Z',
    });
    expect(notFound.status).toBe(404);
    expect(await notFound.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('adminRequest: PUT tới collection lạ → ném lỗi rõ ràng, không gửi request', async () => {
    await expect(
      adminRequest(OWNER, 'PUT', '/api/admin/khong-co/x', { name: 'x' }),
    ).rejects.toThrow(/ROW_KEYS/);
  });
});
