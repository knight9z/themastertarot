import { defineConfig } from 'vitest/config';

// Project "backup" (T7.3): sao lưu và khôi phục D1 chạy thật bằng wrangler trên D1/R2 local, trong thư
// mục tạm. Chạy bằng `npm run test:backup`, không nằm trong `npm test` (mỗi lệnh wrangler mất vài giây).
export default defineConfig({
  test: {
    name: 'backup',
    include: ['tests/backup/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
  },
});
