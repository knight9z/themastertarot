import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// Project "flows": gọi Worker đã build qua SELF.fetch. Chạy bằng `npm run test:flows`
// (build trước), không nằm trong `npm test`.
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
  },
});
