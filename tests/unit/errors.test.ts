import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { te } from '../../src/i18n/t';
import { FIELD_ERROR_CODES, type ApiErrorBody } from '../../src/shared/api-types';
import { ApiError, AuthError, errorResponse, fromZodError } from '../../src/server/lib/errors';
import { errorText, log } from '../../src/server/lib/logger';

describe('errorResponse', () => {
  it('AuthError 403 giữ email trên đối tượng lỗi nhưng không đưa vào JSON', async () => {
    const err = AuthError.forbidden('stranger@example.vn');
    expect(err).toBeInstanceOf(ApiError);
    expect(err.email).toBe('stranger@example.vn');
    const res = errorResponse(err, 'req-auth');
    expect(res.status).toBe(403);
    const text = await res.text();
    expect(text).not.toContain('stranger@example.vn');
    expect((JSON.parse(text) as ApiErrorBody).error).toEqual({
      code: 'FORBIDDEN',
      message: te('FORBIDDEN'),
    });
  });

  it('AuthError chỉ tạo qua factory: 401 luôn UNAUTHENTICATED, 403 luôn FORBIDDEN', () => {
    expect(AuthError.unauthenticated('hết hạn')).toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
      detail: 'hết hạn',
      email: undefined,
    });
    expect(AuthError.forbidden('a@x.vn')).toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
      email: 'a@x.vn',
    });
    // Cặp sai không còn dựng được (kiểm bằng `npm run check`).
    // @ts-expect-error constructor là private
    const mismatched = () => new AuthError(401, 'FORBIDDEN');
    expect(mismatched).toBeTypeOf('function');
  });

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

describe('fromZodError: độ dài chuỗi và số phần tử danh sách', () => {
  const schema = z.object({
    name: z.string().max(3),
    items: z.array(z.string()).min(1).max(2),
    code: z.string().min(4).optional(),
  });

  function field(input: unknown, path: string) {
    const r = schema.safeParse(input);
    if (r.success) throw new Error('phải lỗi');
    return fromZodError(r.error).fields?.find((f) => f.path === path);
  }

  it('chuỗi quá dài → too_long, thông báo theo ký tự', () => {
    expect(field({ name: 'abcd', items: ['a'] }, 'name')).toEqual({
      path: 'name',
      code: 'too_long',
      message: 'Tối đa 3 ký tự.',
    });
  });

  it('danh sách quá nhiều phần tử → too_long, thông báo theo mục', () => {
    expect(field({ name: 'a', items: ['a', 'b', 'c'] }, 'items')).toEqual({
      path: 'items',
      code: 'too_long',
      message: 'Tối đa 2 mục.',
    });
  });

  it('danh sách quá ít phần tử → min_items, thông báo theo mục', () => {
    expect(field({ name: 'a', items: [] }, 'items')).toEqual({
      path: 'items',
      code: 'min_items',
      message: 'Cần ít nhất 1 mục.',
    });
  });

  it('chuỗi ngắn hơn min > 1 → min_items, thông báo theo ký tự (không theo mục)', () => {
    expect(field({ name: 'a', items: ['a'], code: 'ab' }, 'code')).toEqual({
      path: 'code',
      code: 'min_items',
      message: 'Cần ít nhất 4 ký tự.',
    });
  });
});

describe('fromZodError: enum (máy chủ parse với reportInput)', () => {
  const schema = z.object({ method: z.enum(['tarot', 'astrology']) });

  function first(input: unknown) {
    const r = schema.safeParse(input, { reportInput: true });
    if (r.success) throw new Error('phải lỗi');
    return fromZodError(r.error).fields?.[0];
  }

  it('thiếu giá trị enum thì là required', () => {
    const f = first({});
    expect([f?.path, f?.code, f?.message]).toEqual(['method', 'required', te('required')]);
  });

  it('giá trị enum không có trong danh sách thì là invalid_format', () => {
    const f = first({ method: 'i_ching' });
    expect([f?.path, f?.code, f?.message]).toEqual([
      'method',
      'invalid_format',
      te('invalid_format'),
    ]);
  });
});

