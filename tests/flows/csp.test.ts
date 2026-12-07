import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

// Cách phát CSP đã chọn (system-architecture.md mục 9.1): một chính sách duy nhất qua header,
// `script-src` lấy từ Astro (`security.csp`, có hash của script inline).

const fetchPage = (path: string, init?: RequestInit) =>
  exports.default.fetch(`https://example.com${path}`, init);

function directive(policy: string, name: string): string[] | undefined {
  for (const part of policy.split(';')) {
    const [key, ...values] = part.trim().split(/\s+/).filter(Boolean);
    if (key === name) return values;
  }
  return undefined;
}

const META_CSP = /<meta[^>]+http-equiv=["']?content-security-policy/i;

async function sha256Base64(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

describe('CSP và header bảo mật trên Worker đã build', () => {
  it("GET /: script-src chỉ khai báo ở header, có 'self', không có unsafe-*", async () => {
    const res = await fetchPage('/');
    expect(res.status).toBe(200);
    const policy = res.headers.get('Content-Security-Policy') ?? '';
    const html = await res.text();

    expect(policy.match(/script-src/g)).toHaveLength(1);
    expect(html).not.toMatch(META_CSP);

    const scriptSrc = directive(policy, 'script-src');
    expect(scriptSrc).toContain("'self'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
    expect(directive(policy, 'frame-ancestors')).toEqual(["'none'"]);
    expect(directive(policy, 'img-src')).toEqual([
      "'self'",
      'https://media.example.invalid',
      'https://i.ytimg.com',
    ]);
  });

  it('GET /csp-probe: mọi script inline của island có hash trong script-src', async () => {
    const res = await fetchPage('/csp-probe');
    expect(res.status).toBe(200);
    const policy = res.headers.get('Content-Security-Policy') ?? '';
    const html = await res.text();
    const scriptSrc = directive(policy, 'script-src') ?? [];

    expect(html).toContain('<astro-island');
    expect(html).toContain('name="robots" content="noindex');
    expect(scriptSrc).not.toContain("'unsafe-inline'");

    const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)]
      .map((m) => m[1] ?? '')
      .filter((body) => body.length > 0);
    expect(inline.length).toBeGreaterThan(0);
    for (const body of inline) {
      expect(scriptSrc).toContain(`'sha256-${await sha256Base64(body)}'`);
    }

    // Module của island tải từ chính site (được 'self' cho phép).
    for (const m of html.matchAll(/(?:component|renderer)-url="([^"]+)"/g)) {
      expect(m[1]).toMatch(/^\/_astro\//);
    }
  });

  it('GET / (PublicLayout): không có JS framework, script của trang có hash hoặc từ chính site', async () => {
    const res = await fetchPage('/');
    const policy = res.headers.get('Content-Security-Policy') ?? '';
    const html = await res.text();
    const scriptSrc = directive(policy, 'script-src') ?? [];

    expect(html).toContain('class="site-header"');
    expect(html).toContain('id="nav-sheet"');
    expect(html).not.toContain('<astro-island');
    expect(html).not.toMatch(/preact/i);

    const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
    expect(scripts.length).toBeGreaterThan(0);
    for (const [, attrs = '', body = ''] of scripts) {
      const src = /\ssrc="([^"]+)"/.exec(attrs)?.[1];
      if (src) expect(src).toMatch(/^\/_astro\//);
      else expect(scriptSrc).toContain(`'sha256-${await sha256Base64(body)}'`);
    }
  });

  it('header bảo mật, cache và request id trên trang công khai', async () => {
    const res = await fetchPage('/', { headers: { 'cf-ray': 'ray-123' } });
    expect(res.headers.get('X-Request-Id')).toBe('ray-123');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Strict-Transport-Security')).toBe(
      'max-age=31536000; includeSubDomains',
    );
    expect(res.headers.get('X-Frame-Options')).toBeNull();
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=0, s-maxage=86400');
    expect(res.headers.get('Cache-Tag')).toBe('site-html');
  });

  it('404 công khai cache ngắn với tag site-html', async () => {
    const res = await fetchPage('/khong-co-trang-nay');
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=0, s-maxage=60');
    expect(res.headers.get('Cache-Tag')).toBe('site-html');
    expect(res.headers.get('X-Request-Id')).toBeTruthy();
  });

  it('đường dẫn quản trị: no-store, không có Cache-Tag, X-Frame-Options DENY', async () => {
    for (const path of ['/admin/readers', '/api/admin/me']) {
      const res = await fetchPage(path);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      expect(res.headers.get('Cache-Tag')).toBeNull();
      expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    }
  });
});
