// adminFetch (T5.8): mọi island quản trị gọi API qua đây; mã HTTP và `error.code` (api-specification.md
// mục 3.4, 7) thành một `kind` để form chọn đúng thông báo (CMP-84).
import { describe, expect, it, vi } from 'vitest';
import { adminFetch } from '../../src/components/admin/lib/api';
import type { ApiErrorBody, ErrorCode } from '../../src/shared/api-types';

function errorBody(code: ErrorCode, extra: Partial<ApiErrorBody['error']> = {}): ApiErrorBody {
  return { error: { code, message: `msg ${code}`, ...extra } };
}

function respond(status: number, body: unknown, requestId = 'req-1') {
  return vi.fn<typeof globalThis.fetch>(
    async () =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json', 'X-Request-Id': requestId },
      }),
  );
}

describe('adminFetch: thành công', () => {
  it('200 → ok kèm dữ liệu JSON', async () => {
    const fetch = respond(200, { id: 'meo', updated_at: 'x' });
    const r = await adminFetch<{ id: string }>(
      'PUT',
      '/api/admin/readers/meo',
      { a: 1 },
      { fetch },
    );
    expect(r).toEqual({ ok: true, data: { id: 'meo', updated_at: 'x' } });
  });

  it('204 → ok, không đọc body', async () => {
    const fetch = respond(204, undefined);
    const r = await adminFetch('DELETE', '/api/admin/readers/meo', undefined, { fetch });
    expect(r.ok).toBe(true);
  });

  it('body object → JSON, Content-Type application/json; method và path giữ nguyên', async () => {
    const fetch = respond(200, {});
    await adminFetch('POST', '/api/admin/topics', { name: { vi: 'Công việc' } }, { fetch });
    const [path, init] = fetch.mock.calls[0] ?? [];
    expect(path).toBe('/api/admin/topics');
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
    expect(init?.body).toBe(JSON.stringify({ name: { vi: 'Công việc' } }));
  });

  it('FormData → gửi nguyên, không tự đặt Content-Type (trình duyệt thêm boundary)', async () => {
    const fetch = respond(201, {});
    const form = new FormData();
    form.set('kind', 'image');
    await adminFetch('POST', '/api/admin/media', form, { fetch });
    const init = fetch.mock.calls[0]?.[1];
    expect(init?.body).toBe(form);
    expect(new Headers(init?.headers).has('Content-Type')).toBe(false);
  });

  it('GET không có body thì không có Content-Type', async () => {
    const fetch = respond(200, { items: [] });
    await adminFetch('GET', '/api/admin/media?page=2', undefined, { fetch });
    const init = fetch.mock.calls[0]?.[1];
    expect(init?.body).toBeUndefined();
    expect(new Headers(init?.headers).has('Content-Type')).toBe(false);
  });
});

