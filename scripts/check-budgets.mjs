// Ngân sách JS và CSS mỗi trang công khai (T6.3; design-system.md mục 16.2, system-architecture.md
// mục 9.2): JS ≤ 20 KB, CSS ≤ 30 KB sau nén. Công cụ chạy bằng Node, không phải code của Worker.
//
// `npm run check:budgets`: chạy Worker đã build bằng máy chủ E2E của T6.2
// (tests/e2e/start-build-server.mjs: D1 local riêng, migrate, nạp seed-e2e.sql, `npm run build`,
// `wrangler dev`), chờ /api/health trả 200, tải HTML của 7 trang công khai, đo rồi dừng máy chủ.
// Thoát mã 1 khi có trang khác 200 hoặc vượt ngân sách. Dùng chung cổng và thư mục
// `.wrangler/e2e-build` với `npm run test:e2e` nên không chạy song song với lệnh đó.
//
// "JS của trang" là mọi JavaScript trình duyệt tải khi mở trang:
// - `<script src>` cùng origin, `<link rel="modulepreload">` cùng origin, và các file mà chúng import
//   tĩnh (`import … from "./x.js"`, đệ quy; Vite tách code dùng chung thành chunk riêng nên chỉ đọc
//   `<script src>` sẽ bỏ sót). Import động `import("…")` không tính vì chỉ tải khi cần.
// - `<script>` inline có kiểu JavaScript (không `type`, `module`, `text/javascript`); khối dữ liệu như
//   JSON-LD không phải JS nên không tính.
// "CSS của trang": `<link rel="stylesheet">` cùng origin và `<style>` inline.
// Mỗi file chỉ tính một lần mỗi trang (theo đường dẫn sau khi bỏ query); URL khác origin bỏ qua (font,
// widget bên thứ ba không do repo này build). Mỗi file, mỗi khối inline gzip riêng bằng node:zlib mức 9
// (cùng cách đo bản mẫu ở design-system.md mục 16.2) rồi cộng lại.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { parse } from 'node-html-parser';

/** Byte sau nén (design-system.md mục 16.2: 20 KB, 30 KB). */
export const BUDGETS = { js: 20 * 1024, css: 30 * 1024 };

/** 7 trang công khai đo ngân sách (seed-e2e.sql có gói `tarot-basic`). */
export const PUBLIC_PAGES = [
  '/',
  '/ve-chung-toi',
  '/dich-vu',
  '/dich-vu/tarot-basic',
  '/quy-trinh',
  '/huong-dan-trai-bai',
  '/thong-diep-vu-tru',
];

/** Origin giả để phân giải URL tương đối theo đường dẫn trang. */
const ORIGIN = 'http://budget.invalid';
const JS_TYPES = new Set(['', 'module', 'text/javascript', 'application/javascript']);
// Import/export tĩnh có specifier là chuỗi: `import{a}from"./x.js"`, `import "./x.js"`,
// `export*from"./x.js"`. Không khớp `import("…")` vì sau `import` là dấu ngoặc.
const STATIC_IMPORT_RE = /\b(?:import|export)\s*(?:[\w$*{}\s,]*?\bfrom\s*)?["']([^"']+)["']/g;

const gzipSize = (content) => gzipSync(content, { level: 9 }).length;

/** Đường dẫn cùng origin (bỏ query, hash) hoặc null nếu là URL ngoài. */
function sameOriginPath(href, base) {
  const url = new URL(href, base);
  return url.origin === ORIGIN ? decodeURIComponent(url.pathname) : null;
}

function readAsset(clientDir, path, page) {
  const file = join(clientDir, path);
  if (!existsSync(file)) {
    throw new Error(`Trang ${page} tham chiếu ${path} nhưng không có file ${file}`);
  }
  return readFileSync(file);
}

/** Đường dẫn các file JS mà `code` import tĩnh (chỉ specifier tương đối hoặc tuyệt đối từ gốc). */
function staticImports(code, base) {
  const paths = [];
  for (const [, specifier] of code.matchAll(STATIC_IMPORT_RE)) {
    if (!/^(?:\.{1,2}\/|\/(?!\/))/.test(specifier)) continue;
    const path = sameOriginPath(specifier, base);
    if (path) paths.push(path);
  }
  return paths;
}

function measurePage({ page, html }, clientDir) {
  const pageUrl = new URL(page, ORIGIN).href;
  const root = parse(html);
  const seen = new Set();
  let jsGzip = 0;
  let cssGzip = 0;

  // Thêm một file JS cùng origin và mọi file nó import tĩnh (đệ quy), mỗi file một lần.
  const addScript = (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    const content = readAsset(clientDir, path, page);
    jsGzip += gzipSize(content);
    for (const imported of staticImports(content.toString('utf8'), `${ORIGIN}${path}`)) {
      addScript(imported);
    }
  };

  for (const link of root.querySelectorAll('link[href]')) {
    const rels = (link.getAttribute('rel') ?? '').toLowerCase().split(/\s+/);
    const path = sameOriginPath(link.getAttribute('href'), pageUrl);
    if (!path) continue;
    if (rels.includes('modulepreload')) addScript(path);
    if (rels.includes('stylesheet') && !seen.has(path)) {
      seen.add(path);
      cssGzip += gzipSize(readAsset(clientDir, path, page));
    }
  }

  for (const script of root.querySelectorAll('script')) {
    const type = (script.getAttribute('type') ?? '').trim().toLowerCase();
    if (!JS_TYPES.has(type)) continue;
    const src = script.getAttribute('src');
    if (src !== undefined) {
      const path = sameOriginPath(src, pageUrl);
      if (path) addScript(path);
      continue;
    }
    jsGzip += gzipSize(script.rawText);
    for (const imported of staticImports(script.rawText, pageUrl)) addScript(imported);
  }

  for (const style of root.querySelectorAll('style')) cssGzip += gzipSize(style.rawText);

  return { page, jsGzip, cssGzip };
}

