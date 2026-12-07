import preact from '@astrojs/preact';
import { getViteConfig } from 'astro/config';

// configFile: false để không nạp adapter Cloudflare khi render component trong Node;
// vì vậy integration Preact được truyền trực tiếp ở đây.
export default getViteConfig(
  {
    test: {
      name: 'unit',
      include: ['tests/unit/**/*.test.ts'],
      environment: 'node',
    },
  },
  { configFile: false, integrations: [preact()] },
);
