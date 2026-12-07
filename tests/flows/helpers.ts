// Hàm dùng chung của project flows: gọi Worker đã build, đọc CSP, kiểm script của trang.
// Giả lập Cloudflare Access nằm ở helpers/access.ts (export lại ở đây cho các file cũ).
import { exports } from 'cloudflare:workers';
import { parse } from 'node-html-parser';
import { expect } from 'vitest';

export { mockAccess } from './helpers/access';

export const fetchPage = (path: string, init?: RequestInit) =>
  exports.default.fetch(`https://example.com${path}`, init);

/**
 * `href` của mọi nút "Đặt lịch" mở Google Form (BookingButton, CMP-15): `<a>` có `href`,
 * `target="_blank"`, `rel` chứa `noopener`, chữ đúng "Đặt lịch". Nút tới danh sách Reader
 * (ReaderListLink) và link "Xem hồ sơ và đặt lịch" không khớp.
 */
export function bookingHrefs(html: string): string[] {
  return parse(html)
    .querySelectorAll('a[href][target="_blank"]')
    .filter((a) => (a.getAttribute('rel') ?? '').split(/\s+/).includes('noopener'))
    .filter((a) => a.text.trim() === 'Đặt lịch')
    .map((a) => a.getAttribute('href') ?? '');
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
