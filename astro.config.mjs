// @ts-check
import cloudflare from '@astrojs/cloudflare';
import preact from '@astrojs/preact';
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'server',
  // Chỉ có binding DB (D1) và MEDIA (R2). `passthrough`: không xử lý ảnh phía server (TD-14),
  // nên adapter không thêm binding Cloudflare Images `IMAGES`.
  adapter: cloudflare({ imageService: 'passthrough' }),
  // Dự án không dùng Astro sessions. Adapter tự gắn driver KV (binding `SESSION`) khi chưa có
  // driver nào; driver `null` của unstorage (gói con của astro) bỏ mọi dữ liệu và không cần binding.
  session: { driver: { entrypoint: 'unstorage/drivers/null' } },
  // Preact chỉ dùng cho island của trang quản trị. Mẫu bắt đầu bằng `**/` vì renderer so khớp
  // với đường dẫn tuyệt đối của component (picomatch, không ghép thư mục gốc).
  integrations: [preact({ include: ['**/src/components/admin/**'] })],
  i18n: {
    defaultLocale: 'vi',
    locales: ['vi'],
    routing: { prefixDefaultLocale: false },
  },
  // `security.csp`: Astro tính hash SHA-256 cho script inline (gồm script hydrate island) và
  // phát header CSP cho trang SSR. Middleware lấy `script-src` của Astro ghép vào chính sách
  // chung thành một header duy nhất (system-architecture.md mục 9.1). Chatbot sau này (CON-03)
  // nới bằng `csp.scriptDirective.resources`, không sửa middleware.
  security: { checkOrigin: true, csp: { algorithm: 'SHA-256' } },
  // Nội dung Markdown render bằng markdown-it, không dùng Shiki của Astro; tắt để Astro không
  // cảnh báo Shiki (style inline) xung đột với CSP.
  markdown: { syntaxHighlight: false },
  // Astro 7 đổi mặc định thành `'jsx'`: bỏ khoảng trắng giữa các phần tử inline theo quy tắc JSX,
  // làm dính chữ (vd. tên Reader và dòng chảy trong thẻ thành "MèoTrung Hoa", sai cả tên đọc cho
  // trình đọc màn hình). `true` giữ khoảng trắng giữa các phần tử inline như Astro 6; khác Astro 6
  // ở chỗ trình biên dịch mới để một dấu cách trong thân biểu thức (`.map`, `&&`, ternary) (D-21).
  compressHTML: true,
  // Chỉ ảnh hưởng `astro dev`. Thanh công cụ dev đọc `localStorage` không bọc try/catch; E2E chặn
  // `localStorage` có chủ ý, và Vite 8 chuyển lỗi trình duyệt ra log máy chủ khi chạy dưới AI agent.
  devToolbar: { enabled: false },
});
