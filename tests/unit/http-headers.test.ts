import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  applyAstroScriptSrc,
  cachePolicy,
  isAdminApiPath,
  isAdminPath,
  requestIdFrom,
  securityHeaders,
} from '../../src/server/lib/http-headers';

const MEDIA = 'https://media.test';

/** Tách CSP thành bản đồ directive → danh sách giá trị. */
function directives(policy: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const part of policy.split(';')) {
    const [name, ...values] = part.trim().split(/\s+/).filter(Boolean);
    if (name) map.set(name, values);
  }
  return map;
}

describe('cachePolicy', () => {
  const PUBLIC = { cacheControl: 'public, max-age=0, s-maxage=86400', cacheTag: 'site-html' };
  const NO_STORE = { cacheControl: 'no-store', cacheTag: null };

  it('HTML công khai 200 được cache ở edge với tag site-html', () => {
    expect(cachePolicy('/', 200)).toEqual(PUBLIC);
    expect(cachePolicy('/dich-vu/tarot-basic', 200)).toEqual(PUBLIC);
  });

  it('404 công khai cache ngắn, vẫn gắn tag site-html', () => {
    expect(cachePolicy('/dich-vu/khong-co', 404)).toEqual({
      cacheControl: 'public, max-age=0, s-maxage=60',
      cacheTag: 'site-html',
    });
  });

  it('lỗi server và trạng thái khác không cache', () => {
    expect(cachePolicy('/x', 500)).toEqual(NO_STORE);
    expect(cachePolicy('/x', 302)).toEqual(NO_STORE);
  });

  it('trang quản trị, API quản trị và /api/health là no-store, không có tag', () => {
    expect(cachePolicy('/admin', 200)).toEqual(NO_STORE);
    expect(cachePolicy('/admin/readers', 200)).toEqual(NO_STORE);
    expect(cachePolicy('/api/admin/me', 200)).toEqual(NO_STORE);
    expect(cachePolicy('/admin/khong-co', 404)).toEqual(NO_STORE);
    expect(cachePolicy('/api/health', 200)).toEqual(NO_STORE);
  });

  it('/api/blessing/today giữ header do route đặt', () => {
    expect(cachePolicy('/api/blessing/today', 200)).toBeNull();
  });
});

describe('isAdminPath', () => {
  it('nhận /admin, /admin/* và /api/admin/*, không nhận đường dẫn chỉ trùng tiền tố', () => {
    expect(isAdminPath('/admin')).toBe(true);
    expect(isAdminPath('/admin/readers')).toBe(true);
    expect(isAdminPath('/api/admin/me')).toBe(true);
    expect(isAdminPath('/administrator')).toBe(false);
    expect(isAdminPath('/')).toBe(false);
    expect(isAdminPath('/api/health')).toBe(false);
  });
});

describe('isAdminApiPath', () => {
  it('chỉ nhận /api/admin và /api/admin/*', () => {
    expect(isAdminApiPath('/api/admin')).toBe(true);
    expect(isAdminApiPath('/api/admin/me')).toBe(true);
    expect(isAdminApiPath('/api/adminx')).toBe(false);
    expect(isAdminApiPath('/admin/readers')).toBe(false);
  });
});

