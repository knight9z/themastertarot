// Kiểu của module chính (Worker Astro) để `exports.default` của `cloudflare:workers` có kiểu.
// `wrangler types` không tự sinh vì `main` trỏ vào gói npm của adapter.
declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import('@astrojs/cloudflare/entrypoints/server');
  }
}
