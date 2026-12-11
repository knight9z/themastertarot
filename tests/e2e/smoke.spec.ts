// scripts/smoke.sh (T7.2) trên Worker đã build chạy bằng `wrangler dev` (tests/e2e/start-build-server.mjs):
// cùng bước smoke test mà job `deploy` chạy sau `wrangler deploy`, ở đây với bản build thật thay cho
// production. Các trường hợp lỗi (route khác 200, không kết nối được, service token) nằm ở
// tests/unit/smoke-script.test.ts. Không dùng trình duyệt nên chỉ chạy ở một project.
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BUILD_URL } from './servers';
import { expect, test } from './support';

const script = fileURLToPath(new URL('../../scripts/smoke.sh', import.meta.url));

function smoke(url: string): Promise<{ code: number; output: string }> {
  return new Promise((resolve) => {
    execFile('bash', [script, url], (error, stdout, stderr) =>
      resolve({ code: error ? Number(error.code ?? 1) : 0, output: `${stdout}${stderr}` }),
    );
  });
}

test('scripts/smoke.sh trên bản build: / và /api/health trả 200 → mã thoát 0', async ({}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chromium', 'không dùng trình duyệt, chạy một lần');
  const { code, output } = await smoke(BUILD_URL);
  expect(output).toMatch(/GET \/ → 200/);
  expect(output).toMatch(/GET \/api\/health → 200/);
  expect(code).toBe(0);
});
