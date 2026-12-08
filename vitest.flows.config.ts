import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// Project "flows": gọi Worker đã build qua `exports.default.fetch` của `cloudflare:workers`.
// Chạy bằng `npm run test:flows` (build trước), không nằm trong `npm test`.
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.flows.jsonc' },
      miniflare: {
        bindings: { TEST_MIGRATIONS: await readD1Migrations('./migrations') },
      },
    }),
  ],
  test: {
    name: 'flows',
    include: ['tests/flows/**/*.test.ts'],
    setupFiles: ['./tests/workers/apply-migrations.ts'],
    // Mặc định 5 giây không đủ khi máy bận (test đầu mỗi file khởi động workerd và D1, CI chậm
    // hơn máy local); 20 giây vẫn bắt được test treo.
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
