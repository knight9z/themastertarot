// Binding chỉ có trong project test: danh sách migration do vitest.*.config.ts nạp.
declare namespace Cloudflare {
  interface Env {
    TEST_MIGRATIONS: import('cloudflare:test').D1Migration[];
  }
}
