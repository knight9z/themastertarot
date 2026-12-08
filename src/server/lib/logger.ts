// Log JSON một dòng (system-architecture.md mục 9.4). Không bao giờ ghi body, cookie hay JWT.
type Level = 'info' | 'warn' | 'error';

const REDACTED_KEYS = new Set(['authorization', 'cookie', 'cf-access-jwt-assertion', 'body']);

/**
 * Bỏ khoá nhạy cảm ở mọi tầng của object thường và mảng; object lặp vòng thành `[Circular]`.
 * Object khác (Date, Error…) giữ nguyên để JSON.stringify xử lý như cũ.
 */
function redact(value: unknown, seen: WeakSet<object>): unknown {
  if (typeof value !== 'object' || value === null) return value;
  const proto: unknown = Object.getPrototypeOf(value);
  if (!Array.isArray(value) && proto !== Object.prototype && proto !== null) return value;
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  let out: unknown;
  if (Array.isArray(value)) {
    out = value.map((item) => redact(item, seen));
  } else {
    const copy: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (!REDACTED_KEYS.has(key.toLowerCase())) copy[key] = redact(item, seen);
    }
    out = copy;
  }
  // Chỉ tính vòng trên đường đang đi: cùng một object xuất hiện hai lần ở hai nhánh vẫn in đủ.
  seen.delete(value);
  return out;
}

/** Chữ của một lỗi để ghi log: `message` của Error, giá trị khác thì `String(...)`. */
export function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function log(level: Level, msg: string, fields: Record<string, unknown> = {}): void {
  let line: string;
  try {
    // `level`, `msg` đứng đầu dòng; gán lại sau cùng để trường trùng tên của nơi gọi không đè được.
    const safe = redact(fields, new WeakSet()) as Record<string, unknown>;
    line = JSON.stringify(Object.assign({ level, msg }, safe, { level, msg }));
  } catch (err) {
    // Giá trị không đổi được sang JSON (vd. BigInt): vẫn in một dòng, không ném lỗi trên đường lỗi.
    line = JSON.stringify({ level, msg, log_error: errorText(err) });
  }
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}