describe('adminFetch: lỗi', () => {
  it('409 STALE_WRITE → stale', async () => {
    const r = await adminFetch('PUT', '/x', {}, { fetch: respond(409, errorBody('STALE_WRITE')) });
    expect(r).toMatchObject({ ok: false, kind: 'stale', requestId: 'req-1' });
  });

  it('409 IN_USE → conflict, giữ code và usages (D-17)', async () => {
    const usages = [{ entity_type: 'reader' as const, entity_id: 'meo', label: 'Mèo' }];
    const r = await adminFetch('DELETE', '/x', undefined, {
      fetch: respond(409, errorBody('IN_USE', { usages })),
    });
    if (r.ok) throw new Error('phải lỗi');
    expect(r.kind).toBe('conflict');
    expect(r.error?.error.code).toBe('IN_USE');
    expect(r.error?.error.usages).toEqual(usages);
  });

  it('409 khác (ACTIVE_CANNOT_DELETE) → conflict giữ code', async () => {
    const r = await adminFetch('DELETE', '/x', undefined, {
      fetch: respond(409, errorBody('ACTIVE_CANNOT_DELETE')),
    });
    expect(r).toMatchObject({ ok: false, kind: 'conflict' });
    if (!r.ok) expect(r.error?.error.code).toBe('ACTIVE_CANNOT_DELETE');
  });

  it('409 ID_TAKEN → validation, lỗi trường gắn path = "id"', async () => {
    const r = await adminFetch('POST', '/x', {}, { fetch: respond(409, errorBody('ID_TAKEN')) });
    if (r.ok) throw new Error('phải lỗi');
    expect(r.kind).toBe('validation');
    expect(r.error?.error.code).toBe('ID_TAKEN');
    expect(r.error?.error.fields).toEqual([
      { path: 'id', code: 'duplicate', message: 'Đường dẫn (slug) này đã được dùng.' },
    ]);
  });

  it('400 VALIDATION_FAILED → validation kèm fields', async () => {
    const fields = [
      { path: 'short_bio.vi', code: 'required' as const, message: 'Không được để trống.' },
    ];
    const r = await adminFetch(
      'PUT',
      '/x',
      {},
      {
        fetch: respond(400, errorBody('VALIDATION_FAILED', { fields })),
      },
    );
    if (r.ok) throw new Error('phải lỗi');
    expect(r.kind).toBe('validation');
    expect(r.error?.error.fields).toEqual(fields);
  });

  it.each([
    [413, 'PAYLOAD_TOO_LARGE'],
    [413, 'FILE_TOO_LARGE'],
    [415, 'UNSUPPORTED_MEDIA_TYPE'],
    [415, 'UNSUPPORTED_FILE_TYPE'],
  ] as const)('%i %s → validation giữ code, không có fields', async (status, code) => {
    const r = await adminFetch('POST', '/x', {}, { fetch: respond(status, errorBody(code)) });
    if (r.ok) throw new Error('phải lỗi');
    expect(r.kind).toBe('validation');
    expect(r.error?.error.code).toBe(code);
    expect(r.error?.error.fields).toBeUndefined();
  });

  it.each([
    [400, 'VALIDATION_FAILED'],
    [413, 'PAYLOAD_TOO_LARGE'],
    [415, 'UNSUPPORTED_MEDIA_TYPE'],
  ] as const)(
    '%i không có body JSON (proxy, giới hạn nền tảng) → validation, mã suy từ status: %s',
    async (status, code) => {
      const fetch = vi.fn(
        async () => new Response('<html>Request too large</html>', { status }),
      ) as unknown as typeof globalThis.fetch;
      const r = await adminFetch('POST', '/x', {}, { fetch });
      if (r.ok) throw new Error('phải lỗi');
      expect(r.kind).toBe('validation');
      expect(r.error?.error.code).toBe(code);
    },
  );

  it('401 → auth', async () => {
    const r = await adminFetch(
      'PUT',
      '/x',
      {},
      { fetch: respond(401, errorBody('UNAUTHENTICATED')) },
    );
    expect(r).toMatchObject({ ok: false, kind: 'auth' });
  });

  it.each(['ORIGIN_MISMATCH', 'FORBIDDEN'] as const)('403 %s → forbidden', async (code) => {
    const r = await adminFetch('PUT', '/x', {}, { fetch: respond(403, errorBody(code)) });
    expect(r).toMatchObject({ ok: false, kind: 'forbidden' });
  });

  it('404 → not_found', async () => {
    const r = await adminFetch('PUT', '/x', {}, { fetch: respond(404, errorBody('NOT_FOUND')) });
    expect(r).toMatchObject({ ok: false, kind: 'not_found' });
  });

  it('fetch ném lỗi (mất mạng) → network, không có requestId', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof globalThis.fetch;
    const r = await adminFetch('PUT', '/x', {}, { fetch });
    expect(r).toEqual({ ok: false, kind: 'network', error: null, requestId: null });
  });

  it('không theo redirect: Access hết phiên trả 302 về trang đăng nhập khác origin', async () => {
    const fetch = respond(200, {});
    await adminFetch('PUT', '/x', {}, { fetch });
    expect(fetch.mock.calls[0]?.[1]?.redirect).toBe('manual');
  });

  it('redirect (opaqueredirect, phiên Access hết hạn) → auth, không phải network', async () => {
    // Response.redirect của Node không tạo được kiểu `opaqueredirect`: giả đúng các thuộc tính mà
    // trình duyệt trả cho `redirect: 'manual'` (status 0, ok false, header rỗng).
    const opaque = { type: 'opaqueredirect', status: 0, ok: false, headers: new Headers() };
    const fetch = vi.fn(async () => opaque) as unknown as typeof globalThis.fetch;
    const r = await adminFetch('PUT', '/x', {}, { fetch });
    expect(r).toEqual({ ok: false, kind: 'auth', error: null, requestId: null });
  });

  it('500 → server, requestId lấy từ header X-Request-Id', async () => {
    const r = await adminFetch(
      'PUT',
      '/x',
      {},
      {
        fetch: respond(500, errorBody('INTERNAL_ERROR'), 'req-7f3a9c2e'),
      },
    );
    expect(r).toMatchObject({ ok: false, kind: 'server', requestId: 'req-7f3a9c2e' });
  });

  it('502 body không phải JSON (trang lỗi của proxy) → server, error null', async () => {
    const fetch = vi.fn(
      async () => new Response('<html>Bad gateway</html>', { status: 502 }),
    ) as unknown as typeof globalThis.fetch;
    const r = await adminFetch('PUT', '/x', {}, { fetch });
    expect(r).toEqual({ ok: false, kind: 'server', error: null, requestId: null });
  });

  it('200 mà body hỏng → server (không ném lỗi)', async () => {
    const fetch = vi.fn(
      async () => new Response('{', { status: 200, headers: { 'X-Request-Id': 'req-2' } }),
    ) as unknown as typeof globalThis.fetch;
    const r = await adminFetch('PUT', '/x', {}, { fetch });
    expect(r).toMatchObject({ ok: false, kind: 'server', requestId: 'req-2' });
  });
});
