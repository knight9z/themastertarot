// Ranh giới lỗi của trang quản trị (T5.18, PG-24): lỗi khi render `/admin*` → log `error` có stack,
// chuyển tới trang chặn 500 kèm request id, `no-store`, body không lộ stack; lỗi giữa stream của body
// (layout, component con render sau khi đã có Response) cũng vậy. Trọn đường (Worker đã build, D1 lỗi,
// component lỗi) ở tests/flows/error-boundary.test.ts.
import { describe, expect, it, vi } from 'vitest';
import { adminErrorBoundary } from '../../src/server/lib/admin-boundary';

const REQUEST_ID = 'req-boundary-1';

function harness() {
  const log = vi.fn();
  const toGate = vi.fn(
    async (gate: { kind: 500; requestId: string }) =>
      new Response(`<h1>Trang quản trị đang gặp lỗi</h1><p>${gate.requestId}</p>`, {
        status: gate.kind,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
  );
  return { log, toGate, deps: { requestId: REQUEST_ID, log, toGate } };
}

async function expectGate500(
  res: Response,
  h: ReturnType<typeof harness>,
  stackMarker: string,
): Promise<void> {
  expect(h.toGate).toHaveBeenCalledExactlyOnceWith({ kind: 500, requestId: REQUEST_ID });
  expect(res.status).toBe(500);
  expect(res.headers.get('Cache-Control')).toBe('no-store');
  const body = await res.text();
  expect(body).toContain(REQUEST_ID);
  expect(body).not.toContain(stackMarker);
  expect(body).not.toMatch(/at .+\.(m?js|ts):\d+/);

  expect(h.log).toHaveBeenCalledTimes(1);
  const [level, msg, fields] = h.log.mock.calls[0] as [string, string, Record<string, unknown>];
  expect(level).toBe('error');
  expect(msg).toBe('admin_render_failed');
  expect(fields).toMatchObject({ request_id: REQUEST_ID, error: stackMarker });
  expect(String(fields.stack)).toContain(stackMarker);
}

describe('adminErrorBoundary', () => {
  it('run ném lỗi đồng bộ (lỗi frontmatter) → trang chặn 500', async () => {
    const h = harness();
    const res = await adminErrorBoundary(() => {
      throw new Error('frontmatter-hong');
    }, h.deps);
    await expectGate500(res, h, 'frontmatter-hong');
  });

  it('run trả promise bị reject (loader ném lỗi) → trang chặn 500', async () => {
    const h = harness();
    const res = await adminErrorBoundary(
      () => Promise.reject(new Error('D1_ERROR: no such table: audit_log')),
      h.deps,
    );
    await expectGate500(res, h, 'D1_ERROR: no such table: audit_log');
  });

  it('stream của body lỗi sau chunk đầu (layout, component con) → trang chặn 500, không trả 200 cụt', async () => {
    const h = harness();
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(new TextEncoder().encode('<!doctype html><html><body>'));
        controller.error(new Error('component-hong'));
      },
    });
    const res = await adminErrorBoundary(
      () => Promise.resolve(new Response(stream, { status: 200 })),
      h.deps,
    );
    await expectGate500(res, h, 'component-hong');
  });

  it('body đọc hết: response trả về giữ status, header và nội dung', async () => {
    const h = harness();
    const res = await adminErrorBoundary(
      () =>
        Promise.resolve(new Response('<p>trang</p>', { status: 404, headers: { 'X-Thu': 'giu' } })),
      h.deps,
    );
    expect(res.status).toBe(404);
    expect(res.headers.get('X-Thu')).toBe('giu');
    expect(await res.text()).toBe('<p>trang</p>');
    expect(h.toGate).not.toHaveBeenCalled();
  });

  it('lỗi không phải Error vẫn log và về trang chặn 500', async () => {
    const h = harness();
    const res = await adminErrorBoundary(() => Promise.reject('chuoi-loi'), h.deps);
    expect(res.status).toBe(500);
    expect(h.log.mock.calls[0]?.[2]).toMatchObject({ error: 'chuoi-loi', stack: undefined });
  });

  it('run thành công → cùng nội dung, không log, không gọi toGate; body null (chuyển hướng) trả nguyên', async () => {
    const h = harness();
    const ok = new Response('ok', { headers: { 'Cache-Control': 'no-store' } });
    const res = await adminErrorBoundary(() => Promise.resolve(ok), h.deps);
    expect(await res.text()).toBe('ok');
    const redirect = new Response(null, { status: 302, headers: { Location: '/admin' } });
    expect(await adminErrorBoundary(() => Promise.resolve(redirect), h.deps)).toBe(redirect);
    expect(h.log).not.toHaveBeenCalled();
    expect(h.toGate).not.toHaveBeenCalled();
  });
});
