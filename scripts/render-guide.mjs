// Bản hướng dẫn gửi Reader (T7.5): docs/operations/admin-guide.md thành một file HTML tự chứa, ảnh
// nhúng dạng data URI, và một file PDF cùng nội dung. Reader không có GitHub nên người bảo trì gửi
// file qua Zalo, Messenger hoặc email; mở trên điện thoại là thấy đủ ảnh.
//
// `npm run docs:guide` ghi vào `guide-out/` (không commit, `.gitignore`):
// - `huong-dan-quan-tri.html`: render bằng markdown-it (HTML thô tắt, như nội dung website).
// - `huong-dan-quan-tri.pdf`: in file HTML trên bằng Chromium của Playwright (`page.pdf()`), khổ A5
//   dọc cho dễ đọc trên điện thoại. Cần `npx playwright install chromium` một lần.
// Công cụ chạy bằng Node, không phải code của Worker.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import MarkdownIt from 'markdown-it';

const ROOT = new URL('../', import.meta.url);
const GUIDE = new URL('docs/operations/admin-guide.md', ROOT);
const IMAGES = new URL('docs/operations/images/', ROOT);
const OUT = new URL('guide-out/', ROOT);
const BASENAME = 'huong-dan-quan-tri';

/** Chỉ nhận ảnh nằm ngay trong `images/` (tên file đơn giản), không đi ra thư mục khác. */
const IMAGE_SRC = /^images\/([\w.-]+\.png)$/;

const STYLE = `
  :root { color-scheme: light; }
  body { margin: 0 auto; max-width: 40rem; padding: 16px; font: 17px/1.55 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #1d1a22; background: #fff; }
  h1 { font-size: 1.6rem; line-height: 1.25; }
  h2 { font-size: 1.3rem; margin-top: 2rem; padding-top: 1rem; border-top: 1px solid #e4dcef; break-after: avoid; }
  h3 { font-size: 1.1rem; margin-top: 1.5rem; break-after: avoid; }
  img { display: block; max-width: min(100%, 390px); height: auto; margin: 12px 0; border: 1px solid #d9cfe8; border-radius: 8px; break-inside: avoid; }
  code { font-size: 0.9em; overflow-wrap: anywhere; }
  table { border-collapse: collapse; width: 100%; font-size: 0.95rem; }
  th, td { border: 1px solid #d9cfe8; padding: 6px 8px; text-align: left; vertical-align: top; }
  li { margin: 4px 0; }
`;

const escapeHtml = (text) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

/**
 * Markdown của hướng dẫn thành một trang HTML tự chứa.
 * @param {string} markdown nội dung admin-guide.md
 * @param {(file: string) => Uint8Array} readImage đọc ảnh `images/<file>`; ném lỗi khi không có ảnh
 * @returns {string}
 */
export function renderGuide(markdown, readImage) {
  const md = new MarkdownIt({ html: false, linkify: false, typographer: false });
  const renderImage = md.renderer.rules.image;
  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const src = token.attrGet('src') ?? '';
    const file = IMAGE_SRC.exec(src)?.[1];
    if (!file) throw new Error(`Ảnh phải nằm trong images/ và là PNG: ${src}`);
    const data = Buffer.from(readImage(file)).toString('base64');
    token.attrSet('src', `data:image/png;base64,${data}`);
    return renderImage
      ? renderImage(tokens, idx, options, env, self)
      : self.renderToken(tokens, idx, options);
  };
  const body = md.render(markdown);
  const title = /^# (.+)$/m.exec(markdown)?.[1]?.trim() ?? 'Hướng dẫn';
  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${STYLE}</style>
</head>
<body>
${body}</body>
</html>
`;
}

async function main() {
  const html = renderGuide(readFileSync(GUIDE, 'utf8'), (file) =>
    readFileSync(new URL(file, IMAGES)),
  );
  mkdirSync(OUT, { recursive: true });
  const htmlFile = new URL(`${BASENAME}.html`, OUT);
  writeFileSync(htmlFile, html);
  console.log(`Đã ghi ${fileURLToPath(htmlFile)}`);

  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(htmlFile.href);
    const pdfFile = new URL(`${BASENAME}.pdf`, OUT);
    await page.pdf({
      path: fileURLToPath(pdfFile),
      format: 'A5',
      printBackground: true,
      margin: { top: '12mm', bottom: '12mm', left: '10mm', right: '10mm' },
    });
    console.log(`Đã ghi ${fileURLToPath(pdfFile)}`);
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`render-guide: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  });
}
