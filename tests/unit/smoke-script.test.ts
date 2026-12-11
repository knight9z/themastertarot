// scripts/smoke.sh (T7.2; system-architecture.md mục 8, TD-22): smoke test sau `wrangler deploy`.
// Chạy script thật bằng bash và curl vào một máy chủ HTTP nhỏ trong test; máy chủ ghi lại mọi request
// để kiểm đường dẫn, số lần thử lại và header service token Access.
import { execFile } from 'node:child_process';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import { createServer as createTcpServer, type AddressInfo, type Server } from 'node:net';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../../scripts/smoke.sh', import.meta.url));
const ID = 'smoke-client-id.access';
const SECRET = 'smoke-client-secret-0123456789';

interface Seen {
  path: string;
  headers: IncomingHttpHeaders;
}
type Handler = (path: string, count: number) => number;

let server: Server | undefined;
let seen: Seen[] = [];

/** Máy chủ trả status theo `handler(path, lần thứ mấy path này được gọi)`. */
async function serve(handler: Handler): Promise<string> {
  seen = [];
  server = createServer((req, res) => {
    const path = req.url ?? '';
    seen.push({ path, headers: req.headers });
    const status = handler(path, seen.filter((s) => s.path === path).length);
    if (status === 302) res.setHeader('Location', '/cdn-cgi/access/login');
    res.writeHead(status).end('ok');
  });
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/**
 * Máy chủ TCP nhận kết nối rồi đóng ngay, không trả HTTP: curl báo lỗi (52 hoặc 56 tuỳ thời điểm), status
 * 000. Tất định và nhanh, không dựa vào một cổng vừa giải phóng (file test khác có thể lấy lại cổng đó).
 */
async function serveNoReply(): Promise<string> {
  seen = [];
  server = createTcpServer((socket) => {
    seen.push({ path: '', headers: {} });
    socket.destroy();
  });
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const healthy: Handler = (path) => (path === '/' || path === '/api/health' ? 200 : 404);

afterEach(async () => {
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
  server = undefined;
});

interface Result {
  code: number;
  output: string;
}

/** Chạy script không đồng bộ (máy chủ trong test phải trả lời được trong lúc chờ). */
function smoke(args: string[], env: Record<string, string> = {}): Promise<Result> {
  const base = { ...process.env };
  delete base.CF_ACCESS_CLIENT_ID;
  delete base.CF_ACCESS_CLIENT_SECRET;
  return new Promise((resolve) => {
    execFile(
      'bash',
      [script, ...args],
      // Thử lại nhanh trong test; mặc định của script dành cho Worker vừa deploy.
      { env: { ...base, SMOKE_ATTEMPTS: '2', SMOKE_DELAY_SECONDS: '0', ...env } },
      (error, stdout, stderr) =>
        resolve({ code: error ? Number(error.code ?? 1) : 0, output: `${stdout}${stderr}` }),
    );
  });
}

describe('scripts/smoke.sh', () => {
  it('cả / và /api/health trả 200 → mã thoát 0, in status từng route', async () => {
    const url = await serve(healthy);
    const { code, output } = await smoke([url]);
    expect(code).toBe(0);
    expect(output).toMatch(/GET \/ → 200/);
    expect(output).toMatch(/GET \/api\/health → 200/);
    expect(seen.map((s) => s.path).sort()).toEqual(['/', '/api/health']);
  });

  it('base URL có dấu / ở cuối → vẫn gọi đúng / và /api/health', async () => {
    const url = await serve(healthy);
    expect((await smoke([`${url}/`])).code).toBe(0);
    expect(seen.map((s) => s.path).sort()).toEqual(['/', '/api/health']);
  });

  it('/api/health trả 500 → mã khác 0, thử lại đúng SMOKE_ATTEMPTS lần rồi dừng', async () => {
    const url = await serve((path) => (path === '/' ? 200 : 500));
    const { code, output } = await smoke([url]);
    expect(code).toBe(1);
    expect(output).toMatch(/GET \/api\/health → 500/);
    expect(seen.filter((s) => s.path === '/api/health')).toHaveLength(2);
  });

  it('/ không trả 200 → mã khác 0 dù /api/health 200', async () => {
    const url = await serve((path) => (path === '/api/health' ? 200 : 503));
    const { code, output } = await smoke([url]);
    expect(code).toBe(1);
    expect(output).toMatch(/GET \/ → 503/);
  });

  it('đường dẫn sai trong base URL (404) → mã khác 0', async () => {
    const url = await serve(healthy);
    const { code } = await smoke([`${url}/duong-dan-sai`]);
    expect(code).toBe(1);
    expect(seen.map((s) => s.path)).toContain('/duong-dan-sai/api/health');
  });

  it('máy chủ không trả HTTP (đóng kết nối) → status 000 kèm lỗi của curl, mã 1', async () => {
    const url = await serveNoReply();
    const { code, output } = await smoke([url], { SMOKE_TIMEOUT_SECONDS: '2' });
    expect(code).toBe(1);
    expect(seen.length).toBeGreaterThan(0);
    expect(output).toMatch(/GET \/api\/health → 000/);
    // --show-error: curl nói vì sao không có status.
    expect(output).toMatch(/curl: \(\d+\) \S/);
  });

  it('chuyển hướng (302 tới trang đăng nhập Access) → không đi theo, mã khác 0', async () => {
    const url = await serve(() => 302);
    const { code, output } = await smoke([url]);
    expect(code).toBe(1);
    expect(seen.length).toBeGreaterThan(0);
    expect(output).toMatch(/GET \/ → 302/);
    expect(seen.some((s) => s.path.startsWith('/cdn-cgi'))).toBe(false);
  });

  it('lần đầu 503, lần sau 200 (Worker vừa deploy) → thử lại rồi mã thoát 0', async () => {
    const url = await serve((_path, count) => (count === 1 ? 503 : 200));
    const { code } = await smoke([url]);
    expect(code).toBe(0);
    expect(seen.filter((s) => s.path === '/api/health')).toHaveLength(2);
  });

  it('thiếu đối số → mã khác 0 và in cách dùng', async () => {
    const { code, output } = await smoke([]);
    expect(code).toBe(2);
    expect(output).toContain('scripts/smoke.sh <base-url>');
  });

  it.each([
    ['SMOKE_ATTEMPTS', 'abc'],
    ['SMOKE_ATTEMPTS', '0'],
    ['SMOKE_DELAY_SECONDS', '1.5'],
    ['SMOKE_TIMEOUT_SECONDS', '10s'],
    ['SMOKE_TIMEOUT_SECONDS', '0'],
  ])('%s=%j không hợp lệ → mã 2, in cách dùng, không gửi request', async (name, value) => {
    const url = await serve(healthy);
    const { code, output } = await smoke([url], { [name]: value });
    expect(code).toBe(2);
    expect(output).toContain('scripts/smoke.sh <base-url>');
    expect(output).toContain(name);
    expect(seen).toHaveLength(0);
  });

  it('có cả hai biến service token → gửi hai header Access ở mọi route, không in giá trị', async () => {
    const url = await serve(healthy);
    const { code, output } = await smoke([url], {
      CF_ACCESS_CLIENT_ID: ID,
      CF_ACCESS_CLIENT_SECRET: SECRET,
    });
    expect(code).toBe(0);
    expect(seen).toHaveLength(2);
    for (const { headers } of seen) {
      expect(headers['cf-access-client-id']).toBe(ID);
      expect(headers['cf-access-client-secret']).toBe(SECRET);
    }
    expect(output).not.toContain(ID);
    expect(output).not.toContain(SECRET);
  });

  it('chỉ có một trong hai biến → không gửi header Access nào', async () => {
    const url = await serve(healthy);
    expect((await smoke([url], { CF_ACCESS_CLIENT_ID: ID })).code).toBe(0);
    expect((await smoke([url], { CF_ACCESS_CLIENT_SECRET: SECRET })).code).toBe(0);
    for (const { headers } of seen) {
      expect(headers['cf-access-client-id']).toBeUndefined();
      expect(headers['cf-access-client-secret']).toBeUndefined();
    }
  });
});
