import { describe, expect, it } from 'vitest';
import { assertSameOrigin } from '../../src/server/lib/origin';

const url = 'https://example.com/api/admin/readers/meo';
const call = (method: string, origin?: string) =>
  assertSameOrigin(
    new Request(url, { method, headers: origin === undefined ? {} : { Origin: origin } }),
  );

describe('assertSameOrigin', () => {
  it.each(['POST', 'PUT', 'DELETE'])('%s với Origin lạ → 403 ORIGIN_MISMATCH', (method) => {
    expect(() => call(method, 'https://evil.example')).toThrow(
      expect.objectContaining({ status: 403, code: 'ORIGIN_MISMATCH' }),
    );
  });

  it('thiếu Origin → 403 ORIGIN_MISMATCH', () => {
    expect(() => call('PUT')).toThrow(
      expect.objectContaining({ status: 403, code: 'ORIGIN_MISMATCH' }),
    );
  });

  it('Origin trùng → qua', () => {
    expect(() => call('PUT', 'https://example.com')).not.toThrow();
  });

  it('khác scheme hoặc cổng → chặn', () => {
    expect(() => call('POST', 'http://example.com')).toThrow();
    expect(() => call('POST', 'https://example.com:8443')).toThrow();
  });

  it.each(['GET', 'HEAD'])('%s không cần Origin', (method) => {
    expect(() => call(method)).not.toThrow();
  });
});
