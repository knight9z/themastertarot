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
              regex: '^(?:\\.{1,2}/)+(?:.*/)?(?:server|config)(?:/|$)',
              message: ISLAND_BOUNDARY,
            },
          ],
        },
      ],
    },
  },
);
