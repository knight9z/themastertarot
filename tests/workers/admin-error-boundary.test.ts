// Ranh giới lỗi của trang quản trị (T5.18, PG-24): lỗi khi render `/admin*` → log `error` có stack,
// chuyển tới trang chặn 500 kèm request id, `no-store`, body không lộ stack. Trọn đường (Worker đã
// build, D1 lỗi) ở tests/flows/admin-errors.test.ts.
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

  it('lỗi không phải Error vẫn log và về trang chặn 500', async () => {
    const h = harness();
    const res = await adminErrorBoundary(() => Promise.reject('chuoi-loi'), h.deps);
    expect(res.status).toBe(500);
    expect(h.log.mock.calls[0]?.[2]).toMatchObject({ error: 'chuoi-loi', stack: undefined });
  });

  it('run thành công → trả nguyên response, không log, không gọi toGate', async () => {
    const h = harness();
    const ok = new Response('ok', { headers: { 'Cache-Control': 'no-store' } });
    expect(await adminErrorBoundary(() => Promise.resolve(ok), h.deps)).toBe(ok);
    expect(h.log).not.toHaveBeenCalled();
    expect(h.toGate).not.toHaveBeenCalled();
  });
});
