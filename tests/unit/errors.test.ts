import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { te } from '../../src/i18n/t';
import { FIELD_ERROR_CODES, type ApiErrorBody } from '../../src/shared/api-types';
import { ApiError, errorResponse, fromZodError } from '../../src/server/lib/errors';
import { log } from '../../src/server/lib/logger';

describe('errorResponse', () => {
  it('lỗi lạ thành 500 INTERNAL_ERROR, không lộ message', async () => {
    const res = errorResponse(new Error('SELECT * FROM secret'), 'req-1');
    expect(res.status).toBe(500);
    expect(res.headers.get('X-Request-Id')).toBe('req-1');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const text = await res.text();
    expect(text).not.toContain('SELECT');
    expect((JSON.parse(text) as ApiErrorBody).error.code).toBe('INTERNAL_ERROR');
  });

  it('IN_USE có usages, không có fields', async () => {
    const res = errorResponse(
      new ApiError(409, 'IN_USE', undefined, [
        { entity_type: 'reader', entity_id: 'jane', label: 'Jane' },
      ]),
      'req-2',
    );
    const body = (await res.json()) as ApiErrorBody;
    expect(res.status).toBe(409);
    expect(body.error.usages?.[0]?.entity_id).toBe('jane');
    expect(body.error).not.toHaveProperty('fields');
    expect(body.error.message).toBe(te('IN_USE'));
  });

  it('VALIDATION_FAILED mang fields', async () => {
    const res = errorResponse(
      new ApiError(400, 'VALIDATION_FAILED', [
        { path: 'seed', code: 'invalid_format', message: te('invalid_format') },
      ]),
      'req-1',
    );
    const body = (await res.json()) as ApiErrorBody;
    expect(body.error.fields?.[0]?.path).toBe('seed');
  });
});

describe('fromZodError', () => {
  const schema = z.object({
    display_name: z.string().min(1).max(5),
    short_bio: z.object({ vi: z.string().max(3) }),
    tags: z.array(z.string()).min(2),
    n: z.number().min(1).max(5),
    url: z.string().refine((v) => v.startsWith('https'), { message: 'invalid_format' }),
  });

  function fields(input: unknown) {
    const r = schema.safeParse(input);
    if (r.success) throw new Error('phải lỗi');
    return fromZodError(r.error).fields ?? [];
  }

  it('map đúng code và path dạng chấm', () => {
    const f = fields({ short_bio: { vi: 'abcdef' }, tags: ['a'], n: 9, url: 'http://x' });
    expect(f.find((x) => x.path === 'display_name')?.code).toBe('required');
    const bio = f.find((x) => x.path === 'short_bio.vi');
    expect(bio?.code).toBe('too_long');
    expect(bio?.message).toBe(te('too_long', { max: 3 }));
    expect(f.find((x) => x.path === 'tags')?.code).toBe('min_items');
    expect(f.find((x) => x.path === 'n')?.code).toBe('out_of_range');
    expect(f.find((x) => x.path === 'url')?.code).toBe('invalid_format');
  });

  it('mọi code thuộc FIELD_ERROR_CODES', () => {
    const f = fields({ display_name: 'abcdefgh', short_bio: 1, tags: 'x', n: 'x', url: 3 });
    expect(f.length).toBeGreaterThan(0);
    for (const x of f) expect(FIELD_ERROR_CODES).toContain(x.code);
  });

  it('là ApiError 400 VALIDATION_FAILED', () => {
    const r = schema.safeParse({});
    if (r.success) throw new Error('phải lỗi');
    const e = fromZodError(r.error);
    expect(e).toBeInstanceOf(ApiError);
    expect([e.status, e.code]).toEqual([400, 'VALIDATION_FAILED']);
  });
});

describe('log', () => {
  it('bỏ khoá nhạy cảm, in JSON một dòng', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    log('info', 'xong', {
      path: '/x',
      authorization: 'a',
      Cookie: 'c',
      'cf-access-jwt-assertion': 'j',
      body: 'b',
    });
    const line = String(spy.mock.calls[0]?.[0]);
    spy.mockRestore();
    expect(line).not.toContain('\n');
    expect(JSON.parse(line)).toEqual({ level: 'info', msg: 'xong', path: '/x' });
  });

  it('mức error dùng console.error', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    log('error', 'hỏng');
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });
});
