// Máy chủ `astro dev` cho E2E (T6.2), chạy bởi `webServer` của playwright.config.ts. Chỉ đụng tới
// trạng thái local của wrangler; không lệnh nào có `--remote`.
//
// 1. Xoá thư mục D1 local `.wrangler/state/v3/d1` (cùng chỗ `npm run db:migrate:local` ghi; R2 và
//    phần khác của `.wrangler/state` giữ nguyên).
// 2. `npm run db:migrate:local`, rồi nạp tests/e2e/fixtures/seed-e2e.sql vào D1 local.
// 3. Ghi `.dev.vars.e2e` (không commit, `.gitignore` đã chặn `.dev.vars*`) và chạy `astro dev` với
//    `CLOUDFLARE_ENV=e2e`: wrangler đọc `.dev.vars.e2e` thay cho `.dev.vars`, nên file `.dev.vars` của
//    người phát triển không bị đọc, ghi đè hay xoá.
// 4. Làm nóng: lần đầu mở một trang, Vite tối ưu phụ thuộc (Preact, jose…), tải lại trang và có thể
//    trả 500 một lần (hai bản Preact trong lúc tối ưu). Mở mọi trang test dùng tới bằng Chromium cho tới
//    khi cả lượt đều 200, rồi mới in READY_LINE (playwright.config.ts chờ dòng này). Lỗi của máy chủ
//    trong lúc làm nóng chỉ in ra khi làm nóng thất bại; sau đó stderr chuyển thẳng ra như thường.
import { spawn, spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const READY_LINE = 'E2E: astro dev sẵn sàng';

const root = fileURLToPath(new URL('../../', import.meta.url));
const port = process.env.E2E_PORT ?? '4329';
const baseURL = `http://localhost:${port}`;

/** Biến của Worker khi chạy E2E (brief T6.2). */
const DEV_VARS = {
  DEV_ADMIN_EMAIL: 'e2e-owner@example.test',
  MEDIA_BASE_URL: 'https://media.test',
};

const WARM_PAGES = [
  '/',
  '/ve-chung-toi',
  '/dich-vu/tarot-basic',
  '/huong-dan-trai-bai',
  '/thong-diep-vu-tru',
  '/admin',
  '/admin/readers/meo',
  '/admin/packages/ban-do-sao-co-ban',
  '/admin/blessings',
  '/admin/topics',
  '/admin/catalog',
  '/admin/media',
  '/admin/settings',
];
const WARM_ROUNDS = 5;

// Log của wrangler chỉ giữ mức lỗi: cảnh báo "No environment found ... e2e" (không cần mục `env.e2e`
// trong wrangler.jsonc) không làm bẩn kết quả test. Cảnh báo DEP0040 (punycode) của phụ thuộc cũng tắt.
const env = {
  ...process.env,
  WRANGLER_LOG: 'error',
  NODE_OPTIONS: [process.env.NODE_OPTIONS, '--disable-warning=DEP0040'].filter(Boolean).join(' '),
};

function fail(message) {
  console.error(`E2E: ${message}`);
  process.exit(1);
}

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    env,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  if (result.status !== 0) fail(`lệnh thất bại: ${command} ${args.join(' ')}`);
}

// Cổng đang bận thì `astro dev` tự chọn cổng khác: dừng ngay thay vì làm nóng nhầm máy chủ khác.
const portBusy = await new Promise((resolve) => {
  const socket = connect(Number(port), 'localhost')
    .on('connect', () => {
      socket.end();
      resolve(true);
    })
    .on('error', () => resolve(false));
});
if (portBusy) fail(`cổng ${port} đang được dùng; đặt E2E_PORT khác.`);

rmSync(join(root, '.wrangler/state/v3/d1'), { recursive: true, force: true });
run('npm', ['run', 'db:migrate:local']);
run('npx', [
  'wrangler',
  'd1',
  'execute',
  'DB',
  '-c',
  'wrangler.jsonc',
  '--local',
  '--file',
  'tests/e2e/fixtures/seed-e2e.sql',
]);

writeFileSync(
  join(root, '.dev.vars.e2e'),
  `${Object.entries(DEV_VARS)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')}\n`,
);

// `--ignore-lock` (Astro 7, D-21): chạy tiền cảnh, không ghi hay kiểm file khoá dev server. Không có
// cờ này, `astro dev` tự chạy nền rồi thoát khi phát hiện đang chạy dưới AI agent (script dừng theo),
// và từ chối khởi động khi người phát triển đang mở sẵn `npm run dev`.
const server = spawn('npx', ['astro', 'dev', '--port', port, '--ignore-lock'], {
  cwd: root,
  env: { ...env, CLOUDFLARE_ENV: 'e2e' },
  stdio: ['ignore', 'ignore', 'pipe'],
});
let warming = true;
const warmLog = [];
server.stderr.on('data', (chunk) => {
  if (warming) warmLog.push(chunk);
  else process.stderr.write(chunk);
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));
server.on('exit', (code) => process.exit(code ?? 0));

async function waitForHealth() {
  for (let i = 0; i < 240; i++) {
    try {
      if ((await fetch(`${baseURL}/api/health`)).ok) return;
    } catch {
      // Chưa nghe ở cổng.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('astro dev không trả /api/health sau 2 phút');
}

/** Một lượt mở mọi trang; trả các trang chưa 200. */
async function warmRound(page) {
  const failed = [];
  for (const path of WARM_PAGES) {
    try {
      const response = await page.goto(`${baseURL}${path}`);
      await page.waitForLoadState('networkidle');
      if (response?.status() !== 200) failed.push(`${path} → ${response?.status()}`);
    } catch (err) {
      failed.push(`${path} → ${err instanceof Error ? err.message.split('\n')[0] : err}`);
    }
  }
  return failed;
}

try {
  await waitForHealth();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route('https://media.test/**', (route) => route.fulfill({ status: 204 }));
    let failed = [];
    for (let round = 1; round <= WARM_ROUNDS; round++) {
      failed = await warmRound(page);
      if (failed.length === 0) break;
    }
    if (failed.length > 0) throw new Error(`trang chưa ổn định: ${failed.join(', ')}`);
  } finally {
    await browser.close();
  }
} catch (err) {
  for (const chunk of warmLog) process.stderr.write(chunk);
  server.kill('SIGTERM');
  fail(`làm nóng thất bại: ${err instanceof Error ? err.message : err}`);
}
warming = false;
console.log(READY_LINE);
