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
  security: { checkOrigin: true },
});
