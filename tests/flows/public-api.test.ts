// API công khai trên Worker đã build (T4.1): middleware giữ Cache-Control do route đặt.
import { exports } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { blessings } from '../../src/server/db/schema';
import { addBlessings, db } from '../workers/fixtures';

beforeAll(async () => {
  await db().delete(blessings);
  await addBlessings([{ text: 'A' }, { text: 'B' }]);
});

describe('GET /api/blessing/today', () => {
  it('200, Cache-Control private max-age tới 0 giờ VN, có X-Request-Id', async () => {
    const res = await exports.default.fetch('https://example.com/api/blessing/today?seed=abc');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toMatch(/^private, max-age=\d+$/);
    expect(res.headers.get('Cache-Tag')).toBeNull();
    expect(res.headers.get('X-Request-Id')).toBeTruthy();
    const body = (await res.json()) as { blessing: { text: string } | null };
    expect(['A', 'B']).toContain(body.blessing?.text);
  });

  it('seed sai dạng → 400 no-store', async () => {
    const res = await exports.default.fetch('https://example.com/api/blessing/today?seed=..%2Fx');
    expect(res.status).toBe(400);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });
});

describe('GET /api/health', () => {
  it('200 {"status":"ok"}, no-store', async () => {
    const res = await exports.default.fetch('https://example.com/api/health');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.text()).toBe('{"status":"ok"}');
  });
});
