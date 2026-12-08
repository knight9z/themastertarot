// @ts-check
import { defineConfig, globalIgnores } from 'eslint/config';
import eslintPluginAstro from 'eslint-plugin-astro';
import tseslint from 'typescript-eslint';

// Ranh giới island (Global Constraints, T5.8): mọi thứ trong src/components/admin/** chạy được trên
// trình duyệt, nên không import src/server/, src/config/ hay `cloudflare:workers`, kể cả
// `import type`. tests/unit/admin-imports.test.ts kiểm cùng ranh giới (cả import động).
const ISLAND_BOUNDARY =
  'Island quản trị chỉ import src/shared/, src/i18n/, src/components/admin/**.';

export default defineConfig(
  globalIgnores([
    'dist/',
    '.astro/',
    '.wrangler/',
    'docs/',
    '.superpowers/',
    '.claude/',
    'test-results/',
    'playwright-report/',
    'worker-configuration.d.ts',
  ]),
  tseslint.configs.recommended,
  eslintPluginAstro.configs.recommended,
  {
    files: ['src/components/admin/**/*.{ts,tsx,astro}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'cloudflare:workers', message: ISLAND_BOUNDARY }],
          patterns: [
            {
              // Một bước `../` rồi (có thể qua `src/`) tới thư mục `server` hoặc `config`, ở bất kỳ
              // đâu trong đường dẫn: bắt cả cách viết lạ như `./../../server/x`, `../../../src/server`.
              // Thư mục cùng tên nằm sâu trong cây admin (vd. `./lib/config`) không bị chặn.
              regex: '(?:^|/)\\.\\./(?:src/)?(?:server|config)(?:/|$)',
              caseSensitive: true,
              message: ISLAND_BOUNDARY,
            },
          ],
        },
      ],
    },
  },
);
