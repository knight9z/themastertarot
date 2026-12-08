import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.test.jsonc' },
      miniflare: {
        bindings: { TEST_MIGRATIONS: await readD1Migrations('./migrations') },
      },
    }),
  ],
  test: {
    name: 'workers',
    include: ['tests/workers/**/*.test.ts'],
    setupFiles: ['./tests/workers/apply-migrations.ts'],
    // Mặc định 5 giây không đủ khi máy bận (test đầu mỗi file khởi động workerd và D1, CI chậm
    // hơn máy local); 20 giây vẫn bắt được test treo.
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
