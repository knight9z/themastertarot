// Route /api/admin/media trên Worker đã build (T4.6): nối middleware, ngữ cảnh ghi, R2 và D1.
// JWKS của Access được giả lập bằng cách chặn fetch tới /cdn-cgi/access/certs (như admin-auth).
import { env, exports } from 'cloudflare:workers';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { adminUsers } from '../../src/server/db/schema';
import type { MediaListItem, MediaRecord, Paged } from '../../src/shared/api-types';
import { addAdminUser, db } from '../workers/fixtures';

// Khớp vars của wrangler.flows.jsonc.
const teamDomain = 'https://test.cloudflareaccess.com';
const aud = 'test-aud-0000000000000000000000000000000000000000000000000000000';
const SITE = 'https://example.com';

let jwt: string;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'flows', alg: 'RS256', use: 'sig' };
  const jwksBody = JSON.stringify({ keys: [jwk] });
  await db().delete(adminUsers);
  await addAdminUser({ email: 'owner@example.vn', role: 'owner' });
  jwt = await new SignJWT({ email: 'owner@example.vn' })
    .setProtectedHeader({ alg: 'RS256', kid: 'flows' })
    .setAudience(aud)
    .setIssuer(teamDomain)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(pair.privateKey);

  const realFetch = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === `${teamDomain}/cdn-cgi/access/certs`) {
      return Promise.resolve(
        new Response(jwksBody, { headers: { 'Content-Type': 'application/json' } }),
      );
    }
    return realFetch(input, init);
  });
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

const call = (path: string, init: RequestInit = {}) =>
  exports.default.fetch(`${SITE}${path}`, {
    ...init,
    headers: { 'Cf-Access-Jwt-Assertion': jwt, ...(init.headers as Record<string, string>) },
  });

function jpegForm(): FormData {
  const bytes = new Uint8Array(32);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  const form = new FormData();
  form.append('file', new File([bytes], 'anh.jpg', { type: 'image/jpeg' }));
  form.append('kind', 'image');
  return form;
}

describe('/api/admin/media trên Worker đã build', () => {
  it('upload → danh sách → xoá: 201, 200, 204, object R2 được ghi rồi xoá', async () => {
    const created = await call('/api/admin/media', {
      method: 'POST',
      headers: { Origin: SITE },
      body: jpegForm(),
    });
    expect(created.status).toBe(201);
    expect(created.headers.get('Cache-Control')).toBe('no-store');
    const record = (await created.json()) as MediaRecord;
    expect(record.uploaded_by).toBe('owner@example.vn');
    expect(record.url).toBe(`https://media.example.invalid/images/${record.id}.jpg`);
    expect(await env.MEDIA.head(`images/${record.id}.jpg`)).not.toBeNull();

    const listed = await call('/api/admin/media?kind=image&page_size=5');
    expect(listed.status).toBe(200);
    const page = (await listed.json()) as Paged<MediaListItem>;
    expect(page.items[0]).toMatchObject({ id: record.id, used_in: [] });

    const deleted = await call(`/api/admin/media/${record.id}`, {
      method: 'DELETE',
      headers: { Origin: SITE },
    });
    expect(deleted.status).toBe(204);
    expect(await env.MEDIA.head(`images/${record.id}.jpg`)).toBeNull();
  });

  // `security.checkOrigin` của Astro chặn request ghi khác origin trước middleware (403 dạng chữ,
  // không phải JSON ORIGIN_MISMATCH), nên chỉ kiểm mã 403 và việc không ghi gì.
  it('upload có Origin khác → 403, không ghi R2', async () => {
    const before = (await env.MEDIA.list()).objects.length;
    const res = await call('/api/admin/media', {
      method: 'POST',
      headers: { Origin: 'https://evil.example' },
      body: jpegForm(),
    });
    expect(res.status).toBe(403);
    await res.body?.cancel();
    expect((await env.MEDIA.list()).objects.length).toBe(before);
  });

  it('xoá có Origin khác → 403, file còn nguyên', async () => {
    const created = (await (
      await call('/api/admin/media', {
        method: 'POST',
        headers: { Origin: SITE },
        body: jpegForm(),
      })
    ).json()) as MediaRecord;
    const res = await call(`/api/admin/media/${created.id}`, {
      method: 'DELETE',
      headers: { Origin: 'https://evil.example' },
    });
    expect(res.status).toBe(403);
    await res.body?.cancel();
    expect(await env.MEDIA.head(`images/${created.id}.jpg`)).not.toBeNull();
  });
});
