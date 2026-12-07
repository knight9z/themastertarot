// Hàm dùng chung của project flows: gọi Worker đã build, đọc CSP, kiểm script của trang,
// giả lập Cloudflare Access.
import { exports } from 'cloudflare:workers';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { expect, vi } from 'vitest';

export const fetchPage = (path: string, init?: RequestInit) =>
  exports.default.fetch(`https://example.com${path}`, init);

// Khớp vars của wrangler.flows.jsonc.
const ACCESS_TEAM_DOMAIN = 'https://test.cloudflareaccess.com';
const ACCESS_AUD = 'test-aud-0000000000000000000000000000000000000000000000000000000';

async function signer(): Promise<{ jwks: string; sign: (email: string) => Promise<string> }> {
  const pair = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'flows', alg: 'RS256', use: 'sig' };
  const sign = (email: string) =>
    new SignJWT({ email })
      .setProtectedHeader({ alg: 'RS256', kid: 'flows' })
      .setAudience(ACCESS_AUD)
      .setIssuer(ACCESS_TEAM_DOMAIN)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(pair.privateKey);
  return { jwks: JSON.stringify({ keys: [jwk] }), sign };
}

/**
 * Giả lập JWKS của Access (chặn fetch tới /cdn-cgi/access/certs); gọi trong `beforeAll`.
 * Trả `sign` (JWT hợp lệ cho một email) và `forge` (JWT cùng dạng, cùng `kid`, nhưng ký bằng khoá
 * không có trong JWKS).
 */
export async function mockAccess(): Promise<{
  sign: (email: string) => Promise<string>;
  forge: (email: string) => Promise<string>;
}> {
  const real = await signer();
  const fake = await signer();
  const realFetch = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === `${ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`) {
      return Promise.resolve(
        new Response(real.jwks, { headers: { 'Content-Type': 'application/json' } }),
      );
    }
    return realFetch(input, init);
  });
  return { sign: real.sign, forge: fake.sign };
}

/** Giá trị của một chỉ thị CSP (vd. `script-src`), `undefined` khi không có. */
export function directive(policy: string, name: string): string[] | undefined {
  for (const part of policy.split(';')) {
    const [key, ...values] = part.trim().split(/\s+/).filter(Boolean);
    if (key === name) return values;
  }
  return undefined;
}

export async function sha256Base64(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

/** Mọi `<script>` của trang: có `src` thì từ `/_astro/`, inline thì có hash trong `script-src`. */
export async function expectScriptsAllowed(html: string, scriptSrc: string[]): Promise<void> {
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
  expect(scripts.length).toBeGreaterThan(0);
  for (const [, attrs = '', body = ''] of scripts) {
    const src = /\ssrc="([^"]+)"/.exec(attrs)?.[1];
    if (src) expect(src).toMatch(/^\/_astro\//);
    else expect(scriptSrc).toContain(`'sha256-${await sha256Base64(body)}'`);
  }
}
