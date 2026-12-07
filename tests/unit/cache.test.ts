// Xoá cache tag site-html có thử lại trong ngân sách của waitUntil (TD-15, F20).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PURGE_BUDGET_MS,
  PURGE_CALL_TIMEOUT_MS,
  PURGE_RETRY_DELAYS_MS,
  purgeSiteHtml,
  type PurgeFn,
} from '../../src/server/lib/cache';

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const noWait = () => vi.fn<(ms: number) => Promise<void>>(async () => {});

describe('purgeSiteHtml', () => {
  it('thành công ngay: gọi một lần với site-html, không chờ, không warn', async () => {
    const purge = vi.fn<PurgeFn>(async () => {});
    const sleep = noWait();

    await purgeSiteHtml(purge, { sleep });

    expect(purge).toHaveBeenCalledTimes(1);
    expect(purge).toHaveBeenCalledWith(['site-html']);
    expect(sleep).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it('lỗi một lần rồi thành công: gọi 2 lần, chờ 5 giây, một warn, không ném', async () => {
    const purge = vi.fn<PurgeFn>(async () => {}).mockRejectedValueOnce(new Error('rate limited'));
    const sleep = noWait();

    await expect(purgeSiteHtml(purge, { sleep })).resolves.toBeUndefined();

    expect(purge).toHaveBeenCalledTimes(2);
    expect(sleep.mock.calls).toEqual([[5000]]);
    expect(warn).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String(warn.mock.calls[0]?.[0])) as Record<string, unknown>;
    expect(line).toMatchObject({ level: 'warn', msg: 'cache_purge_failed', attempt: 1 });
  });

  it('lỗi mãi: gọi 3 lần, chờ 5 rồi 15 giây, 3 warn, không ném', async () => {
    const purge = vi.fn<PurgeFn>(async () => {
      throw new Error('rate limited');
    });
    const sleep = noWait();

    await expect(purgeSiteHtml(purge, { sleep })).resolves.toBeUndefined();

    expect(purge).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls).toEqual([[5000], [15000]]);
    expect(warn).toHaveBeenCalledTimes(3);
  });

  it('nhận delaysMs riêng', async () => {
    const purge = vi.fn<PurgeFn>(async () => {
      throw new Error('x');
    });
    const sleep = noWait();

    await purgeSiteHtml(purge, { delaysMs: [1], sleep });

    expect(purge).toHaveBeenCalledTimes(2);
    expect(sleep.mock.calls).toEqual([[1]]);
  });

  it('mặc định chờ bằng hẹn giờ thật theo PURGE_RETRY_DELAYS_MS', async () => {
    vi.useFakeTimers();
    const purge = vi.fn<PurgeFn>(async () => {
      throw new Error('rate limited');
    });

    const done = purgeSiteHtml(purge);
    await vi.advanceTimersByTimeAsync(4999);
    expect(purge).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(purge).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(15000);
    expect(purge).toHaveBeenCalledTimes(3);
    await expect(done).resolves.toBeUndefined();
  });

  it('một lần gọi treo quá PURGE_CALL_TIMEOUT_MS tính là lỗi', async () => {
    vi.useFakeTimers();
    const purge = vi.fn<PurgeFn>(() => new Promise<void>(() => {}));
    const sleep = noWait();

    const done = purgeSiteHtml(purge, { sleep });
    await vi.advanceTimersByTimeAsync(PURGE_CALL_TIMEOUT_MS * 3);

    await expect(done).resolves.toBeUndefined();
    expect(purge).toHaveBeenCalledTimes(3);
    expect(warn).toHaveBeenCalledTimes(3);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('tổng thời gian chờ cộng thời gian gọi tối đa nằm trong ngân sách, dưới 30 giây', () => {
    expect(PURGE_RETRY_DELAYS_MS).toEqual([5000, 15000]);
    expect(PURGE_BUDGET_MS).toBe(25000);
    const calls = PURGE_RETRY_DELAYS_MS.length + 1;
    const worst = PURGE_RETRY_DELAYS_MS.reduce((a, b) => a + b, 0) + calls * PURGE_CALL_TIMEOUT_MS;
    expect(worst).toBeLessThanOrEqual(PURGE_BUDGET_MS);
    expect(PURGE_BUDGET_MS).toBeLessThan(30000);
  });
});
