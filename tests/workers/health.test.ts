// GET /api/health (api-specification.md mục 5.2).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleHealth } from '../../src/server/api/health';
import { createDb } from '../../src/server/db/client';
import { db } from './fixtures';

// D1 lỗi: mọi câu lệnh ném lỗi khi chuẩn bị.
const brokenD1 = {
  prepare() {
    throw new Error('D1_ERROR: database unavailable');
  },
} as unknown as D1Database;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('handleHealth', () => {
  it('D1 trả lời → 200 {"status":"ok"}, no-store', async () => {
    const res = await handleHealth(db(), 'req-health');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.text()).toBe('{"status":"ok"}');
  });

  it('D1 lỗi → 503 {"status":"degraded"}, không lộ phiên bản hay chi tiết lỗi, có log', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await handleHealth(createDb(brokenD1), 'req-health');
    expect(res.status).toBe(503);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.text()).toBe('{"status":"degraded"}');
    expect(errorLog).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String(errorLog.mock.calls[0]?.[0])) as Record<string, unknown>;
    expect(line).toMatchObject({ msg: 'health_degraded', request_id: 'req-health' });
    expect(line.stack).toEqual(expect.any(String));
    expect(String(line.stack)).toContain(String(line.error));
  });
});
