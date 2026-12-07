// @ts-check
import cloudflare from '@astrojs/cloudflare';
import preact from '@astrojs/preact';
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'server',
  adapter: cloudflare(),
  // Preact chỉ dùng cho island của trang quản trị.
  integrations: [preact({ include: ['src/components/admin/**'] })],
  i18n: {
    defaultLocale: 'vi',
    locales: ['vi'],
    routing: { prefixDefaultLocale: false },
  },
  security: { checkOrigin: true },
});
