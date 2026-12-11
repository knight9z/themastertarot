import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

describe('smoke flows', () => {
  it('Worker đã build trả trang chủ tạm với status 200', async () => {
    const res = await exports.default.fetch('https://example.com/');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('The Masters Tarot');
  });
});
