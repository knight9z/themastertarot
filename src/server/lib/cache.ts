// Xoá cache HTML công khai theo tag sau mỗi thao tác ghi (TD-15). Chạy trong waitUntil.
import { log } from './logger';

export const SITE_HTML_TAG = 'site-html';

export type PurgeFn = (tags: string[]) => Promise<void>;

/** Chờ trước lần thử lại thứ 2 và thứ 3 khi xoá cache lỗi (thường do giới hạn tần suất). */
export const PURGE_RETRY_DELAYS_MS = [5000, 15000];
/** Thời gian tối đa của một lần gọi; quá thì coi là lỗi để còn lượt thử lại. */
export const PURGE_CALL_TIMEOUT_MS = 1500;
/** Tổng chờ cộng gọi phải nằm dưới cửa sổ 30 giây của waitUntil; s-maxage=86400 là lưới an toàn. */
export const PURGE_BUDGET_MS = 25000;

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function withTimeout(task: Promise<void>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`purge timed out after ${ms} ms`)), ms);
  });
  try {
    await Promise.race([task, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** Xoá tag site-html; lỗi thì chờ theo `delaysMs` rồi thử lại. Hết lượt thì thôi, không ném lỗi. */
export async function purgeSiteHtml(
  purge: PurgeFn,
  opts: { delaysMs?: number[]; sleep?: (ms: number) => Promise<void> } = {},
): Promise<void> {
  const delays = opts.delaysMs ?? PURGE_RETRY_DELAYS_MS;
  const sleep = opts.sleep ?? defaultSleep;
  for (let attempt = 1; ; attempt++) {
    try {
      await withTimeout(purge([SITE_HTML_TAG]), PURGE_CALL_TIMEOUT_MS);
      return;
    } catch (err) {
      log('warn', 'cache_purge_failed', {
        attempt,
        max_attempts: delays.length + 1,
        error: err instanceof Error ? err.message : String(err),
      });
      const delay = delays[attempt - 1];
      if (delay === undefined) return;
      await sleep(delay);
    }
  }
}
