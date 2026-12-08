import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ApiError } from '../../src/server/lib/errors';
import { json, noContent, parsePaging, readJson } from '../../src/server/lib/http';
import { LIMITS } from '../../src/shared/limits';

const schema = z.object({ display_name: z.string().min(1) });

function req(body: string, contentType = 'application/json') {
  return new Request('https://x/api', {
    method: 'POST',
    headers: { 'Content-Type': contentType },
    body,
  });
}

async function fail(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p;
  } catch (e) {
    return e as ApiError;
  }
  throw new Error('phải ném lỗi');
}

describe('readJson', () => {
  it('đọc JSON hợp lệ (có charset)', async () => {
    const r = await readJson(
      req('{"display_name":"A"}', 'application/json; charset=utf-8'),
      schema,
    );
    expect(r).toEqual({ display_name: 'A' });
  });

  it('text/plain là 415', async () => {
    const e = await fail(readJson(req('{}', 'text/plain'), schema));
    expect([e.status, e.code]).toEqual([415, 'UNSUPPORTED_MEDIA_TYPE']);
  });

  it('body 300 KB là 413', async () => {
    const e = await fail(readJson(req('x'.repeat(300 * 1024)), schema));
    expect([e.status, e.code]).toEqual([413, 'PAYLOAD_TOO_LARGE']);
  });

  it('JSON hỏng là 400 INVALID_JSON', async () => {
    const e = await fail(readJson(req('{'), schema));
    expect([e.status, e.code]).toEqual([400, 'INVALID_JSON']);
  });

  it('sai schema là 400 VALIDATION_FAILED với fields', async () => {
    const e = await fail(readJson(req('{}'), schema));
    expect([e.status, e.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect(e.fields?.[0]).toMatchObject({ path: 'display_name', code: 'required' });
  });
});

describe('readJson: kiểu sai và thiếu', () => {
  const s = z.object({ a: z.string() });
  async function code(body: string) {
    return (await fail(readJson(req(body), s))).fields?.[0]?.code;
  }
  it('thiếu trường là required', async () => {
    expect(await code('{}')).toBe('required');
  });
  it('sai kiểu (số, null) là invalid_format', async () => {
    expect(await code('{"a":5}')).toBe('invalid_format');
    expect(await code('{"a":null}')).toBe('invalid_format');
  });
});

describe('readJson: giới hạn khi đọc luồng', () => {
  it('không có Content-Length thì dừng đọc và huỷ luồng khi vượt giới hạn', async () => {
    const CHUNK = 64 * 1024;
    const chunk = new Uint8Array(CHUNK).fill(120);
    let pulled = 0;
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        if (pulled > 100) return controller.close();
        controller.enqueue(chunk);
      },
      cancel() {
        cancelled = true;
      },
    });
    const request = new Request('https://x/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: stream,
      duplex: 'half',
    } as RequestInit);
    const e = await fail(readJson(request, schema));
    expect([e.status, e.code]).toEqual([413, 'PAYLOAD_TOO_LARGE']);
    expect(cancelled).toBe(true);
    // Đọc tới chunk đầu tiên làm tổng vượt giới hạn (5 chunk với 256 KiB), không đọc hết 100 chunk;
    // cho thêm tối đa 2 chunk mà runtime có thể kéo trước (highWaterMark), tuỳ bản Node/undici.
    const needed = Math.floor(LIMITS.jsonBodyBytes / CHUNK) + 1;
    expect(pulled).toBeGreaterThanOrEqual(needed);
    expect(pulled).toBeLessThanOrEqual(needed + 2);
  });
});

describe('parsePaging', () => {
  it('page quá lớn kẹp về 10.000 (không dựng OFFSET khổng lồ)', () => {
    expect(parsePaging(new URL('https://x/?page=1000000000')).page).toBe(10_000);
    expect(parsePaging(new URL('https://x/?page=10000')).page).toBe(10_000);
  });
  it('kẹp về khoảng hợp lệ', () => {
    expect(parsePaging(new URL('https://x/?page=0&page_size=500'))).toEqual({
      page: 1,
      pageSize: 100,
    });
  });
  it('mặc định 1 và 30, bỏ qua giá trị rác', () => {
    expect(parsePaging(new URL('https://x/'))).toEqual({ page: 1, pageSize: 30 });
    expect(parsePaging(new URL('https://x/?page=abc&page_size=-3'))).toEqual({
      page: 1,
      pageSize: 1,
    });
    expect(parsePaging(new URL('https://x/?page=3&page_size=10'))).toEqual({
      page: 3,
      pageSize: 10,
    });
  });
});

describe('json / noContent', () => {
  it('json đặt no-store và status', async () => {
    const res = json({ a: 1 }, 201);
    expect(res.status).toBe(201);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('Content-Type')).toContain('application/json');
    expect(await res.json()).toEqual({ a: 1 });
  });
  it('json nhận header thêm, ghi đè header mặc định trùng tên', () => {
    const res = json({ a: 1 }, 200, { 'Cache-Control': 'private, max-age=60' });
    expect(res.headers.get('Cache-Control')).toBe('private, max-age=60');
    expect(res.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
  });
  it('noContent là 204 không body', async () => {
    const res = noContent();
    expect(res.status).toBe(204);
    expect(await res.text()).toBe('');
  });
});
