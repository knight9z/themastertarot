import { env } from 'cloudflare:workers';
import { parseConfig, type AppConfig } from './config';

let cached: AppConfig | undefined;

/** Cấu hình đã kiểm tra, nhớ kết quả cho các request sau. */
export function getConfig(): AppConfig {
  cached ??= parseConfig(env as unknown as Record<string, unknown>, {
    isDev: import.meta.env.DEV,
  });
  return cached;
}
