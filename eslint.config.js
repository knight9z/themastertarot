// @ts-check
import { defineConfig, globalIgnores } from 'eslint/config';
import eslintPluginAstro from 'eslint-plugin-astro';
import tseslint from 'typescript-eslint';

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
);