describe('securityHeaders', () => {
  const h = securityHeaders({ mediaOrigin: MEDIA, isAdmin: false });
  const csp = directives(h['Content-Security-Policy'] ?? '');

  it('có các header bảo mật chung (mục 9.1)', () => {
    expect(h['X-Content-Type-Options']).toBe('nosniff');
    expect(h['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(h['Strict-Transport-Security']).toBe('max-age=31536000; includeSubDomains');
    expect(h['Permissions-Policy']).toBe('camera=(), microphone=(), geolocation=()');
  });

  it("frame-ancestors 'none'", () => {
    expect(csp.get('frame-ancestors')).toEqual(["'none'"]);
  });

  it("object-src 'none' (không plugin, không <object>/<embed>)", () => {
    expect(csp.get('object-src')).toEqual(["'none'"]);
  });

  it('frame-src chỉ YouTube nocookie và Facebook', () => {
    expect(csp.get('frame-src')).toEqual([
      'https://www.youtube-nocookie.com',
      'https://www.facebook.com',
    ]);
  });

  it("img-src gồm 'self', mediaOrigin và đúng https://i.ytimg.com, không có *", () => {
    expect(csp.get('img-src')).toEqual(["'self'", MEDIA, 'https://i.ytimg.com']);
    expect(h['Content-Security-Policy']).not.toContain('*');
  });

  it("media-src gồm 'self' và mediaOrigin", () => {
    expect(csp.get('media-src')).toEqual(["'self'", MEDIA]);
  });

  it("cách (a): header có script-src 'self', không có 'unsafe-inline' hay 'unsafe-eval'", () => {
    const scriptSrc = csp.get('script-src');
    expect(scriptSrc).toContain("'self'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
  });

  it('X-Frame-Options: DENY chỉ cho admin', () => {
    expect(h['X-Frame-Options']).toBeUndefined();
    expect(securityHeaders({ mediaOrigin: MEDIA, isAdmin: true })['X-Frame-Options']).toBe('DENY');
  });
});

describe('applyAstroScriptSrc', () => {
  const base = securityHeaders({ mediaOrigin: MEDIA, isAdmin: false })['Content-Security-Policy']!;
  const astro = "script-src 'self' 'sha256-AAA=' 'sha256-BBB='; style-src 'self' 'sha256-CCC=';";

  it('thay script-src bằng script-src của Astro (có hash), giữ các directive khác', () => {
    const merged = directives(applyAstroScriptSrc(base, astro));
    expect(merged.get('script-src')).toEqual(["'self'", "'sha256-AAA='", "'sha256-BBB='"]);
    expect(merged.get('style-src')).toEqual(directives(base).get('style-src'));
    expect(merged.get('frame-ancestors')).toEqual(["'none'"]);
    expect(merged.get('img-src')).toEqual(["'self'", MEDIA, 'https://i.ytimg.com']);
  });

  it('chỉ có đúng một script-src sau khi ghép', () => {
    const merged = applyAstroScriptSrc(base, astro);
    expect(merged.match(/script-src/g)).toHaveLength(1);
  });

  it('không có chính sách của Astro (hoặc không có script-src) thì giữ nguyên', () => {
    expect(applyAstroScriptSrc(base, null)).toBe(base);
    expect(applyAstroScriptSrc(base, "style-src 'self';")).toBe(base);
  });
});

describe('requestIdFrom', () => {
  it('lấy cf-ray khi có', () => {
    expect(requestIdFrom(new Headers({ 'cf-ray': 'abc' }))).toBe('abc');
  });

  it('không có cf-ray thì dùng newId', () => {
    expect(requestIdFrom(new Headers(), () => 'generated')).toBe('generated');
  });

  it('mặc định sinh UUID', () => {
    expect(requestIdFrom(new Headers())).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});

describe('public/_headers: file tĩnh (không qua middleware) có header bảo mật chung', () => {
  /** Header của rule `/*` trong file `_headers` của Workers Static Assets. */
  function staticRule(text: string): Record<string, string> {
    const out: Record<string, string> = {};
    let inRule = false;
    for (const line of text.split('\n')) {
      if (line.trim() === '' || line.trim().startsWith('#')) continue;
      if (!/^\s/.test(line)) {
        inRule = line.trim() === '/*';
        continue;
      }
      if (!inRule) continue;
      const i = line.indexOf(':');
      out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    return out;
  }

  it('rule /* có nosniff, Referrer-Policy, HSTS cùng giá trị với middleware; không có CSP', () => {
    const rule = staticRule(readFileSync('public/_headers', 'utf8'));
    const h = securityHeaders({ mediaOrigin: MEDIA, isAdmin: false });
    expect(rule).toEqual({
      'X-Content-Type-Options': h['X-Content-Type-Options'],
      'Referrer-Policy': h['Referrer-Policy'],
      'Strict-Transport-Security': h['Strict-Transport-Security'],
    });
  });
});
