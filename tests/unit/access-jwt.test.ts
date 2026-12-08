// verifyAccessJwt: chữ ký RS256 theo JWKS, aud, iss, exp, email (TD-11, F-AD01).
import { beforeAll, describe, expect, it } from 'vitest';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWTVerifyGetKey } from 'jose';
import { ApiError } from '../../src/server/lib/errors';
import { verifyAccessJwt } from '../../src/server/modules/auth/jwt';

const teamDomain = 'https://team.cloudflareaccess.com';
const aud = 'aud-tag-123';
const now = new Date('2026-12-07T00:00:00Z');
const nowSec = Math.floor(now.getTime() / 1000);

let privateKey: CryptoKey;
let otherKey: CryptoKey;
let jwks: JWTVerifyGetKey;

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  otherKey = (await generateKeyPair('RS256')).privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  jwks = createLocalJWKSet({ keys: [jwk] });
});

function sign(
  opts: {
    key?: CryptoKey;
    aud?: string;
    iss?: string;
    exp?: number;
    claims?: Record<string, unknown>;
  } = {},
) {
  return new SignJWT(opts.claims ?? { email: 'meo@example.com' })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setAudience(opts.aud ?? aud)
    .setIssuer(opts.iss ?? teamDomain)
    .setIssuedAt(nowSec - 60)
    .setExpirationTime(opts.exp ?? nowSec + 3600)
    .sign(opts.key ?? privateKey);
}

const verify = (token: string | null) => verifyAccessJwt(token, { teamDomain, aud, jwks, now });

async function expect401(p: Promise<unknown>) {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(ApiError);
  expect(err).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
}

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');

describe('verifyAccessJwt', () => {
  it('token hợp lệ trả email', async () => {
    expect(await verify(await sign())).toEqual({ email: 'meo@example.com' });
  });
  it('null', async () => expect401(verify(null)));
  it('chuỗi rác', async () => expect401(verify('not-a-jwt')));
  it('chữ ký bằng khoá khác', async () => expect401(verify(await sign({ key: otherKey }))));
  it('aud khác', async () => expect401(verify(await sign({ aud: 'other' }))));
  it('iss khác', async () => expect401(verify(await sign({ iss: 'https://evil.example.com' }))));
  it('iss có "/" cuối', async () => expect401(verify(await sign({ iss: `${teamDomain}/` }))));
  it('exp đã qua', async () => expect401(verify(await sign({ exp: nowSec - 120 }))));
  it('alg none', async () => {
    const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
      email: 'meo@example.com',
      aud,
      iss: teamDomain,
      exp: nowSec + 3600,
    })}.`;
    await expect401(verify(token));
  });
  it('thiếu claim email', async () => expect401(verify(await sign({ claims: {} }))));
  it('email rỗng', async () => expect401(verify(await sign({ claims: { email: '' } }))));
  it('email không phải chuỗi', async () =>
    expect401(verify(await sign({ claims: { email: 42 } }))));
  it('exp đúng bằng lúc kiểm → hết hạn; exp sau 1 giây → hợp lệ', async () => {
    await expect401(verify(await sign({ exp: nowSec })));
    expect(await verify(await sign({ exp: nowSec + 1 }))).toEqual({ email: 'meo@example.com' });
  });
  it('HS256 ký bằng khoá công khai (nhầm thuật toán) → 401', async () => {
    const publicJwk = await exportJWK((await generateKeyPair('RS256')).publicKey);
    const secret = new TextEncoder().encode(JSON.stringify(publicJwk));
    const token = await new SignJWT({ email: 'meo@example.com' })
      .setProtectedHeader({ alg: 'HS256', kid: 'k1' })
      .setAudience(aud)
      .setIssuer(teamDomain)
      .setExpirationTime(nowSec + 3600)
      .sign(secret);
    await expect401(verify(token));
  });
  it('không tải được JWKS (lỗi mạng) → 401, detail đánh dấu jwks_unavailable', async () => {
    const unreachable: JWTVerifyGetKey = () => Promise.reject(new TypeError('fetch failed'));
    const err = await verifyAccessJwt(await sign(), {
      teamDomain,
      aud,
      jwks: unreachable,
      now,
    }).catch((e: unknown) => e);
    expect(err).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
    expect((err as ApiError).detail).toMatch(/^jwks_unavailable:/);
  });
  it('token bị từ chối (chữ ký sai) → detail là tên lỗi của jose, không có jwks_unavailable', async () => {
    const err = await verify(await sign({ key: otherKey })).catch((e: unknown) => e);
    expect((err as ApiError).detail).not.toMatch(/jwks_unavailable/);
  });
});