/**
 * Đo JS và CSS sau nén của từng trang.
 * @param {{ page: string; html: string }[]} pages HTML đã tải, `page` là đường dẫn trang.
 * @param {string} clientDir Thư mục asset của bản build (`dist/client`).
 * @returns {{ page: string; jsGzip: number; cssGzip: number }[]}
 */
export function measureBudgets(pages, clientDir) {
  return pages.map((page) => measurePage(page, clientDir));
}

/**
 * Danh sách vi phạm (rỗng khi mọi trang trong ngân sách; bằng ngưỡng vẫn đạt).
 * @param {{ page: string; jsGzip: number; cssGzip: number }[]} rows
 * @param {{ js: number; css: number }} budgets
 * @returns {string[]}
 */
export function checkBudgets(rows, budgets) {
  const violations = [];
  for (const { page, jsGzip, cssGzip } of rows) {
    if (jsGzip > budgets.js) {
      violations.push(`${page}: JS ${jsGzip} B sau nén vượt ngân sách ${budgets.js} B`);
    }
    if (cssGzip > budgets.css) {
      violations.push(`${page}: CSS ${cssGzip} B sau nén vượt ngân sách ${budgets.css} B`);
    }
  }
  return violations;
}

// ---- CLI ----

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

async function healthy(baseUrl) {
  try {
    return (await fetch(`${baseUrl}/api/health`)).status === 200;
  } catch {
    return false;
  }
}

async function main() {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const port = process.env.E2E_BUILD_PORT ?? '4330';
  const baseUrl = `http://localhost:${port}`;
  if (await healthy(baseUrl)) {
    throw new Error(`cổng ${port} đang có máy chủ khác; dừng nó hoặc đặt E2E_BUILD_PORT khác.`);
  }

  // Nhóm tiến trình riêng (`detached`) để dừng được cả `wrangler dev` và workerd con của nó.
  const server = spawn('node', ['tests/e2e/start-build-server.mjs'], {
    cwd: root,
    env: { ...process.env, E2E_BUILD_PORT: port },
    stdio: ['ignore', 'inherit', 'inherit'],
    detached: true,
  });
  let exited = false;
  const done = new Promise((resolve) =>
    server.on('exit', () => {
      exited = true;
      resolve();
    }),
  );
  // Nhóm tiến trình có thể đã thoát hết giữa lúc kiểm `exited` và lúc gửi tín hiệu: bỏ qua ESRCH.
  const killGroup = (signal) => {
    try {
      process.kill(-server.pid, signal);
    } catch (err) {
      if (err?.code !== 'ESRCH') throw err;
    }
  };
  const stop = async () => {
    if (exited) return;
    killGroup('SIGTERM');
    const timeout = setTimeout(() => !exited && killGroup('SIGKILL'), 5000);
    await done;
    clearTimeout(timeout);
  };
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => stop().then(() => process.exit(1)));
  }

  try {
    // Gồm cả `npm run build` trong start-build-server.mjs.
    const deadline = Date.now() + 300_000;
    while (!(await healthy(baseUrl))) {
      if (exited) throw new Error('máy chủ bản build dừng trước khi /api/health trả 200');
      if (Date.now() > deadline) throw new Error('/api/health không trả 200 sau 5 phút');
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    const failures = [];
    const pages = [];
    for (const page of PUBLIC_PAGES) {
      const response = await fetch(`${baseUrl}${page}`);
      const html = await response.text();
      if (response.status === 200) pages.push({ page, html });
      else failures.push(`${page}: HTTP ${response.status}, cần 200`);
    }
    const rows = measureBudgets(pages, join(root, 'dist/client'));
    console.log(`\nNgân sách mỗi trang (gzip): JS ≤ ${kb(BUDGETS.js)}, CSS ≤ ${kb(BUDGETS.css)}`);
    console.table(
      rows.map(({ page, jsGzip, cssGzip }) => ({
        Trang: page,
        'JS (B)': jsGzip,
        JS: kb(jsGzip),
        'CSS (B)': cssGzip,
        CSS: kb(cssGzip),
      })),
    );
    failures.push(...checkBudgets(rows, BUDGETS));
    if (failures.length > 0) {
      console.error(`\nKiểm tra ngân sách KHÔNG ĐẠT:\n- ${failures.join('\n- ')}`);
      process.exitCode = 1;
    } else {
      console.log('Kiểm tra ngân sách: đạt, cả 7 trang trả 200 và trong ngân sách.');
    }
  } finally {
    await stop();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`check-budgets: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  });
}
