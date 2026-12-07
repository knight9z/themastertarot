import { describe, expect, it } from 'vitest';
import { directive, expectScriptsAllowed, fetchPage, sha256Base64 } from './helpers';

// Cách phát CSP đã chọn (system-architecture.md mục 9.1): một chính sách duy nhất qua header,
// `script-src` lấy từ Astro (`security.csp`, có hash của script inline).

const META_CSP = /<meta[^>]+http-equiv=["']?content-security-policy/i;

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

    await expectScriptsAllowed(html, scriptSrc);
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
