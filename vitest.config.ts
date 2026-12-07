import { defineConfig } from 'vitest/config';

// `npm test` chạy unit và workers; project flows chạy riêng bằng `npm run test:flows`.
export default defineConfig({
  test: {
    projects: ['./vitest.unit.config.ts', './vitest.workers.config.ts'],
    // Astro 6.4 tự in cảnh báo này mỗi khi tạo container (nó kiểm tra cấu hình mặc định
    // của chính Astro), không do cấu hình dự án. Vitest chỉ nhận onConsoleLog ở cấu hình gốc.
    onConsoleLog: (log) =>
      !log.includes('`markdown.gfm` and `markdown.smartypants` are deprecated'),
  },
});