describe('fromZodError: out_of_range', () => {
  function first(schema: z.ZodType, input: unknown) {
    const r = schema.safeParse(input);
    if (r.success) throw new Error('phải lỗi');
    return fromZodError(r.error).fields?.[0];
  }

  it('chỉ có cận dưới thì thông báo chỉ nêu cận dưới', () => {
    const f = first(z.number().int().min(1), 0);
    expect(f?.code).toBe('out_of_range');
    expect(f?.message).toBe('Phải từ 1 trở lên.');
  });

  it('chỉ có cận trên thì thông báo chỉ nêu cận trên', () => {
    const f = first(z.number().max(5), 9);
    expect(f?.code).toBe('out_of_range');
    expect(f?.message).toBe('Phải từ 5 trở xuống.');
  });

  it('refine nêu cả hai cận thì dùng dạng từ đến', () => {
    const schema = z.number().refine((n) => n >= 1 && n <= 5, {
      message: 'out_of_range',
      params: { min: 1, max: 5 },
    });
    const f = first(schema, 9);
    expect(f?.code).toBe('out_of_range');
    expect(f?.message).toBe('Giá trị phải từ 1 đến 5.');
  });

  it('refine với message là mã trường nhưng không có cận thì dùng thông báo chung', () => {
    const f = first(
      z.number().refine(() => false, { message: 'out_of_range' }),
      1,
    );
    expect(f?.code).toBe('out_of_range');
    expect(f?.message).not.toMatch(/[{}]|\b0\b/);
    expect(f?.message).toBe('Giá trị chưa hợp lệ.');
  });

  it('refine với mã trường khác giữ nguyên mã', () => {
    expect(
      first(
        z.string().refine(() => false, { message: 'duplicate' }),
        'a',
      )?.code,
    ).toBe('duplicate');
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

  const lineOf = (run: () => void): Record<string, unknown> => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    run();
    const line = String(spy.mock.calls[0]?.[0]);
    spy.mockRestore();
    return JSON.parse(line) as Record<string, unknown>;
  };

  it('khoá nhạy cảm lồng trong object hay mảng cũng bị bỏ', () => {
    expect(
      lineOf(() =>
        log('info', 'xong', {
          headers: { cookie: 'c', Authorization: 'a', accept: 'text/html' },
          items: [{ body: 'b', id: 1 }],
        }),
      ),
    ).toEqual({
      level: 'info',
      msg: 'xong',
      headers: { accept: 'text/html' },
      items: [{ id: 1 }],
    });
  });

  it('trường level, msg của nơi gọi không đè level, msg thật', () => {
    expect(lineOf(() => log('info', 'xong', { level: 'error', msg: 'giả' }))).toMatchObject({
      level: 'info',
      msg: 'xong',
    });
  });

  it('giá trị không đổi được sang JSON (BigInt, vòng lặp) → vẫn in một dòng, không ném lỗi', () => {
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(lineOf(() => log('info', 'xong', { n: 10n }))).toMatchObject({
      level: 'info',
      msg: 'xong',
      log_error: expect.any(String),
    });
    expect(lineOf(() => log('info', 'xong', { loop }))).toMatchObject({
      level: 'info',
      msg: 'xong',
    });
  });
});

describe('errorText', () => {
  it('Error → message; giá trị khác → chuỗi', () => {
    expect(errorText(new Error('hỏng'))).toBe('hỏng');
    expect(errorText('chuỗi')).toBe('chuỗi');
  });
});

describe('fromZodError: params.text chỉ dành cho form quản trị', () => {
  it('schema của máy chủ (src/server, src/shared/schemas) không đặt params.text', () => {
    const files = ['src/server', 'src/shared/schemas'].flatMap((dir) =>
      readdirSync(dir, { recursive: true, encoding: 'utf8' })
        .filter((name) => name.endsWith('.ts'))
        .map((name) => join(dir, name)),
    );
    expect(files.length).toBeGreaterThan(10);
    const offenders = files.filter((file) =>
      /params:\s*\{[^}]*\btext\b/.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});
