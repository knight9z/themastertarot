import preact from '@astrojs/preact';
import { getViteConfig } from 'astro/config';

// configFile: false để không nạp adapter Cloudflare khi render component trong Node;
// vì vậy integration Preact và `compressHTML` (giống astro.config.mjs, D-21) được truyền trực tiếp ở đây.
export default getViteConfig(
  {
    test: {
      name: 'unit',
      include: ['tests/unit/**/*.test.ts'],
      environment: 'node',
      // `wrangler` (import trong tests/unit/config.test.ts) kéo theo một phụ thuộc gọi
      // require('punycode') của Node; chỉ tắt riêng cảnh báo DEP0040 đó, các cảnh báo khác vẫn hiện.
      execArgv: ['--disable-warning=DEP0040'],
    },
  },
  { configFile: false, integrations: [preact()], compressHTML: true },
);
