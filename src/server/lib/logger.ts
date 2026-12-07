// Log JSON một dòng (system-architecture.md mục 9.4). Không bao giờ ghi body, cookie hay JWT.
type Level = 'info' | 'warn' | 'error';

const REDACTED_KEYS = new Set(['authorization', 'cookie', 'cf-access-jwt-assertion', 'body']);

export function log(level: Level, msg: string, fields: Record<string, unknown> = {}): void {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (!REDACTED_KEYS.has(key.toLowerCase())) safe[key] = value;
  }
  const line = JSON.stringify({ level, msg, ...safe });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}
