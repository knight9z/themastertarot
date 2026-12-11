import { defineConfig } from 'vitest/config';

// `npm test` chạy unit và workers; project flows chạy riêng bằng `npm run test:flows`.
export default defineConfig({
  test: {
    projects: ['./vitest.unit.config.ts', './vitest.workers.config.ts'],
  },
});
